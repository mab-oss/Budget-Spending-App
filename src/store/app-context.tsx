import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { RewardDefinition } from '@/constants/rewards';
import { findClaimableReward } from '@/constants/claim-rewards';
import { findWheelPrize, pickRandomPrize, type WheelPrize } from '@/constants/wheel';
import {
  deleteSettings as deleteSettingsApi,
  deleteSpending as deleteSpendingApi,
  fetchSettings as fetchSettingsApi,
  fetchSpending as fetchSpendingApi,
  saveSettings as saveSettingsApi,
  saveSpending as saveSpendingApi,
} from '@/lib/budget-api';
import { computeLoggingStreak, type LoggingStreakSummary } from '@/lib/daily-streak';
import { nextMessageIndex, pickMessage } from '@/lib/messages';
import { getPeriodForDate, toDateKey, type Period } from '@/lib/periods';
import { getEligibleRewardIds, getNextReward } from '@/lib/rewards';
import {
  awardSpins as awardSpinsApi,
  claimReward as claimRewardApi,
  deleteRewards as deleteRewardsApi,
  fetchRewards as fetchRewardsApi,
  spinRewards as spinRewardsApi,
} from '@/lib/rewards-api';
import { computeDueSpinAwards } from '@/lib/spins';
import { entriesInPeriod, sumAmounts, sumEntries } from '@/lib/spending';
import { computeStreakSummary, type StreakSummary } from '@/lib/streak';
import { computeWinCheckins } from '@/lib/wins';
import { clearCheckins, loadCheckins, upsertCheckin } from '@/storage/checkins';
import {
  awardSpinMilestones,
  clearQuestProgress,
  EMPTY_QUEST,
  loadQuestProgress,
  recordClaim,
  recordSpin,
} from '@/storage/quest';
import {
  clearUnlockedRewards,
  loadUnlockedRewards,
  unlockRewards,
} from '@/storage/rewards';
import { loadSessionToken } from '@/storage/session';
import { clearSettings, loadSettings, saveSettings } from '@/storage/settings';
import {
  clearSpendingEntries,
  loadSpendingEntries,
  upsertSpendingEntry,
} from '@/storage/spending';
import type {
  AppUser,
  CategoryAmounts,
  Checkin,
  CheckinStatus,
  PeriodType,
  QuestProgress,
  Settings,
  SpendingEntry,
  UnlockedReward,
} from '@/types';

import { useAuth } from './auth-context';

interface OnboardingInput {
  periodType: PeriodType;
  budgetCents: number;
  currency: string;
}

interface SettingsPatch {
  periodType?: PeriodType;
  budgetCents?: number;
  currency?: string;
}

export interface OverBudgetNotice {
  periodType: PeriodType;
  spentCents: number;
  budgetCents: number;
  overByCents: number;
}

export interface AppNotice {
  id: number;
  message: string;
  wheel: boolean;
  overBudget: OverBudgetNotice | null;
}

export interface SaveSpendingResult {
  entry: SpendingEntry;
  message: string;
  earnedSpin: boolean;
  overBudget: OverBudgetNotice | null;
}

