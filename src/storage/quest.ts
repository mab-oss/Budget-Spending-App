import type { QuestProgress, RewardClaim, SpinAward } from '@/types';
import { keys, readJSON, removeKey, writeJSON } from './storage';

export const EMPTY_QUEST: QuestProgress = {
  points: 0,
  spinsAvailable: 0,
  spinAwards: [],
  spinResults: [],
  claims: [],
};

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function loadQuestProgress(userId: string): QuestProgress {
  const stored = readJSON<Partial<QuestProgress> | null>(keys.quest(userId), null);
  if (!stored) {
    return { ...EMPTY_QUEST };
  }
  return {
    points: stored.points ?? 0,
    spinsAvailable: stored.spinsAvailable ?? 0,
    spinAwards: stored.spinAwards ?? [],
    spinResults: stored.spinResults ?? [],
    claims: stored.claims ?? [],
  };
}

export function saveQuestProgress(userId: string, quest: QuestProgress): void {
  writeJSON(keys.quest(userId), quest);
}

export function awardSpinMilestones(
  userId: string,
  awards: SpinAward[],
): QuestProgress {
  if (awards.length === 0) {
    return loadQuestProgress(userId);
  }
  const quest = loadQuestProgress(userId);
  const known = new Set(quest.spinAwards.map((award) => `${award.epochStart}:${award.streakLength}`));
  const fresh = awards.filter(
    (award) => !known.has(`${award.epochStart}:${award.streakLength}`),
  );
  if (fresh.length === 0) {
    return quest;
  }
  const next: QuestProgress = {
    ...quest,
    spinsAvailable: quest.spinsAvailable + fresh.length,
    spinAwards: [...quest.spinAwards, ...fresh],
  };
  saveQuestProgress(userId, next);
  return next;
}

export function recordSpin(userId: string, prizePoints: number): QuestProgress | null {
  const quest = loadQuestProgress(userId);
  if (quest.spinsAvailable < 1) {
    return null;
  }
  const next: QuestProgress = {
    ...quest,
    points: quest.points + prizePoints,
    spinsAvailable: quest.spinsAvailable - 1,
    spinResults: [
      ...quest.spinResults,
      { id: makeId('spin'), prizePoints, spunAt: new Date().toISOString() },
    ],
  };
  saveQuestProgress(userId, next);
  return next;
}

export function recordClaim(
  userId: string,
  reward: { id: string; title: string; costPoints: number },
): QuestProgress | null {
  const quest = loadQuestProgress(userId);
  if (quest.points < reward.costPoints) {
    return null;
  }
  const claim: RewardClaim = {
    id: makeId('claim'),
    rewardId: reward.id,
    title: reward.title,
    costPoints: reward.costPoints,
    claimedAt: new Date().toISOString(),
  };
  const next: QuestProgress = {
    ...quest,
    points: quest.points - reward.costPoints,
    claims: [...quest.claims, claim],
  };
  saveQuestProgress(userId, next);
  return next;
}

export function clearQuestProgress(userId: string): void {
  removeKey(keys.quest(userId));
}
