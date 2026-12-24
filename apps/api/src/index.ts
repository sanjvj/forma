import { allowedOrigins, sessionToken, browserPolicy } from './policy.js';
import express from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import {
  derive,
  matches,
  digest,
  requestLink,
  finishLink,
  completion,
  address,
  password,
} from './accounts.js';
import { deliveryMode } from './mail.js';
import { snapshot, totals } from '../../../packages/shared/src/domain.js';
const db = new PrismaClient(),
  app = express(),
  port = Number(process.env.PORT || 4317);
const production = process.env.NODE_ENV === 'production';
const origins = allowedOrigins(production, port, process.env.ORIGIN);
const credentials = z.object({ email: address, password });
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
app.use(
  ['/api/signup', '/api/forgot', '/api/complete', '/api/verify', '/api/login'],
  express.json({ limit: '4kb' }),
);
app.use('/api/workspace', express.json({ limit: '3mb' }));
const hits = new Map<string, number>();
setInterval(() => hits.clear(), 60000).unref();
app.use('/api', async (req, res) => {
  const fail = (status: number, error: string) => res.status(status).json({ error });
  const token = sessionToken(req.headers.cookie);
  const key = token ? digest(token) : '';
  if (
    req.method === 'POST' &&
    ['/signup', '/login', '/forgot', '/complete', '/verify'].includes(req.path)
  ) {
    const ip = req.ip || '';
    hits.set(ip, (hits.get(ip) || 0) + 1);
    if ((hits.get(ip) || 0) > 12) return fail(429, 'Try again in a minute.');
    const origin = process.env.ORIGIN || req.get('origin') || 'http://127.0.0.1:' + port;
    if (req.path === '/signup' || req.path === '/forgot') {
      const data = z.object({ email: address }).safeParse(req.body);
      if (!data.success) return fail(400, 'Enter a valid email address.');
      // Return the same acknowledgement regardless of account status or mail latency.
      void requestLink(
        db,
        data.data.email,
        req.path === '/signup' ? 'signup' : 'reset',
        origin,
      ).catch(() => console.error('Account email delivery failed.'));
      return res.status(202).json({ mode: deliveryMode });
    }
    if (req.path === '/complete') {
      const input = completion.safeParse(req.body);
      if (!input.success)
        return fail(400, 'Check the email link and enter a password of 10–128 characters.');
      const result = await finishLink(db, input.data);
      if (result === 'busy') return fail(503, 'Try again shortly.');
      if (result === 'password')
        return fail(400, 'Enter the current password for the account being verified.');
      if (result !== 'ok')
        return fail(400, 'This link is invalid, expired or already used. Request a new email.');
      return res.json({ ok: true });
    }
    if (req.path === '/login') {
      const data = credentials.safeParse(req.body);
      if (!data.success)
        return fail(400, 'Enter a valid email and a password of 10–128 characters.');
      const { email, password } = data.data;
      const user = await db.designer.findUnique({
        where: { email },
        select: { id: true, password: true },
      });
      const result = await derive(password, user?.password);
      if (!result) return fail(503, 'Sign-in is busy. Try again shortly.');
      if (!user || !matches(user.password, result))
        return fail(401, 'Incorrect email or password.');
      const raw = randomBytes(32).toString('hex');
      const issued = await db.$transaction(async (tx) => {
        // Serialize session issuance with password changes.
        const [current] = await tx.$queryRaw<
          { password: string }[]
        >`SELECT password FROM "Designer" WHERE id=${user.id} FOR UPDATE`;
        if (current?.password !== user.password) return false;
        await tx.session.deleteMany({
          where: { OR: [{ expires: { lte: new Date() } }, { digest: key }] },
        });
        await tx.session.create({
          data: {
            digest: digest(raw),
            designerId: user.id,
            expires: new Date(Date.now() + 86400000),
          },
        });
        return true;
      });
      if (!issued) return fail(401, 'Sign in again.');
      res.set('Set-Cookie', cookie(raw, 86400));
      return res.json({ ok: true });
    }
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
    select: {
      designer: {
        select: { workspace: true, email: true, revision: true, id: true, verifiedAt: true },
      },
    },
  });
  if (!session) return fail(401, 'Sign in again.');
  const { workspace, email, revision, id } = session.designer;
  if (req.path === '/verify' && req.method === 'POST') {
    if (!session.designer.verifiedAt)
      await requestLink(
        db,
        email,
        'verify',
        process.env.ORIGIN || req.get('origin') || 'http://127.0.0.1:' + port,
      );
    return res.json({ mode: deliveryMode });
  }
  if (req.path !== '/workspace') return fail(404, 'Not found');
  if (req.method === 'GET')
    return res.json({
      email,
      revision,
      workspace,
      account: id,
      verified: !!session.designer.verifiedAt,
    });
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
  /^\/(account|dashboard|leads|customers|settings|quotations(?:\/(?:archive|new|[a-f0-9-]+\/(?:draft|v[0-9]+)))?)$/,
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