interface AppContextValue {
  ready: boolean;
  loadError: string | null;
  settings: Settings | null;
  checkins: Checkin[];
  unlockedRewards: UnlockedReward[];
  currentPeriod: Period | null;
  currentCheckin: Checkin | null;
  streak: StreakSummary;
  nextReward: RewardDefinition | null;
  spendingEntries: SpendingEntry[];
  quest: QuestProgress;
  todayEntry: SpendingEntry | null;
  todayTotalCents: number;
  periodSpentCents: number;
  loggingStreak: LoggingStreakSummary;
  notice: AppNotice | null;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  updateSettings: (patch: SettingsPatch) => Promise<void>;
  logSpending: (amountCents: number) => Checkin;
  saveSpendingEntry: (dateKey: string, amounts: CategoryAmounts) => Promise<SaveSpendingResult>;
  spinWheel: () => Promise<WheelPrize | null>;
  claimReward: (rewardId: string) => Promise<boolean>;
  clearNotice: () => void;
  resetProgress: () => Promise<void>;
  resetAll: () => Promise<void>;
  refresh: () => void;
  retryLoad: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const EMPTY_STREAK: StreakSummary = { current: 0, best: 0 };

function messageFor(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Something went wrong.';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { currentUser } = useAuth();

  return (
    <UserAppProvider key={currentUser?.id ?? 'guest'} user={currentUser}>
      {children}
    </UserAppProvider>
  );
}

function UserAppProvider({ user, children }: { user: AppUser | null; children: ReactNode }) {
  const userId = user?.id ?? null;
  // Backend accounts have a token; demo accounts only have a user id.
  // Checked once per sign-in, so another tab cannot change it.
  const [isBackendAccount] = useState(() => Boolean(userId && loadSessionToken()));

  const [settings, setSettings] = useState<Settings | null>(() =>
    userId && !isBackendAccount ? loadSettings(userId) : null,
  );
  const [checkins, setCheckins] = useState<Checkin[]>(() =>
    userId ? loadCheckins(userId) : [],
  );
  const [unlockedRewards, setUnlockedRewards] = useState<UnlockedReward[]>(() =>
    userId ? loadUnlockedRewards(userId) : [],
  );
  const [spendingEntries, setSpendingEntries] = useState<SpendingEntry[]>(() =>
    userId && !isBackendAccount ? loadSpendingEntries(userId) : [],
  );
  const [quest, setQuest] = useState<QuestProgress>(() =>
    userId && !isBackendAccount ? loadQuestProgress(userId) : { ...EMPTY_QUEST },
  );
  const [ready, setReady] = useState(!isBackendAccount);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState<AppNotice | null>(null);
  const [messageIndex, setMessageIndex] = useState(0);

  // Real accounts load their budget, spending and rewards from the backend.
  useEffect(() => {
    if (!isBackendAccount) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [nextSettings, nextSpending, nextQuest] = await Promise.all([
          fetchSettingsApi(),
          fetchSpendingApi(),
          fetchRewardsApi(),
        ]);
        if (cancelled) {
          return;
        }
        setSettings(nextSettings);
        setSpendingEntries(nextSpending);
        setQuest(nextQuest);
        setReady(true);
      } catch (error) {
        if (!cancelled) {
          setLoadError(messageFor(error));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isBackendAccount, reloadKey]);

  const retryLoad = useCallback(() => {
    setReady(false);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }, []);

  const refresh = useCallback(() => {
    if (isBackendAccount) {
      retryLoad();
      return;
    }
    if (!userId) {
      setSettings(null);
      setCheckins([]);
      setUnlockedRewards([]);
      setSpendingEntries([]);
      setQuest({ ...EMPTY_QUEST });
      return;
    }
    setSettings(loadSettings(userId));
    setCheckins(loadCheckins(userId));
    setUnlockedRewards(loadUnlockedRewards(userId));
    setSpendingEntries(loadSpendingEntries(userId));
    setQuest(loadQuestProgress(userId));
  }, [userId, isBackendAccount, retryLoad]);

  const completeOnboarding = useCallback(
    async (input: OnboardingInput) => {
      if (!userId) {
        return;
      }
      const next: Settings = {
        periodType: input.periodType,
        budgetCents: input.budgetCents,
        currency: input.currency,
        weekStartDay: 0,
        trackingStart: toDateKey(new Date()),
        onboardingComplete: true,
      };
      if (isBackendAccount) {
        const saved = await saveSettingsApi(next);
        setSettings(saved);
        return;
      }
      saveSettings(userId, next);
      refresh();
    },
    [userId, isBackendAccount, refresh],
  );

  const updateSettings = useCallback(
    async (patch: SettingsPatch) => {
      if (!userId) {
        return;
      }
      if (isBackendAccount) {
        if (!settings) {
          return;
        }
        // The backend replaces settings, so send every field.
        const saved = await saveSettingsApi({ ...settings, ...patch });
        setSettings(saved);
        return;
      }
      const current = loadSettings(userId);
      if (!current) {
        return;
      }
      saveSettings(userId, { ...current, ...patch });
      refresh();
    },
    [userId, isBackendAccount, settings, refresh],
  );

  const logSpending = useCallback(
    (amountCents: number): Checkin => {
      if (!userId) {
        throw new Error('Sign in first.');
      }
      if (!settings) {
        throw new Error('Set up your budget first.');
      }
      const period = getPeriodForDate(
        new Date(),
        settings.periodType,
        settings.weekStartDay,
      );
      const status: CheckinStatus = amountCents <= settings.budgetCents ? 'win' : 'lose';
      const saved = upsertCheckin(userId, {
        periodStart: period.startKey,
        periodEnd: period.endKey,
        periodType: settings.periodType,
        budgetCents: settings.budgetCents,
        spentCents: amountCents,
        status,
      });
      const all = loadCheckins(userId);
      const summary = computeStreakSummary(
        all,
        settings.periodType,
        settings.weekStartDay,
        new Date(),
        settings.trackingStart,
      );
      unlockRewards(userId, getEligibleRewardIds(summary.best, settings.periodType));
      setCheckins(all);
      setUnlockedRewards(loadUnlockedRewards(userId));
      return saved;
    },
    [userId, settings],
  );

  const saveSpendingEntry = useCallback(
    async (dateKey: string, amounts: CategoryAmounts): Promise<SaveSpendingResult> => {
      if (!userId) {
        throw new Error('Sign in first.');
      }
      const totalCents = sumAmounts(amounts);
      if (totalCents <= 0) {
        throw new Error('Enter at least one amount.');
      }

      let entry: SpendingEntry;
      let entries: SpendingEntry[];
      if (isBackendAccount) {
        entry = await saveSpendingApi(dateKey, amounts);
        entries = [
          ...spendingEntries.filter((item) => item.dateKey !== dateKey),
          entry,
        ].sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0));
        setSpendingEntries(entries);
      } else {
        entry = upsertSpendingEntry(userId, dateKey, amounts, totalCents);
        entries = loadSpendingEntries(userId);
        setSpendingEntries(entries);
      }

      // Warn when this save leaves the current day or week over budget.
      const period = settings
        ? getPeriodForDate(new Date(), settings.periodType, settings.weekStartDay)
        : null;
      const periodSpentCents = period
        ? sumEntries(entriesInPeriod(entries, period.startKey, period.endKey))
        : 0;
      const overBudget =
        settings && periodSpentCents > settings.budgetCents
          ? {
              periodType: settings.periodType,
              spentCents: periodSpentCents,
              budgetCents: settings.budgetCents,
              overByCents: periodSpentCents - settings.budgetCents,
            }
          : null;

      // Spins follow the saved spending. Demo accounts keep them on this device.
      const streak = computeLoggingStreak(entries, new Date());
      const questNow = isBackendAccount ? quest : loadQuestProgress(userId);
      const dueAwards = computeDueSpinAwards(
        streak.current,
        streak.currentStartKey,
        questNow.spinAwards,
      );
      let earnedSpin = false;
      if (dueAwards.length > 0) {
        if (isBackendAccount) {
          try {
            const nextQuest = await awardSpinsApi(dueAwards);
            setQuest(nextQuest);
            earnedSpin = true;
          } catch {
            // Keep the saved spending and its message even if the award fails.
          }
        } else {
          awardSpinMilestones(userId, dueAwards);
          setQuest(loadQuestProgress(userId));
          earnedSpin = true;
        }
      }

      const message = pickMessage(messageIndex);
      setMessageIndex((prev) => nextMessageIndex(prev));
      setNotice({
        id: Date.now(),
        message,
        wheel: earnedSpin,
        overBudget,
      });

      return { entry, message, earnedSpin, overBudget };
    },
    [userId, isBackendAccount, spendingEntries, messageIndex, settings, quest],
  );

