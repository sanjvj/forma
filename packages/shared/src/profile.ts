import { z } from 'zod';
export const profile = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your name.')
    .max(100)
    .regex(/\p{L}/u, 'Enter a name with at least one letter.'),
  mobile: z
    .string()
    .trim()
    .max(25)
    .transform((s) => s.replace(/[ ()-]/g, ''))
    .pipe(
      z
        .string()
        .regex(
          /^\+?[0-9]{7,15}$/,
          'Enter a mobile number with 7–15 digits, including the country code if needed.',
        ),
    ),
});
export function greeting(name: string | null | undefined, now = new Date()) {
  const hour = now.getHours();
  const index =
    hour < 5 || hour >= 22 ? 0 : hour < 8 ? 1 : hour < 12 ? 2 : hour < 17 ? 3 : hour < 20 ? 4 : 5;
  const phrases = [
    ['Still up, night owl?', 'Still creating?', 'Late-night ideas?'],
    ['Up with the sun', 'An early start', 'Bright and early'],
    ['Good morning', 'Ready to create?', 'Morning sunshine'],
    ['How’s your afternoon going?', 'Good afternoon', 'What’s taking shape today?'],
    ['Good evening', 'How was your day?', 'Evening inspiration?'],
    ['One last idea?', 'How’s the evening going?', 'Still sketching?'],
  ];
  const phrase = phrases[index][now.getDate() % 3];
  const first = name?.trim().split(/\s+/)[0];
  if (!first) return phrase;
  if (index === 0 && now.getDate() % 3 === 0) return 'Hey ' + first + ', you night owl!';
  return phrase.endsWith('?') ? phrase.slice(0, -1) + ', ' + first + '?' : phrase + ', ' + first;
}
