import type { QuestProgress, SpinAward } from '@/types';

import { apiRequest } from './api';
import { toDateKey } from './periods';

/** What POST /rewards/spin sends back: the server's prize and the new balance. */
export interface SpinRewardResult {
  prizePoints: number;
  rewards: QuestProgress;
}

/** The backend uses `today` so its day matches the user's device. */
function withToday(path: string): string {
  return `${path}?today=${toDateKey(new Date())}`;
}

/** Points, spins left, spin results and claims for the signed-in account. */
export async function fetchRewards(): Promise<QuestProgress> {
  return apiRequest<QuestProgress>(withToday('/rewards'));
}

/** Asks the backend to grant the spins earned by a logging streak. */
export async function awardSpins(awards: SpinAward[]): Promise<QuestProgress> {
  return apiRequest<QuestProgress>(withToday('/rewards/awards'), {
    method: 'POST',
    body: { awards },
  });
}

/** Uses one spin. The server picks the prize, so it cannot be changed in the browser. */
export async function spinRewards(): Promise<SpinRewardResult> {
  return apiRequest<SpinRewardResult>(withToday('/rewards/spin'), { method: 'POST' });
}

/** Spends points on a reward. */
export async function claimReward(rewardId: string): Promise<QuestProgress> {
  return apiRequest<QuestProgress>(withToday('/rewards/claim'), {
    method: 'POST',
    body: { rewardId },
  });
}

/** Clears points, spins and claims, used by "Reset progress" and "Start over". */
export async function deleteRewards(): Promise<void> {
  await apiRequest<{ ok: boolean }>(withToday('/rewards'), { method: 'DELETE' });
}
