import { allowedOrigins, sessionToken, browserPolicy } from './policy.js';
import express from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { derive, matches, digest, address, password } from './credentials.js';
import { profile } from '../../../packages/shared/src/profile.js';
import { validLedger } from '../../../packages/shared/src/finance.js';
import { snapshot, totals, initial, ledger } from '../../../packages/shared/src/domain.js';
const db = new PrismaClient(),
  app = express(),
  port = Number(process.env.PORT || 4317);
const production = process.env.NODE_ENV === 'production';
const render = process.env.RENDER === 'true';
const origins = allowedOrigins(
  production,
  port,
  process.env.ORIGIN || (render ? process.env.RENDER_EXTERNAL_URL : undefined),
);
if (render) app.set('trust proxy', 1);
app.get('/healthz', (_req, res) => res.status(200).json({ ok: true }));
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
app.use(['/api/signup', '/api/login', '/api/profile'], express.json({ limit: '4kb' }));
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
    const signup = req.path === '/signup';
    const details = profile.safeParse(req.body);
    if (signup && !details.success) return fail(400, details.error.issues[0].message);
    const user = signup
      ? null
      : await db.designer.findUnique({ where: { email }, select: { id: true, password: true } });
    const result = await derive(password, user?.password);
    if (!result) return fail(503, 'Sign-in is busy. Try again shortly.');
    if (!signup && (!user || !matches(user.password, result)))
      return fail(401, 'Incorrect email or password.');
    const raw = randomBytes(32).toString('hex');
    const issued = await db.$transaction(async (tx) => {
      let designerId = user?.id;
      if (signup && details.success) {
        const [created] = await tx.designer.createManyAndReturn({
          data: [{ ...details.data, email, password: result, workspace: initial() }],
          skipDuplicates: true,
          select: { id: true },
        });
        if (!created) return false;
        designerId = created.id;
      } else if (user) {
        const [current] = await tx.$queryRaw<
          { password: string }[]
        >`SELECT password FROM "Designer" WHERE id=${user.id} FOR UPDATE`;
        if (current?.password !== user.password) return false;
      }
      if (!designerId) return false;
      await tx.session.deleteMany({
        where: { OR: [{ expires: { lte: new Date() } }, { digest: key }] },
      });
      await tx.session.create({
        data: { digest: digest(raw), designerId, expires: new Date(Date.now() + 86400000) },
      });
      return true;
    });
    if (!issued)
      return signup
        ? fail(409, 'Unable to create this account. If you already have a studio, sign in.')
        : fail(401, 'Sign in again.');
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
    select: {
      designer: {
        select: {
          workspace: true,
          email: true,
          revision: true,
          id: true,
          name: true,
          mobile: true,
        },
      },
    },
  });
  if (!session) return fail(401, 'Sign in again.');
  const { workspace, email, revision, id } = session.designer;
  if (req.path === '/profile' && req.method === 'POST') {
    const data = profile.safeParse(req.body);
    if (!data.success) return fail(400, data.error.issues[0].message);
    if (req.body.account !== id) return fail(403, 'Account changed. Reload.');
    await db.designer.update({ where: { id }, data: data.data, select: { id: true } });
    return res.json(data.data);
  }
  if (req.path !== '/workspace') return fail(404, 'Not found');
  if (req.method === 'GET')
    return res.json({
      email,
      revision,
      workspace,
      account: id,
      name: session.designer.name,
      mobile: session.designer.mobile,
    });
  if (req.method !== 'PUT') return fail(405, 'Unsupported method');
  const body = snapshot.extend({ account: z.uuid() }).safeParse(req.body);
  if (!body.success) return fail(400, 'Check your entries and retry.');
  if (body.data.account !== id) return fail(403, 'Account changed. Reload.');
  if (body.data.revision !== revision)
    return fail(409, 'Workspace changed elsewhere. Reload before editing.');
  const next = body.data.workspace;
  const previous = z
    .object({
      quotes: z.array(
        z.object({ id: z.string(), number: z.string().optional(), ledger: ledger.optional() }),
      ),
    })
    .parse(workspace);
  const refs = new Map(next.quotes.map((q) => [q.id, q.number]));
  if (previous.quotes.some((q) => q.number && refs.get(q.id) !== q.number))
    return fail(400, 'Issued quotation numbers must be preserved.');

  const prior = new Map(previous.quotes.map((q) => [q.id, q.ledger]));
  if (
    previous.quotes.some((q) => q.ledger && !refs.has(q.id)) ||
    next.quotes.some((q) => !validLedger(prior.get(q.id), q, next))
  )
    return fail(400, 'Check the payment amount, date and history. Reload before retrying.');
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
app.get('/account', (_req, res) => res.redirect('/dashboard'));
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
app.listen(port, render ? '0.0.0.0' : '127.0.0.1', () =>
  console.log('Forma http://localhost:' + port),
);
