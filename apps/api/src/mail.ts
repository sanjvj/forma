import nodemailer from 'nodemailer';
import { mkdir, writeFile, readdir, unlink, stat } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

export const purpose = z.enum(['signup', 'verify', 'reset']);
export type Purpose = z.infer<typeof purpose>;
const titles = {
  signup: 'Create your Forma studio',
  verify: 'Verify your Forma email',
  reset: 'Reset your Forma password',
};
export const lifetime = { signup: 30, verify: 30, reset: 15 };
export function accountMail(kind: Purpose, origin: string, token: string) {
  const url = new URL('/account', origin);
  url.hash = kind + '=' + token;
  const subject = titles[kind];
  return {
    subject,
    text: [
      subject,
      '',
      url.href,
      '',
      'Open this link within ' + lifetime[kind] + ' minutes. You can use it once.',
      'If you did not request this, ignore this email. Never share this link.',
    ].join('\n'),
  };
}
const env = process.env;
const local = env.NODE_ENV !== 'production' && !env.SMTP_HOST;
const config = local
  ? null
  : z
      .object({
        SMTP_HOST: z.string().min(1),
        SMTP_PORT: z.coerce.number().int().positive().max(65535).default(587),
        SMTP_USER: z.string().min(1),
        SMTP_PASSWORD: z.string().min(1),
        MAIL_FROM: z.email(),
      })
      .parse(env);
const transport =
  config &&
  nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    requireTLS: true,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD },
    connectionTimeout: 10000,
    socketTimeout: 20000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
export const deliveryMode = local ? 'local' : 'smtp';
export async function deliver(to: string, mail: ReturnType<typeof accountMail>) {
  if (config && transport) {
    await transport.sendMail({ from: config.MAIL_FROM, to, ...mail });
    return;
  }
  const directory = '.local/outbox';
  await mkdir(directory, { recursive: true, mode: 0o700 });
  for (const name of await readdir(directory)) {
    if (!/^[a-f0-9-]{36}\.txt$/.test(name)) continue;
    const path = directory + '/' + name;
    const info = await stat(path).catch(() => null);
    if (info && Date.now() - info.mtimeMs > 1800000) await unlink(path).catch(() => undefined);
  }
  await writeFile(directory + '/' + randomUUID() + '.txt', 'To: ' + to + '\n' + mail.text, {
    flag: 'wx',
    mode: 0o600,
  });
}
