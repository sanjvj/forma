import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto';
import { z } from 'zod';
export const address = z.email().max(254).toLowerCase();
export const password = z.string().min(10).max(128);
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
let hashing = 0;
export async function derive(value: string, stored?: string) {
  if (hashing >= (process.env.RENDER === 'true' ? 1 : 2)) return null;
  hashing++;
  const salt = stored?.split(':')[0] ?? randomBytes(16).toString('hex');
  try {
    const key = await new Promise<Buffer>((resolve, reject) =>
      scrypt(value, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }, (e, out) =>
        e ? reject(e) : resolve(out),
      ),
    );
    return salt + ':' + key.toString('hex');
  } finally {
    hashing--;
  }
}
export function matches(stored: string, result: string) {
  return (
    stored.length === result.length && timingSafeEqual(Buffer.from(stored), Buffer.from(result))
  );
}
