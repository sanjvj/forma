import type { PrismaClient } from '@prisma/client';
import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto';
import { z } from 'zod';
import { initial } from '../../../packages/shared/src/domain.js';
import { accountMail, deliver, lifetime, purpose, type Purpose } from './mail.js';

export const address = z.email().max(254).toLowerCase();
export const password = z.string().min(10).max(128);
export const completion = z.object({
  purpose,
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password,
});
export const digest = (s: string) => createHash('sha256').update(s).digest('hex');
let hashing = 0;
export async function derive(value: string, stored?: string) {
  if (hashing >= 2) return null;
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
export function eligible(kind: Purpose, user: { verifiedAt: Date | null } | null) {
  switch (kind) {
    case 'signup':
      return user === null;
    case 'verify':
      return user !== null && !user.verifiedAt;
    case 'reset':
      return !!user?.verifiedAt;
  }
}
export async function requestLink(db: PrismaClient, email: string, kind: Purpose, origin: string) {
  const user = await db.designer.findUnique({ where: { email }, select: { verifiedAt: true } });
  if (!eligible(kind, user)) return;
  const token = randomBytes(32).toString('hex');
  const now = new Date();
  const data = {
    digest: digest(token),
    email,
    purpose: kind,
    createdAt: now,
    expires: new Date(+now + lifetime[kind] * 60000),
  };
  await db.accountLink.deleteMany({ where: { expires: { lte: now } } });
  // The unique index serializes concurrent first requests. Replace only after the cooldown.
  const inserted = await db.accountLink.createMany({ data: [data], skipDuplicates: true });
  if (!inserted.count) {
    const changed = await db.accountLink.updateMany({
      where: { email, purpose: kind, createdAt: { lt: new Date(+now - 60000) } },
      data,
    });
    if (!changed.count) return;
  }
  try {
    await deliver(email, accountMail(kind, origin, token));
  } catch {
    await db.accountLink.deleteMany({ where: { digest: data.digest } });
    throw Error('Delivery failed');
  }
}
export async function finishLink(db: PrismaClient, data: z.infer<typeof completion>) {
  const key = digest(data.token);
  const link = await db.accountLink.findUnique({ where: { digest: key } });
  if (!link || link.expires <= new Date() || link.purpose !== data.purpose) return 'invalid';
  const { email } = link;
  const user = await db.designer.findUnique({
    where: { email },
    select: { id: true, password: true, verifiedAt: true },
  });
  if (!eligible(data.purpose, user)) return 'invalid';
  const result = await derive(
    data.password,
    data.purpose === 'verify' ? user?.password : undefined,
  );
  if (!result) return 'busy';
  if (data.purpose === 'verify' && user && !matches(user.password, result)) return 'password';
  return db.$transaction(async (tx) => {
    const taken = await tx.accountLink.deleteMany({
      where: { digest: key, expires: { gt: new Date() } },
    });
    if (!taken.count) return 'invalid';
    if (!user) {
      await tx.designer.create({
        data: { email, password: result, workspace: initial(), verifiedAt: new Date() },
      });
    } else {
      const changed = await tx.designer.updateMany({
        where: { id: user.id, password: user.password },
        data: data.purpose === 'verify' ? { verifiedAt: new Date() } : { password: result },
      });
      if (!changed.count) return 'invalid';
      if (data.purpose === 'reset') await tx.session.deleteMany({ where: { designerId: user.id } });
    }
    return 'ok';
  });
}
