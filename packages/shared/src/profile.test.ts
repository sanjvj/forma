import { it, expect } from 'vitest';
import { greeting, profile } from './profile.js';
it('validates and normalizes studio profile details', () => {
  expect(profile.parse({ name: '  Anu Devi ', mobile: '+91 90000-00000' })).toEqual({
    name: 'Anu Devi',
    mobile: '+919000000000',
  });
  for (const [name, mobile] of [
    ['', '9988776655'],
    ['123', '9988776655'],
    ['Anu', 'no number'],
    ['Anu', '123'],
  ]) {
    expect(profile.safeParse({ name, mobile }).success).toBe(false);
  }
});
it('adapts greetings to local time without exposing email addresses for legacy accounts', () => {
  const at = (hour: number) => new Date(2026, 11, 24, hour);
  expect(greeting('Sanjay Surya', at(10))).toBe('Good morning, Sanjay');
  expect(greeting('Sanjay Surya', at(23))).toContain('night owl');
  expect(greeting(null, at(10))).toBe('Good morning');
  expect(new Set([0, 6, 9, 14, 18, 21].map((h) => greeting('Anu', at(h)))).size).toBe(6);
  expect(greeting('Anu', at(0))).toBe(greeting('Anu', at(23)));
});
