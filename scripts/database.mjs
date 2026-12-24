// Local PostgreSQL recovery. No operation accepts an existing database as a restore target.
import { PrismaClient } from '@prisma/client';
import { spawn } from 'node:child_process';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile, stat, lstat, rename, unlink, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve, basename } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

process.umask(0o077);
const root = join(homedir(), '.local/share/forma/backups');
const keyFile = join(homedir(), '.config/forma/backup.key');
const magic = Buffer.from('FORMA01');
const limit = 256 * 1024 * 1024;
const url = new URL(process.env.DATABASE_URL);
if (
  url.protocol !== 'postgresql:' ||
  !['127.0.0.1', 'localhost'].includes(url.hostname) ||
  url.search ||
  url.hash ||
  !/^\/[a-zA-Z0-9_]+$/.test(url.pathname)
)
  throw Error('Expected a simple local PostgreSQL DATABASE_URL.');
const source = url.pathname.slice(1);
const env = {
  PATH: process.env.PATH,
  PGHOST: url.hostname,
  PGPORT: url.port || '5432',
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
  PGCONNECT_TIMEOUT: '10',
  PGAPPNAME: 'forma-recovery',
  LC_ALL: 'C',
};
function pg(command, args, input) {
  return new Promise((accept, reject) => {
    const child = spawn(command, args, { env, stdio: ['pipe', 'pipe', 'pipe'] });
    const chunks = [];
    let size = 0;
    child.stdout.on('data', (buf) => {
      size += buf.length;
      if (size > limit) {
        child.kill();
        reject(Error('Local recovery size limit exceeded.'));
      } else chunks.push(buf);
    });
    // Do not forward PostgreSQL diagnostics containing record values.
    child.stderr.resume();
    child.stdin.on('error', reject);
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0
        ? accept(Buffer.concat(chunks))
        : reject(
            Error(
              command +
                ' failed (' +
                code +
                '). Check PostgreSQL availability, permissions and version.',
            ),
          ),
    );
    child.stdin.end(input);
  });
}
async function privatePath(path) {
  const s = await lstat(path);
  if (s.isSymbolicLink() || s.mode & 0o077 || s.uid !== process.getuid())
    throw Error('Require owner-only access to ' + path);
}
async function key(create) {
  if (create && !(await readdir(root)).some((name) => name.endsWith('.forma'))) {
    await mkdir(resolve(keyFile, '..'), { recursive: true, mode: 0o700 });
    try {
      await writeFile(keyFile, randomBytes(32), { flag: 'wx', mode: 0o600, flush: true });
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
  }
  try {
    await privatePath(keyFile);
  } catch (e) {
    if (e.code === 'ENOENT')
      throw Error('Restore the original key to ' + keyFile + ' before continuing.');
    throw e;
  }
  const data = await readFile(keyFile);
  if (data.length !== 32) throw Error('Invalid backup key.');
  return data;
}
function database(name) {
  const target = new URL(url);
  target.pathname = '/' + name;
  return new PrismaClient({ datasourceUrl: target.href, log: [] });
}
async function manifest(db) {
  // Stable database-side row hashes include credentials, workspace JSON and revision.
  await db.$executeRawUnsafe("SET LOCAL TIME ZONE 'UTC'");
  const result = {};
  for (const table of ['Designer', '_prisma_migrations']) {
    const rows = await db.$queryRawUnsafe(
      "SELECT sha256(convert_to(to_jsonb(t)::text,'UTF8')) AS h FROM public.\"" +
        table +
        '" t ORDER BY id COLLATE "C"',
    );
    const hash = createHash('sha256');
    for (const { h } of rows) hash.update(h);
    result[table] = { count: rows.length, hash: hash.digest('hex') };
  }
  const [counts] = await db.$queryRawUnsafe(
    `SELECT coalesce(sum(jsonb_array_length(workspace->'quotes')),0)::int as quotations, coalesce(sum(jsonb_array_length(workspace->'people')),0)::int as contacts FROM "Designer"`,
  );
  return { ...result, ...counts };
}
async function capture() {
  const db = database(source);
  try {
    return await db.$transaction(
      async (tx) => {
        const tables = await tx.$queryRawUnsafe(
          "SELECT tablename FROM pg_tables WHERE schemaname='public'",
        );
        const expected = ['Designer', 'Session', 'AccountLink', '_prisma_migrations'];
        if (!isDeepStrictEqual(tables.map((t) => t.tablename).sort(), expected.sort()))
          throw Error('Unexpected public schema. Review backup coverage before continuing.');
        const [{ snapshot }] = await tx.$queryRawUnsafe('SELECT pg_export_snapshot() AS snapshot');
        const records = await manifest(tx);
        const dump = await pg('pg_dump', [
          '--no-password',
          '--format=custom',
          ...expected.map((table) => '--table=public."' + table + '"'),
          '--snapshot=' + snapshot,
          '--exclude-table-data=public."Session"',
          '--exclude-table-data=public."AccountLink"',
          '--dbname=' + source,
        ]);
        return { records, dump };
      },
      { isolationLevel: 'RepeatableRead', timeout: 180000 },
    );
  } finally {
    await db.$disconnect();
  }
}
async function backup() {
  await mkdir(root, { recursive: true, mode: 0o700 });
  await privatePath(root);
  const secret = await key(true);
  const { records, dump } = await capture();
  const date = new Date().toISOString();
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', secret, nonce);
  const data = Buffer.concat([
    magic,
    nonce,
    cipher.update(JSON.stringify({ records, date }) + '\n'),
    cipher.update(dump),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  if (data.length > limit) throw Error('Local archive exceeds 256 MiB.');
  const file = join(root, 'forma-' + date.replaceAll(':', '-') + '-' + randomUUID() + '.forma');
  const staging = file + '.partial';
  await writeFile(staging, data, { flag: 'wx', flush: true, mode: 0o600 });
  try {
    await restore(staging, false);
    await rename(staging, file);
  } catch (e) {
    await unlink(staging);
    throw e;
  }
  console.log('Verified encrypted backup', file);
}
async function restore(file, keep) {
  if (!file) throw Error('Supply the path of a trusted Forma backup.');
  if ((await stat(file)).size > limit) throw Error('Local archive exceeds 256 MiB.');
  const data = await readFile(file);
  if (!data.subarray(0, 7).equals(magic) || data.length < 36) throw Error('Invalid Forma archive.');
  const decipher = createDecipheriv('aes-256-gcm', await key(false), data.subarray(7, 19));
  decipher.setAuthTag(data.subarray(-16));
  let plain;
  try {
    plain = Buffer.concat([decipher.update(data.subarray(19, -16)), decipher.final()]);
  } catch {
    throw Error('Backup authentication failed. No database created.');
  }
  const boundary = plain.indexOf(10);
  const { records, date } = JSON.parse(plain.subarray(0, boundary).toString());
  const name = 'forma_recovery_' + randomUUID().replaceAll('-', '');
  await pg('createdb', [
    '--no-password',
    '--maintenance-db=' + source,
    '--template=template0',
    name,
  ]);
  let retained = false;
  try {
    await pg(
      'pg_restore',
      [
        '--no-password',
        '--no-owner',
        '--no-privileges',
        '--single-transaction',
        '--exit-on-error',
        '--dbname=' + name,
      ],
      plain.subarray(boundary + 1),
    );
    const db = database(name);
    try {
      const actual = await db.$transaction((tx) => manifest(tx));
      if (
        !isDeepStrictEqual(actual, records) ||
        (await db.session.count()) ||
        (await db.accountLink.count())
      )
        throw Error('Restored data does not match snapshot.');
      console.log(
        date,
        records.Designer.count,
        'studios,',
        records.quotations,
        'quotations,',
        records.contacts,
        'contacts. Row hashes matched. No sessions or email links.',
      );
    } finally {
      await db.$disconnect();
    }
    retained = keep;
    if (keep) console.log('Verified recovery database:', name, '(live database unchanged)');
  } finally {
    if (!retained) {
      console.log('Removing isolated verification database', name);
      await pg('dropdb', ['--no-password', '--maintenance-db=' + source, name]);
    }
  }
}
async function main() {
  const [command, arg] = process.argv.slice(2);
  if (command === 'backup') return backup();
  if (command === 'verify' || command === 'restore') return restore(arg, command === 'restore');
  if (command === 'list') {
    const names = (await readdir(root))
      .filter((n) => n.endsWith('.forma'))
      .sort()
      .reverse();
    for (const name of names) console.log(join(root, basename(name)));
    return;
  }
  throw Error('Choose backup, verify, restore or list.');
}
main().catch((e) => {
  console.error(
    e.name.startsWith('Prisma')
      ? 'Database operation failed. Check local connectivity and schema.'
      : e.message,
  );
  process.exitCode = 1;
});
