import {
  getAlmostThereReward,
  getEligibleRewardIds,
  getNextReward,
  thresholdFor,
} from '../rewards';
import { REWARD_CATALOG } from '@/constants/rewards';
import type { PeriodType } from '@/types';

describe('getEligibleRewardIds', () => {
  it('unlocks the first win reward at one win', () => {
    expect(getEligibleRewardIds(1, 'daily')).toEqual(['first-win']);
  });

  it('unlocks the hot streak reward at three daily wins', () => {
    expect(getEligibleRewardIds(3, 'daily')).toEqual(['first-win', 'hot-streak']);
  });

  it('unlocks every reward at thirty daily wins', () => {
    expect(getEligibleRewardIds(30, 'daily')).toEqual(REWARD_CATALOG.map((reward) => reward.id));
  });

  it('unlocks multiple rewards for a long daily streak', () => {
    expect(getEligibleRewardIds(7, 'daily')).toEqual([
      'first-win',
      'hot-streak',
      'week-warrior',
    ]);
  });

  it('uses weekly thresholds', () => {
    expect(getEligibleRewardIds(2, 'weekly')).toEqual(['first-win', 'hot-streak']);
  });

  it('returns nothing for a zero streak', () => {
    expect(getEligibleRewardIds(0, 'daily')).toEqual([]);
  });
});

describe('getNextReward', () => {
  it('returns the closest locked reward', () => {
    expect(getNextReward(0, 'daily')?.id).toBe('first-win');
    expect(getNextReward(7, 'daily')?.id).toBe('halfway-hero');
  });

  it('returns null when every reward is unlocked', () => {
    expect(getNextReward(30, 'daily')).toBeNull();
  });
});

describe('getAlmostThereReward', () => {
  const summary = (current: number, best: number, periodType: PeriodType) => {
    const result = getAlmostThereReward(current, best, periodType);
    return result ? `${result.reward.id}:${result.winsNeeded}` : null;
  };

  it('is one win away', () => {
    expect(summary(2, 2, 'daily')).toBe('hot-streak:1');
  });

  it('is two wins away', () => {
    expect(summary(1, 1, 'daily')).toBe('hot-streak:2');
  });

  it('is three wins away', () => {
    expect(summary(4, 4, 'daily')).toBe('week-warrior:3');
  });

  it('is null when every badge is unlocked', () => {
    expect(summary(30, 30, 'daily')).toBeNull();
  });

  it('uses weekly thresholds', () => {
    expect(summary(2, 2, 'weekly')).toBe('week-warrior:1');
  });

  it('counts from the current streak even when the best is higher', () => {
    expect(summary(1, 3, 'daily')).toBe('week-warrior:6');
  });
});

describe('thresholdFor', () => {
  it('reads the period-specific threshold', () => {
    const monthMaster = REWARD_CATALOG.find((reward) => reward.id === 'month-master');
    expect(monthMaster).toBeDefined();
    expect(thresholdFor(monthMaster!, 'daily')).toBe(30);
    expect(thresholdFor(monthMaster!, 'weekly')).toBe(12);
  });
});
