/**
 * Encouraging messages shown after a successful save. They praise the
 * habit of tracking spending without judging how much was spent.
 */
export const MOTIVATIONAL_MESSAGES: string[] = [
  'Love the habit — every log keeps your quest alive!',
  'Logged! Consistency is the real win here.',
  'Great job showing up for your budget today.',
  'Another entry in the books. Keep the streak glowing!',
  'Tracking beats guessing — nice work!',
  "You're building a money habit that lasts. Logged!",
  'Streak fuel added — thanks for checking in!',
  'Small entries, big wins. Keep going!',
];

export function pickMessage(index: number): string {
  const length = MOTIVATIONAL_MESSAGES.length;
  return MOTIVATIONAL_MESSAGES[((index % length) + length) % length];
}

export function nextMessageIndex(index: number): number {
  return (index + 1) % MOTIVATIONAL_MESSAGES.length;
}
