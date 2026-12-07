import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { RewardDefinition } from '@/constants/rewards';
import { findClaimableReward } from '@/constants/claim-rewards';
import { pickRandomPrize, type WheelPrize } from '@/constants/wheel';
import { computeLoggingStreak, type LoggingStreakSummary } from '@/lib/daily-streak';
import { nextMessageIndex, pickMessage } from '@/lib/messages';
import { getPeriodForDate, toDateKey, type Period } from '@/lib/periods';
import { getEligibleRewardIds, getNextReward } from '@/lib/rewards';
import { computeDueSpinAwards } from '@/lib/spins';
import { entriesInPeriod, sumAmounts, sumEntries } from '@/lib/spending';
import { computeStreakSummary, type StreakSummary } from '@/lib/streak';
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
import { clearSettings, loadSettings, saveSettings } from '@/storage/settings';
import {
  clearSpendingEntries,
  loadSpendingEntries,
  upsertSpendingEntry,
} from '@/storage/spending';
import type {
  CategoryAmounts,
  Checkin,
  CheckinStatus,
  DemoUser,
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

export interface AppNotice {
  id: number;
  message: string;
  wheel: boolean;
}

export interface SaveSpendingResult {
  entry: SpendingEntry;
  message: string;
  earnedSpin: boolean;
}

interface AppContextValue {
  ready: boolean;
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
  completeOnboarding: (input: OnboardingInput) => void;
  updateSettings: (patch: SettingsPatch) => void;
  logSpending: (amountCents: number) => Checkin;
  saveSpendingEntry: (dateKey: string, amounts: CategoryAmounts) => SaveSpendingResult;
  spinWheel: () => WheelPrize | null;
  claimReward: (rewardId: string) => boolean;
  clearNotice: () => void;
  resetProgress: () => void;
  resetAll: () => void;
  refresh: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const EMPTY_STREAK: StreakSummary = { current: 0, best: 0 };

export function AppProvider({ children }: { children: ReactNode }) {
  const { currentUser } = useAuth();

  return (
    <UserAppProvider key={currentUser?.id ?? 'guest'} user={currentUser}>
      {children}
    </UserAppProvider>
  );
}

function UserAppProvider({ user, children }: { user: DemoUser | null; children: ReactNode }) {
  const userId = user?.id ?? null;
  const ready = true;

  const [settings, setSettings] = useState<Settings | null>(() =>
    userId ? loadSettings(userId) : null,
  );
  const [checkins, setCheckins] = useState<Checkin[]>(() =>
    userId ? loadCheckins(userId) : [],
  );
  const [unlockedRewards, setUnlockedRewards] = useState<UnlockedReward[]>(() =>
    userId ? loadUnlockedRewards(userId) : [],
  );
  const [spendingEntries, setSpendingEntries] = useState<SpendingEntry[]>(() =>
    userId ? loadSpendingEntries(userId) : [],
  );
  const [quest, setQuest] = useState<QuestProgress>(() =>
    userId ? loadQuestProgress(userId) : { ...EMPTY_QUEST },
  );
  const [notice, setNotice] = useState<AppNotice | null>(null);
  const [messageIndex, setMessageIndex] = useState(0);

  const refresh = useCallback(() => {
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
  }, [userId]);

  const completeOnboarding = useCallback(
    (input: OnboardingInput) => {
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
      saveSettings(userId, next);
      refresh();
    },
    [userId, refresh],
  );

  const updateSettings = useCallback(
    (patch: SettingsPatch) => {
      if (!userId) {
        return;
      }
      const current = loadSettings(userId);
      if (!current) {
        return;
      }
      saveSettings(userId, { ...current, ...patch });
      refresh();
    },
    [userId, refresh],
  );

  const logSpending = useCallback(
    (amountCents: number): Checkin => {
      if (!userId) {
        throw new Error('Sign in first.');
      }
      const current = loadSettings(userId);
      if (!current) {
        throw new Error('Set up your budget first.');
      }
      const period = getPeriodForDate(new Date(), current.periodType, current.weekStartDay);
      const status: CheckinStatus = amountCents <= current.budgetCents ? 'win' : 'lose';
      const saved = upsertCheckin(userId, {
        periodStart: period.startKey,
        periodEnd: period.endKey,
        periodType: current.periodType,
        budgetCents: current.budgetCents,
        spentCents: amountCents,
        status,
      });
      const all = loadCheckins(userId);
      const summary = computeStreakSummary(
        all,
        current.periodType,
        current.weekStartDay,
        new Date(),
        current.trackingStart,
      );
      unlockRewards(userId, getEligibleRewardIds(summary.best, current.periodType));
      refresh();
      return saved;
    },
    [userId, refresh],
  );

  const saveSpendingEntry = useCallback(
    (dateKey: string, amounts: CategoryAmounts): SaveSpendingResult => {
      if (!userId) {
        throw new Error('Sign in first.');
      }
      const totalCents = sumAmounts(amounts);
      if (totalCents <= 0) {
        throw new Error('Enter at least one amount.');
      }

      const entry = upsertSpendingEntry(userId, dateKey, amounts, totalCents);
      const entries = loadSpendingEntries(userId);
      const streak = computeLoggingStreak(entries, new Date());
      const questNow = loadQuestProgress(userId);
      const dueAwards = computeDueSpinAwards(
        streak.current,
        streak.currentStartKey,
        questNow.spinAwards,
      );
      if (dueAwards.length > 0) {
        awardSpinMilestones(userId, dueAwards);
      }

      const message = pickMessage(messageIndex);
      setMessageIndex((prev) => nextMessageIndex(prev));
      setNotice({
        id: Date.now(),
        message,
        wheel: dueAwards.length > 0,
      });
      refresh();

      return { entry, message, earnedSpin: dueAwards.length > 0 };
    },
    [userId, refresh, messageIndex],
  );

  const spinWheel = useCallback((): WheelPrize | null => {
    if (!userId) {
      return null;
    }
    const prize = pickRandomPrize();
    const next = recordSpin(userId, prize.points);
    if (!next) {
      return null;
    }
    refresh();
    return prize;
  }, [userId, refresh]);

  const claimReward = useCallback(
    (rewardId: string): boolean => {
      if (!userId) {
        return false;
      }
      const reward = findClaimableReward(rewardId);
      if (!reward) {
        return false;
      }
      const next = recordClaim(userId, reward);
      if (!next) {
        return false;
      }
      refresh();
      return true;
    },
    [userId, refresh],
  );

  const clearNotice = useCallback(() => setNotice(null), []);

  const resetProgress = useCallback(() => {
    if (!userId) {
      return;
    }
    clearCheckins(userId);
    clearUnlockedRewards(userId);
    clearSpendingEntries(userId);
    clearQuestProgress(userId);
    setNotice(null);
    refresh();
  }, [userId, refresh]);

  const resetAll = useCallback(() => {
    if (!userId) {
      return;
    }
    clearCheckins(userId);
    clearUnlockedRewards(userId);
    clearSpendingEntries(userId);
    clearQuestProgress(userId);
    clearSettings(userId);
    setNotice(null);
    refresh();
  }, [userId, refresh]);

  const now = new Date();
  const todayKey = toDateKey(now);
  const currentPeriod = settings
    ? getPeriodForDate(now, settings.periodType, settings.weekStartDay)
    : null;
  const currentCheckin =
    currentPeriod && settings
      ? (checkins.find(
          (checkin) =>
            checkin.periodStart === currentPeriod.startKey &&
            checkin.periodType === settings.periodType,
        ) ?? null)
      : null;
  const streak = settings
    ? computeStreakSummary(
        checkins,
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
      settings,
      checkins,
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
    }),
    [
      ready,
      settings,
      checkins,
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
