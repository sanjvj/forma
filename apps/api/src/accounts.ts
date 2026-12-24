import type { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { initial } from '../../../packages/shared/src/domain.js';
import { accountMail, deliver, lifetime, purpose, type Purpose } from './mail.js';

import { password, derive, digest, matches } from './credentials.js';
export const completion = z.object({
  purpose,
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password,
});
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
