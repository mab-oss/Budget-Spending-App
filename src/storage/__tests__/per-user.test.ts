import { keys } from '@/storage/storage';
import {
  clearQuestProgress,
  loadQuestProgress,
  recordClaim,
  recordSpin,
  awardSpinMilestones,
} from '@/storage/quest';
import {
  clearSpendingEntries,
  loadSpendingEntries,
  upsertSpendingEntry,
} from '@/storage/spending';

function installMockStorage(): void {
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
  (globalThis as unknown as { window: unknown }).window = { localStorage };
}

const award3 = { epochStart: '2026-06-13', streakLength: 3, awardedAt: '2026-06-15T00:00:00.000Z' };

describe('per-user storage separation', () => {
  beforeEach(() => {
    installMockStorage();
  });

  it('uses distinct keys per user', () => {
    expect(keys.spending('maya')).not.toBe(keys.spending('leo'));
    expect(keys.quest('maya')).not.toBe(keys.quest('leo'));
    expect(keys.spending('maya')).toContain('maya');
    expect(keys.quest('sam')).toContain('sam');
  });

  it('keeps spending entries separate per user', () => {
    upsertSpendingEntry('maya', '2026-06-15', { groceries: 2500 }, 2500);

    expect(loadSpendingEntries('maya')).toHaveLength(1);
    expect(loadSpendingEntries('leo')).toHaveLength(0);

    upsertSpendingEntry('leo', '2026-06-15', { rent: 90000 }, 90000);
    expect(loadSpendingEntries('maya')[0].totalCents).toBe(2500);
    expect(loadSpendingEntries('leo')[0].totalCents).toBe(90000);
  });

  it('restores entries after a reload', () => {
    upsertSpendingEntry('maya', '2026-06-15', { groceries: 2500 }, 2500);
    const restored = loadSpendingEntries('maya');
    expect(restored).toHaveLength(1);
    expect(restored[0].dateKey).toBe('2026-06-15');
    expect(restored[0].totalCents).toBe(2500);
  });

  it('updates the same day instead of duplicating it', () => {
    upsertSpendingEntry('maya', '2026-06-15', { groceries: 2500 }, 2500);
    upsertSpendingEntry('maya', '2026-06-15', { groceries: 2500, other: 500 }, 3000);
    const entries = loadSpendingEntries('maya');
    expect(entries).toHaveLength(1);
    expect(entries[0].totalCents).toBe(3000);
  });

  it('keeps quest progress separate per user', () => {
    awardSpinMilestones('maya', [award3]);
    expect(loadQuestProgress('maya').spinsAvailable).toBe(1);
    expect(loadQuestProgress('leo').spinsAvailable).toBe(0);
    expect(loadQuestProgress('leo').points).toBe(0);
  });

  it('never awards the same spin twice', () => {
    awardSpinMilestones('maya', [award3]);
    awardSpinMilestones('maya', [award3]);
    awardSpinMilestones('maya', [award3]);
    expect(loadQuestProgress('maya').spinsAvailable).toBe(1);
    expect(loadQuestProgress('maya').spinAwards).toHaveLength(1);
  });

  it('persists spins and points across reloads', () => {
    awardSpinMilestones('maya', [award3]);
    const afterAward = recordSpin('maya', 50);
    expect(afterAward).not.toBeNull();

    const reloaded = loadQuestProgress('maya');
    expect(reloaded.spinsAvailable).toBe(0);
    expect(reloaded.points).toBe(50);
    expect(reloaded.spinResults).toHaveLength(1);
  });

  it('persists claims and deducts points once', () => {
    awardSpinMilestones('maya', [award3]);
    recordSpin('maya', 150);

    const claim = recordClaim('maya', {
      id: 'coffee-perk',
      title: 'Coffee shop perk',
      costPoints: 100,
    });
    expect(claim).not.toBeNull();

    const reloaded = loadQuestProgress('maya');
    expect(reloaded.points).toBe(50);
    expect(reloaded.claims).toHaveLength(1);
    expect(reloaded.claims[0].rewardId).toBe('coffee-perk');

    expect(
      recordClaim('maya', { id: 'retail-coupon', title: 'Retail coupon', costPoints: 500 }),
    ).toBeNull();
    expect(loadQuestProgress('maya').claims).toHaveLength(1);
  });

  it('clears only the given user data', () => {
    upsertSpendingEntry('maya', '2026-06-15', { groceries: 2500 }, 2500);
    upsertSpendingEntry('leo', '2026-06-15', { rent: 90000 }, 90000);
    awardSpinMilestones('maya', [award3]);

    clearSpendingEntries('maya');
    clearQuestProgress('maya');

    expect(loadSpendingEntries('maya')).toHaveLength(0);
    expect(loadQuestProgress('maya').spinsAvailable).toBe(0);
    expect(loadSpendingEntries('leo')).toHaveLength(1);
    expect(loadQuestProgress('leo').spinsAvailable).toBe(0);
  });
});
