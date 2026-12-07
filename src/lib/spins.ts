import type { QuestProgress, RewardClaim, SpinAward } from '@/types';

export const SPIN_MILESTONE = 3;

/**
 * Returns spin awards that are due for the current streak but have not
 * been granted yet. Awards are keyed by (streak epoch start, milestone)
 * so reloading or saving multiple times can never grant duplicates.
 * A new streak (new epoch) starts the milestones over at 3 days.
 */
export function computeDueSpinAwards(
  streakCurrent: number,
  epochStart: string | null,
  existing: SpinAward[],
): SpinAward[] {
  if (streakCurrent < SPIN_MILESTONE || !epochStart) {
    return [];
  }
  const known = new Set(
    existing.map((award) => `${award.epochStart}:${award.streakLength}`),
  );
  const due: SpinAward[] = [];
  const highestMilestone = Math.floor(streakCurrent / SPIN_MILESTONE) * SPIN_MILESTONE;
  for (let length = SPIN_MILESTONE; length <= highestMilestone; length += SPIN_MILESTONE) {
    const key = `${epochStart}:${length}`;
    if (!known.has(key)) {
      due.push({
        epochStart,
        streakLength: length,
        awardedAt: new Date().toISOString(),
      });
    }
  }
  return due;
}

export function nextSpinMilestone(streakCurrent: number): number {
  return (Math.floor(streakCurrent / SPIN_MILESTONE) + 1) * SPIN_MILESTONE;
}

/** Consumes one spin and credits the prize points. Returns null when no spins remain. */
export function applySpin(quest: QuestProgress, prizePoints: number): QuestProgress | null {
  if (quest.spinsAvailable < 1) {
    return null;
  }
  return {
    ...quest,
    points: quest.points + prizePoints,
    spinsAvailable: quest.spinsAvailable - 1,
    spinResults: [
      ...quest.spinResults,
      {
        id: `spin-${quest.spinResults.length + 1}-${Date.now()}`,
        prizePoints,
        spunAt: new Date().toISOString(),
      },
    ],
  };
}

/** Deducts the reward cost and records the claim. Returns null when unaffordable. */
export function applyClaim(
  quest: QuestProgress,
  reward: { id: string; title: string; costPoints: number },
): { quest: QuestProgress; claim: RewardClaim } | null {
  if (quest.points < reward.costPoints) {
    return null;
  }
  const claim: RewardClaim = {
    id: `claim-${quest.claims.length + 1}-${Date.now()}`,
    rewardId: reward.id,
    title: reward.title,
    costPoints: reward.costPoints,
    claimedAt: new Date().toISOString(),
  };
  return {
    quest: {
      ...quest,
      points: quest.points - reward.costPoints,
      claims: [...quest.claims, claim],
    },
    claim,
  };
}