  const spinWheel = useCallback(async (): Promise<WheelPrize | null> => {
    if (!userId) {
      return null;
    }
    if (isBackendAccount) {
      const result = await spinRewardsApi();
      setQuest(result.rewards);
      return findWheelPrize(result.prizePoints);
    }
    const prize = pickRandomPrize();
    const next = recordSpin(userId, prize.points);
    if (!next) {
      return null;
    }
    setQuest(next);
    return prize;
  }, [userId, isBackendAccount]);

  const claimReward = useCallback(
    async (rewardId: string): Promise<boolean> => {
      if (!userId) {
        return false;
      }
      const reward = findClaimableReward(rewardId);
      if (!reward) {
        return false;
      }
      if (isBackendAccount) {
        const next = await claimRewardApi(rewardId);
        setQuest(next);
        return true;
      }
      const next = recordClaim(userId, reward);
      if (!next) {
        return false;
      }
      setQuest(next);
      return true;
    },
    [userId, isBackendAccount],
  );

  const clearNotice = useCallback(() => setNotice(null), []);

  const resetProgress = useCallback(async () => {
    if (!userId) {
      return;
    }
    if (isBackendAccount) {
      await deleteSpendingApi();
      await deleteRewardsApi();
      clearCheckins(userId);
      clearUnlockedRewards(userId);
      clearQuestProgress(userId);
      setSpendingEntries([]);
      setCheckins([]);
      setUnlockedRewards([]);
      setQuest({ ...EMPTY_QUEST });
      setNotice(null);
      return;
    }
    clearCheckins(userId);
    clearUnlockedRewards(userId);
    clearSpendingEntries(userId);
    clearQuestProgress(userId);
    setNotice(null);
    refresh();
  }, [userId, isBackendAccount, refresh]);

