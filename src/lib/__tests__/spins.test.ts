import {
  applyClaim,
  applySpin,
  computeDueSpinAwards,
  nextSpinMilestone,
  SPIN_MILESTONE,
} from '@/lib/spins';
import type { QuestProgress, SpinAward } from '@/types';

const EMPTY: QuestProgress = {
  points: 0,
  spinsAvailable: 0,
  spinAwards: [],
  spinResults: [],
  claims: [],
};

function award(epochStart: string, streakLength: number): SpinAward {
  return { epochStart, streakLength, awardedAt: '2026-06-15T00:00:00.000Z' };
}

describe('computeDueSpinAwards', () => {
  it('grants exactly one spin on the third consecutive logging day', () => {
    const due = computeDueSpinAwards(3, '2026-06-13', []);
    expect(due).toHaveLength(1);
    expect(due[0].streakLength).toBe(3);
    expect(due[0].epochStart).toBe('2026-06-13');
  });

  it('never grants the same milestone twice (reload or repeated saves)', () => {
    const existing = [award('2026-06-13', 3)];
    expect(computeDueSpinAwards(3, '2026-06-13', existing)).toHaveLength(0);
    expect(computeDueSpinAwards(4, '2026-06-13', existing)).toHaveLength(0);
    expect(computeDueSpinAwards(5, '2026-06-13', existing)).toHaveLength(0);
  });

  it('grants no spin before the milestone', () => {
    expect(computeDueSpinAwards(0, '2026-06-13', [])).toHaveLength(0);
    expect(computeDueSpinAwards(2, '2026-06-13', [])).toHaveLength(0);
  });

  it('grants one spin per each additional three-day milestone', () => {
    expect(computeDueSpinAwards(6, 'e', [])).toHaveLength(2);
    expect(computeDueSpinAwards(6, 'e', [award('e', 3)])).toHaveLength(1);
    expect(computeDueSpinAwards(9, 'e', [award('e', 3), award('e', 6)])).toHaveLength(1);
    expect(computeDueSpinAwards(7, 'e', [award('e', 3), award('e', 6)])).toHaveLength(0);
  });

  it('starts milestones over for a new streak epoch', () => {
    const previousStreak = [award('old-epoch', 3), award('old-epoch', 6)];
    const due = computeDueSpinAwards(3, 'new-epoch', previousStreak);
    expect(due).toHaveLength(1);
    expect(due[0].epochStart).toBe('new-epoch');
  });

  it('needs an epoch start', () => {
    expect(computeDueSpinAwards(3, null, [])).toHaveLength(0);
  });

  it('unlocks exactly one spin after a third consecutive day across sequential saves', () => {
    const epoch = '2026-06-13';
    let awarded: SpinAward[] = [];
    let totalSpins = 0;

    for (const day of [1, 2, 3, 4]) {
      const streak = day;
      const due = computeDueSpinAwards(streak, epoch, awarded);
      awarded = [...awarded, ...due];
      totalSpins += due.length;
      if (day === 1 || day === 2) {
        expect(due).toHaveLength(0);
      }
      if (day === 3) {
        expect(due).toHaveLength(1);
      }
      if (day === 4) {
        expect(due).toHaveLength(0);
      }
    }

    expect(totalSpins).toBe(1);
    expect(awarded).toHaveLength(1);
    expect(awarded[0].streakLength).toBe(SPIN_MILESTONE);
  });
});

describe('nextSpinMilestone', () => {
  it('returns the next milestone', () => {
    expect(nextSpinMilestone(0)).toBe(3);
    expect(nextSpinMilestone(2)).toBe(3);
    expect(nextSpinMilestone(3)).toBe(6);
    expect(nextSpinMilestone(5)).toBe(6);
    expect(nextSpinMilestone(6)).toBe(9);
  });
});

describe('applySpin', () => {
  it('consumes one spin and credits points', () => {
    const result = applySpin({ ...EMPTY, spinsAvailable: 2 }, 50);
    expect(result).not.toBeNull();
    expect(result!.points).toBe(50);
    expect(result!.spinsAvailable).toBe(1);
    expect(result!.spinResults).toHaveLength(1);
    expect(result!.spinResults[0].prizePoints).toBe(50);
  });

  it('refuses to spin without available spins', () => {
    expect(applySpin(EMPTY, 50)).toBeNull();
  });

  it('cannot double-spend a reload: each spin consumes exactly one', () => {
    let quest: QuestProgress = { ...EMPTY, spinsAvailable: 1 };
    const first = applySpin(quest, 30);
    expect(first).not.toBeNull();
    quest = first!;
    expect(applySpin(quest, 30)).toBeNull();
    expect(quest.points).toBe(30);
    expect(quest.spinResults).toHaveLength(1);
  });
});

describe('applyClaim', () => {
  it('deducts the cost and records the claim', () => {
    const result = applyClaim({ ...EMPTY, points: 150 }, {
      id: 'coffee-perk',
      title: 'Coffee shop perk',
      costPoints: 100,
    });
    expect(result).not.toBeNull();
    expect(result!.quest.points).toBe(50);
    expect(result!.quest.claims).toHaveLength(1);
    expect(result!.claim.rewardId).toBe('coffee-perk');
  });

  it('rejects claims when points are insufficient', () => {
    expect(
      applyClaim({ ...EMPTY, points: 99 }, {
        id: 'coffee-perk',
        title: 'Coffee shop perk',
        costPoints: 100,
      }),
    ).toBeNull();
  });
});
