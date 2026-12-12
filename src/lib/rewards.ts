import { REWARD_CATALOG, type RewardDefinition } from '@/constants/rewards';
import type { PeriodType } from '@/types';

export function thresholdFor(reward: RewardDefinition, periodType: PeriodType): number {
  return reward.threshold[periodType];
}

export function getEligibleRewardIds(bestStreak: number, periodType: PeriodType): string[] {
  return REWARD_CATALOG.filter((reward) => bestStreak >= thresholdFor(reward, periodType)).map(
    (reward) => reward.id,
  );
}

export function getNextReward(
  bestStreak: number,
  periodType: PeriodType,
): RewardDefinition | null {
  const locked = REWARD_CATALOG.filter(
    (reward) => bestStreak < thresholdFor(reward, periodType),
  ).sort((a, b) => thresholdFor(a, periodType) - thresholdFor(b, periodType));
  return locked[0] ?? null;
}

export interface AlmostThereReward {
  reward: RewardDefinition;
  winsNeeded: number;
}

/**
 * The next locked badge and how many wins in a row it still needs, or null
 * when every badge is unlocked. Badges unlock on the best streak, so that
 * picks the badge; the current streak decides how far away it is.
 */
export function getAlmostThereReward(
  currentStreak: number,
  bestStreak: number,
  periodType: PeriodType,
): AlmostThereReward | null {
  const reward = getNextReward(bestStreak, periodType);
  if (!reward) {
    return null;
  }
  return {
    reward,
    winsNeeded: thresholdFor(reward, periodType) - currentStreak,
  };
}
