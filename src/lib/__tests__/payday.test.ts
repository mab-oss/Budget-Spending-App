import type { Payday } from '../payday-api';
import { paydayHeadline, paydayProgress } from '../payday';

function payday(daysUntil: number, periodDays: number): Payday {
  return {
    frequency: 'biweekly',
    nextPayday: '2026-12-19',
    lastPayday: '2026-12-05',
    daysUntil,
    periodDays,
  };
}

describe('paydayHeadline', () => {
  it('marks payday today and tomorrow', () => {
    expect(paydayHeadline(0)).toBe('Payday is today');
    expect(paydayHeadline(1)).toBe('Payday is tomorrow');
  });

  it('counts down the other days', () => {
    expect(paydayHeadline(2)).toBe('Payday in 2 days');
    expect(paydayHeadline(14)).toBe('Payday in 14 days');
  });
});

describe('paydayProgress', () => {
  it('is 0 right after payday', () => {
    expect(paydayProgress(payday(14, 14))).toBe(0);
  });

  it('counts up through the period', () => {
    expect(paydayProgress(payday(7, 14))).toBe(0.5);
    expect(paydayProgress(payday(5, 14))).toBeCloseTo(9 / 14);
  });

  it('is 1 on payday', () => {
    expect(paydayProgress(payday(0, 14))).toBe(1);
  });

  it('stays between 0 and 1', () => {
    expect(paydayProgress(payday(20, 14))).toBe(0);
    expect(paydayProgress(payday(-2, 14))).toBe(1);
  });

  it('is 0 when the period has no length', () => {
    expect(paydayProgress(payday(0, 0))).toBe(0);
    expect(paydayProgress(payday(0, -1))).toBe(0);
  });
});
