// Run only against a development cluster. This drill creates and verifies
// a fresh archive and removes only the scratch databases the verifier creates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const run = (...args) =>
  execFileSync(process.execPath, ['--env-file=.env', 'scripts/database.mjs', ...args], {
    encoding: 'utf8',
    stdio: 'pipe',
  });
test('live snapshot round trip and damaged archive rejection', () => {
  const result = run('backup');
  const path = result.match(/Verified encrypted backup (.+)/)[1];
  assert.equal(statSync(path).mode & 0o077, 0);
  assert.match(run('list'), /\.forma/);
  assert.match(run('verify', path), /Row hashes matched. No sessions or email links./);
  const dir = mkdtempSync(join(tmpdir(), 'forma-check-'));
  try {
    const copy = readFileSync(path);
    copy[copy.length - 1] ^= 1;
    const damaged = join(dir, 'damaged.forma');
    writeFileSync(damaged, copy, { mode: 0o600 });
    assert.throws(() => run('restore', damaged), /authentication failed. No database created/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
