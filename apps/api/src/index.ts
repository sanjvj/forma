import { allowedOrigins, sessionToken, browserPolicy } from './policy.js';
import express from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto';
import { initial, snapshot, totals } from '../../../packages/shared/src/domain.js';
const db = new PrismaClient(),
  app = express(),
  port = Number(process.env.PORT || 4317);
const production = process.env.NODE_ENV === 'production';
const origins = allowedOrigins(production, port, process.env.ORIGIN);
let hashing = 0;
const credentials = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(10).max(128),
});
const hash = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }, (e, out) =>
      e ? reject(e) : resolve(out),
    ),
  );
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const cookie = (s: string, seconds: number) =>
  'forma=' +
  s +
  '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' +
  seconds +
  (process.env.NODE_ENV === 'production' ? '; Secure' : '');
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set(browserPolicy);
  if (production) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const origin = req.get('origin');
  if (
    req.get('x-forma') !== '1' ||
    (origin ? !origins.has(origin) : production && req.method !== 'GET')
  ) {
    res.status(403).json({ error: 'Check your application origin.' });
    return;
  }
  next();
});
app.use(['/api/signup', '/api/login'], express.json({ limit: '4kb' }));
app.use('/api/workspace', express.json({ limit: '3mb' }));
const hits = new Map<string, number>();
setInterval(() => hits.clear(), 60000).unref();
app.use('/api', async (req, res) => {
  const fail = (status: number, error: string) => res.status(status).json({ error });
  const token = sessionToken(req.headers.cookie);
  const key = token ? digest(token) : '';
  if (req.method === 'POST' && ['/signup', '/login'].includes(req.path)) {
    const ip = req.ip || '';
    hits.set(ip, (hits.get(ip) || 0) + 1);
    if ((hits.get(ip) || 0) > 12) return fail(429, 'Try again in a minute.');
    const data = credentials.safeParse(req.body);
    if (!data.success) return fail(400, 'Enter a valid email and a password of 10–128 characters.');
    const { email, password } = data.data;
    let user = await db.designer.findUnique({
      where: { email },
      select: { id: true, password: true },
    });
    if (hashing >= 2) return fail(503, 'Sign-in is busy. Try again shortly.');
    hashing++;
    const salt = user?.password.split(':')[0] || randomBytes(16).toString('hex'),
      result = await hash(password, salt).finally(() => {
        hashing--;
      });
    if (req.path === '/signup') {
      if (user) return fail(409, 'Unable to register. Try signing in.');
      user = await db.designer.create({
        data: { email, password: salt + ':' + result.toString('hex'), workspace: initial() },
      });
    } else if (!user || !timingSafeEqual(result, Buffer.from(user.password.split(':')[1], 'hex')))
      return fail(401, 'Incorrect email or password.');
    const raw = randomBytes(32).toString('hex');
    await db.session.deleteMany({
      where: { OR: [{ expires: { lte: new Date() } }, { digest: key }] },
    });
    await db.session.create({
      data: { digest: digest(raw), designerId: user.id, expires: new Date(Date.now() + 86400000) },
    });
    res.set('Set-Cookie', cookie(raw, 86400));
    return res.json({ ok: true });
  }
  if (req.path === '/logout' && req.method === 'POST') {
    await db.session.deleteMany({ where: { digest: key } });
    res.set('Set-Cookie', cookie('', 0));
    return res.json({ ok: true });
  }
  if (!token) return fail(401, 'Sign in again.');
  if (req.path === '/session' && req.method === 'GET') {
    const active = await db.session.findFirst({
      where: { digest: key, expires: { gt: new Date() } },
      select: { designerId: true, expires: true },
    });
    if (!active) return fail(401, 'Sign in again.');
    return res.json({ account: active.designerId, expires: active.expires });
  }
  const session = await db.session.findFirst({
    where: { digest: key, expires: { gt: new Date() } },
    select: { designer: { select: { workspace: true, email: true, revision: true, id: true } } },
  });
  if (!session) return fail(401, 'Sign in again.');
  const { workspace, email, revision, id } = session.designer;
  if (req.path !== '/workspace') return fail(404, 'Not found');
  if (req.method === 'GET') return res.json({ email, revision, workspace, account: id });
  if (req.method !== 'PUT') return fail(405, 'Unsupported method');
  const body = snapshot.extend({ account: z.uuid() }).safeParse(req.body);
  if (!body.success) return fail(400, 'Check your entries and retry.');
  if (body.data.account !== id) return fail(403, 'Account changed. Reload.');
  if (body.data.revision !== revision)
    return fail(409, 'Workspace changed elsewhere. Reload before editing.');
  const next = body.data.workspace;
  const previous = z
    .object({ quotes: z.array(z.object({ id: z.string(), number: z.string().optional() })) })
    .parse(workspace);
  const refs = new Map(next.quotes.map((q) => [q.id, q.number]));
  if (previous.quotes.some((q) => q.number && refs.get(q.id) !== q.number))
    return fail(400, 'Issued quotation numbers must be preserved.');

  const numbers = new Set<string>();
  for (const q of next.quotes) {
    if (!q.number) continue;
    const key = q.number.toLowerCase();
    if (!q.versions.length || numbers.has(key))
      return fail(400, 'Only saved quotations can have numbers. Each number must be unique.');
    numbers.add(key);
  }
  const people = new Set(next.people.map((p) => p.id));
  if (
    people.size !== next.people.length ||
    new Set(next.quotes.map((q) => q.id)).size !== next.quotes.length ||
    next.quotes.some(
      (q) =>
        !people.has(q.person) ||
        q.base > q.versions.length ||
        (!q.draft && (!q.versions.length || q.base !== 0)) ||
        q.versions.some((v) => !totals(v, next).valid),
    )
  )
    return fail(400, 'Invalid project, saved version or contact reference.');
  const updated = await db.designer.updateMany({
    where: { id, revision: body.data.revision },
    data: { workspace: body.data.workspace, revision: { increment: 1 } },
  });
  if (!updated.count) return fail(409, 'Workspace changed elsewhere. Reload before editing.');
  return res.json({ ok: true });
});
app.use(express.static('apps/web/dist'));
app.get(
  /^\/(dashboard|leads|customers|settings|quotations(?:\/(?:archive|new|[a-f0-9-]+\/(?:draft|v[0-9]+)))?)$/,
  (_req, res) => res.sendFile('apps/web/dist/index.html', { root: process.cwd() }),
);
app.use((_req, res) => {
  res.status(404).sendFile('apps/web/dist/404.html', { root: process.cwd() });
});
app.use(
  (_err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (res.headersSent) return _next(_err);
    const status = z.object({ status: z.number() }).safeParse(_err);
    if (status.success && [400, 413, 415].includes(status.data.status)) {
      res.status(status.data.status).json({
        error:
          status.data.status === 413
            ? 'Save exceeds the workspace size limit.'
            : 'Check the request format.',
      });
      return;
    }
    res.status(500).json({ error: 'Request failed. Please retry.' });
  },
);
app.listen(port, '127.0.0.1', () => console.log('Forma http://localhost:' + port));