  const resetAll = useCallback(async () => {
    if (!userId) {
      return;
    }
    if (isBackendAccount) {
      await deleteSpendingApi();
      await deleteRewardsApi();
      await deleteSettingsApi();
      clearCheckins(userId);
      clearUnlockedRewards(userId);
      clearQuestProgress(userId);
      setSpendingEntries([]);
      setCheckins([]);
      setUnlockedRewards([]);
      setQuest({ ...EMPTY_QUEST });
      setSettings(null);
      setNotice(null);
      return;
    }
    clearCheckins(userId);
    clearUnlockedRewards(userId);
    clearSpendingEntries(userId);
    clearQuestProgress(userId);
    clearSettings(userId);
    setNotice(null);
    refresh();
  }, [userId, isBackendAccount, refresh]);

  const now = new Date();
  const todayKey = toDateKey(now);
  const currentPeriod = settings
    ? getPeriodForDate(now, settings.periodType, settings.weekStartDay)
    : null;
  // Spending decides the win streak; stored check-ins only fill periods with no spending.
  const winCheckins = useMemo(
    () =>
      settings ? computeWinCheckins(spendingEntries, checkins, settings) : checkins,
    [settings, spendingEntries, checkins],
  );
  const currentCheckin =
    currentPeriod && settings
      ? (winCheckins.find(
          (checkin) =>
            checkin.periodStart === currentPeriod.startKey &&
            checkin.periodType === settings.periodType,
        ) ?? null)
      : null;
  const streak = settings
    ? computeStreakSummary(
        winCheckins,
        settings.periodType,
        settings.weekStartDay,
        now,
        settings.trackingStart,
      )
    : EMPTY_STREAK;
  const nextReward = settings ? getNextReward(streak.best, settings.periodType) : null;
  const todayEntry = spendingEntries.find((entry) => entry.dateKey === todayKey) ?? null;
  const todayTotalCents = todayEntry?.totalCents ?? 0;
  const periodSpentCents = currentPeriod
    ? sumEntries(entriesInPeriod(spendingEntries, currentPeriod.startKey, currentPeriod.endKey))
    : 0;
  const loggingStreak = computeLoggingStreak(spendingEntries, now);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      loadError,
      settings,
      checkins: winCheckins,
      unlockedRewards,
      currentPeriod,
      currentCheckin,
      streak,
      nextReward,
      spendingEntries,
      quest,
      todayEntry,
      todayTotalCents,
      periodSpentCents,
      loggingStreak,
      notice,
      completeOnboarding,
      updateSettings,
      logSpending,
      saveSpendingEntry,
      spinWheel,
      claimReward,
      clearNotice,
      resetProgress,
      resetAll,
      refresh,
      retryLoad,
    }),
    [
      ready,
      loadError,
      settings,
      winCheckins,
      unlockedRewards,
      currentPeriod,
      currentCheckin,
      streak,
      nextReward,
      spendingEntries,
      quest,
      todayEntry,
      todayTotalCents,
      periodSpentCents,
      loggingStreak,
      notice,
      completeOnboarding,
      updateSettings,
      logSpending,
      saveSpendingEntry,
      spinWheel,
      claimReward,
      clearNotice,
      resetProgress,
      resetAll,
      refresh,
      retryLoad,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
