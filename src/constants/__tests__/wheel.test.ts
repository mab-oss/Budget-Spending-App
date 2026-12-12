import { findWheelPrize, WHEEL_PRIZES } from '../wheel';

describe('findWheelPrize', () => {
  it('finds the prize with the same points', () => {
    for (const prize of WHEEL_PRIZES) {
      expect(findWheelPrize(prize.points)).toBe(prize);
    }
  });

  it('returns null when no prize has those points', () => {
    expect(findWheelPrize(0)).toBeNull();
    expect(findWheelPrize(25)).toBeNull();
    expect(findWheelPrize(-15)).toBeNull();
  });

  it('has exactly one prize for each points value', () => {
    const points = WHEEL_PRIZES.map((prize) => prize.points);
    expect(new Set(points).size).toBe(points.length);
  });
});
