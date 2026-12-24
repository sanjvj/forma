import { describe, it, expect, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { accountMail, lifetime } from './mail.js';
import { completion, eligible, finishLink } from './accounts.js';

describe('studio account links', () => {
  const verified = { verifiedAt: new Date() };
  const legacy = { verifiedAt: null };
  const token = 'a'.repeat(64);
  it('separates new accounts, unverified studios and verified studios', () => {
    for (const [kind, expected] of [
      ['signup', [true, false, false]],
      ['verify', [false, true, false]],
      ['reset', [false, false, true]],
    ] as const) {
      expect([null, legacy, verified].map((user) => eligible(kind, user))).toEqual(expected);
    }
  });
  it('keeps tokens in the URL fragment and includes the expiry in every email', () => {
    for (const kind of ['signup', 'reset', 'verify'] as const) {
      const mail = accountMail(kind, 'https://studio.example', token);
      const url = new URL(mail.text.split('\n')[2]);
      expect(url.pathname).toBe('/account');
      expect(url.search).toBe('');
      expect(url.hash).toBe('#' + kind + '=' + token);
      expect(mail.text).toContain(lifetime[kind] + ' minutes');
    }
  });
  it('requires a complete link and password', () => {
    expect(completion.safeParse({ purpose: 'reset', token, password: 'short' }).success).toBe(
      false,
    );
    expect(
      completion.safeParse({ purpose: 'reset', token: '', password: 'long enough passphrase' })
        .success,
    ).toBe(false);
  });
  it('rejects missing, expired and mismatched links before changing an account', async () => {
    const findUnique = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ expires: new Date(0), purpose: 'reset' })
      .mockResolvedValueOnce({ expires: new Date(Date.now() + 60000), purpose: 'signup' });
    const db = { accountLink: { findUnique } } as unknown as PrismaClient;
    for (let i = 0; i < 3; i++)
      expect(await finishLink(db, { token, purpose: 'reset', password: 'sample passphrase' })).toBe(
        'invalid',
      );
  });
});
