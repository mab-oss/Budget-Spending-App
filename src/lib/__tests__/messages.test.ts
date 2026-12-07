import { MOTIVATIONAL_MESSAGES, nextMessageIndex, pickMessage } from '@/lib/messages';

describe('motivational messages', () => {
  it('has a healthy pool of unique messages', () => {
    expect(MOTIVATIONAL_MESSAGES.length).toBeGreaterThanOrEqual(6);
    expect(new Set(MOTIVATIONAL_MESSAGES).size).toBe(MOTIVATIONAL_MESSAGES.length);
  });

  it('rotates through the messages', () => {
    const seen: string[] = [];
    let index = 0;
    for (let i = 0; i < MOTIVATIONAL_MESSAGES.length; i += 1) {
      seen.push(pickMessage(index));
      index = nextMessageIndex(index);
    }
    expect(new Set(seen).size).toBe(MOTIVATIONAL_MESSAGES.length);
    expect(index).toBe(0);
  });

  it('wraps around cleanly', () => {
    expect(pickMessage(MOTIVATIONAL_MESSAGES.length)).toBe(MOTIVATIONAL_MESSAGES[0]);
    expect(nextMessageIndex(MOTIVATIONAL_MESSAGES.length - 1)).toBe(0);
  });

  it('praises the habit without judging amounts', () => {
    for (const message of MOTIVATIONAL_MESSAGES) {
      expect(message).not.toContain('$');
      expect(message).not.toMatch(/over budget|under budget|too much|overspent/i);
    }
  });
});
