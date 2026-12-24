import { expect, it } from 'vitest';
import { allowedOrigins, sessionToken } from './policy.js';
it('requires an explicit HTTPS site in production', () => {
  expect(() => allowedOrigins(true, 4317)).toThrow();
  expect(() => allowedOrigins(true, 4317, 'http://studio.example')).toThrow();
  expect([...allowedOrigins(true, 4317, 'https://studio.example')]).toEqual([
    'https://studio.example',
  ]);
  expect(allowedOrigins(false, 4317).size).toBe(2);
});
it('reads only the complete Forma session cookie', () => {
  const token = 'a'.repeat(64);
  expect(sessionToken('theme=dark; forma=' + token)).toBe(token);
  expect(sessionToken()).toBeUndefined();
  expect(sessionToken('forma=invalid')).toBeUndefined();
});
