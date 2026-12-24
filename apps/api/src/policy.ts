export function allowedOrigins(production: boolean, port: number, configured?: string) {
  const origins = new Set<string>();
  if (!production) {
    origins.add('http://localhost:' + port);
    origins.add('http://127.0.0.1:' + port);
  }
  if (configured) {
    const url = new URL(configured);
    if (
      url.origin !== configured ||
      !['https:', 'http:'].includes(url.protocol) ||
      (production && url.protocol !== 'https:')
    )
      throw Error('ORIGIN must be an exact HTTPS origin in production, without a path.');
    origins.add(configured);
  }
  if (!origins.size) throw Error('Set ORIGIN before starting Forma in production.');
  return origins;
}
export function sessionToken(cookies = '') {
  const pair = cookies
    .split(';')
    .map((x) => x.trim())
    .find((x) => x.startsWith('forma='));
  return pair?.match(/^forma=([0-9a-f]{64})$/)?.[1];
}
export const browserPolicy = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
