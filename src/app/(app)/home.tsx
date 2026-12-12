import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AffordCard } from '@/components/afford-card';
import { BillsDueCard } from '@/components/bills-due-card';
import { Button } from '@/components/button';
import { Card, CardFadeProvider } from '@/components/card';
import { GettingStartedCard } from '@/components/getting-started-card';
import { LimitsCard } from '@/components/limits-card';
import { LoadError } from '@/components/load-error';
import { OverBudgetAlert } from '@/components/over-budget-alert';
import { Loading } from '@/components/loading';
import { Page } from '@/components/page';
import { PaydayCard } from '@/components/payday-card';
import { PrizeWheel } from '@/components/prize-wheel';
import { ProgressBar } from '@/components/progress-bar';
import { SavingsReminderCard } from '@/components/savings-reminder-card';
import { StatusBadge } from '@/components/status-badge';
import { ThemedText } from '@/components/themed-text';
import { CLAIMABLE_REWARDS } from '@/constants/claim-rewards';
import { SPENDING_CATEGORIES } from '@/constants/categories';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney } from '@/lib/money';
import { formatPeriodLabel } from '@/lib/periods';
import { getAlmostThereReward } from '@/lib/rewards';
import { formatDayLabel } from '@/lib/spending';
import { nextSpinMilestone } from '@/lib/spins';
import { useApp } from '@/store/app-context';

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

const FIRST_REWARD = CLAIMABLE_REWARDS[0];

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const {
    ready,
    settings,
    currentPeriod,
    periodSpentCents,
    todayEntry,
    todayTotalCents,
    loggingStreak,
    streak,
    quest,
    spendingEntries,
    notice,
    clearNotice,
    spinWheel,
    loadError,
    retryLoad,
  } = useApp();

  const [wheelOpenedByUser, setWheelOpenedByUser] = useState(false);
  const overBudget = notice?.overBudget ?? null;
  const warningOpen = overBudget !== null;
  const banner = notice && !overBudget ? notice.message : null;
  const wheelOpen = wheelOpenedByUser || ((notice?.wheel ?? false) && !warningOpen);

  useEffect(() => {
    if (!notice || wheelOpen || warningOpen) {
      return;
    }
    const timer = setTimeout(() => clearNotice(), 7000);
    return () => clearTimeout(timer);
  }, [notice, wheelOpen, warningOpen, clearNotice]);

  const openWheel = () => setWheelOpenedByUser(true);
  const closeWheel = () => {
    setWheelOpenedByUser(false);
    clearNotice();
  };
  const dismissWarning = () => {
    // A spin earned by this save waits until the warning is out of the way.
    if (notice?.wheel) {
      setWheelOpenedByUser(true);
    }
    clearNotice();
  };
  const editToday = () => {
    clearNotice();
    router.push('/checkin');
  };

  if (!ready || !settings || !currentPeriod) {
    return loadError ? (
      <LoadError message={loadError} onRetry={retryLoad} />
    ) : (
      <Loading label="Loading your quest..." />
    );
  }

  const currency = settings.currency;
  const budget = settings.budgetCents;
  const periodOver = periodSpentCents > budget;
  const periodProgress = budget > 0 ? periodSpentCents / budget : 0;
  const remaining = budget - periodSpentCents;
  const periodStatus = periodOver ? 'lose' : 'win';
  const todayCategories = todayEntry
    ? SPENDING_CATEGORIES.filter((category) => (todayEntry.amounts[category.id] ?? 0) > 0)
    : [];
  const recentEntries = spendingEntries.slice(0, 5);
  const daysToSpin = Math.max(
    0,
    nextSpinMilestone(loggingStreak.current) - loggingStreak.current,
  );
  const nextRewardProgress =
    FIRST_REWARD.costPoints > 0 ? Math.min(1, quest.points / FIRST_REWARD.costPoints) : 1;
  const periodWord = overBudget?.periodType === 'weekly' ? 'this week' : 'today';
  const overBudgetMessage = overBudget
    ? `You've spent ${formatMoney(overBudget.spentCents, currency)} of your ${formatMoney(overBudget.budgetCents, currency)} budget ${periodWord}, ${formatMoney(overBudget.overByCents, currency)} over. ${
        periodWord === 'this week' ? 'This week' : 'Today'
      } won't count as a win unless you lower it.`
    : '';
  const loggingUnit = loggingStreak.current === 1 ? 'day in a row' : 'days in a row';
  const winUnit =
    settings.periodType === 'weekly'
      ? streak.current === 1
        ? 'week under budget'
        : 'weeks under budget'
      : streak.current === 1
        ? 'day under budget'
        : 'days under budget';
  const almostThere = getAlmostThereReward(
    streak.current,
    streak.best,
    settings.periodType,
  );
  const almostThereUnit =
    settings.periodType === 'weekly'
      ? almostThere?.winsNeeded === 1
        ? 'week'
        : 'weeks'
      : almostThere?.winsNeeded === 1
        ? 'day'
        : 'days';

  return (
    <CardFadeProvider>
      <Page>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <ThemedText type="label" themeColor="textSecondary">
              Your quest
            </ThemedText>
            <ThemedText type="heading">
              {todayEntry ? "Spending logged today" : 'Ready to log today?'}
            </ThemedText>
          </View>
          <View style={[styles.streakPill, { backgroundColor: theme.warningSoft }]}>
            <Ionicons name="flame" size={16} color={theme.warning} />
            <ThemedText type="smallBold" style={{ color: theme.warning }}>
              {loggingStreak.current}
            </ThemedText>
          </View>
        </View>

        {banner ? (
          <View
            style={[
              styles.banner,
              { backgroundColor: theme.successSoft, borderColor: theme.success },
            ]}>
            <Ionicons name="megaphone" size={16} color={theme.success} />
            <ThemedText type="small" style={styles.grow}>
              {banner}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss message"
              onPress={clearNotice}
              hitSlop={8}
              style={({ pressed }) => [webCursor, { opacity: pressed ? 0.6 : 1 }]}>
              <Ionicons name="close" size={16} color={theme.textSecondary} />
            </Pressable>
          </View>
        ) : null}

        <Card style={styles.cardStack}>
          <View style={styles.rowBetween}>
            <View style={styles.grow}>
              <ThemedText type="caption" themeColor="textSecondary">
                Spent today
              </ThemedText>
              <View style={styles.amountRow}>
                <ThemedText type="hero">{formatMoney(todayTotalCents, currency)}</ThemedText>
              </View>
            </View>
            <StatusBadge status={periodStatus} />
          </View>

          <View style={styles.rowBetween}>
            <ThemedText type="caption" themeColor="textSecondary">
              {formatPeriodLabel(currentPeriod, settings.periodType)}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {formatMoney(periodSpentCents, currency)} of {formatMoney(budget, currency)}
            </ThemedText>
          </View>

          <ProgressBar
            value={periodProgress}
            tone={periodOver ? 'danger' : 'success'}
            height={12}
          />

          <View style={styles.rowBetween}>
            <ThemedText type="caption" themeColor="textSecondary">
              {periodOver ? 'Over budget' : 'Remaining'}
            </ThemedText>
            <ThemedText
              type="smallBold"
              style={{ color: periodOver ? theme.danger : theme.success }}>
              {formatMoney(Math.abs(remaining), currency)}
            </ThemedText>
          </View>

          {todayCategories.length > 0 ? (
            <View style={styles.chipWrap}>
              {todayCategories.map((category) => (
                <View
                  key={category.id}
                  style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
                  <Ionicons name={category.icon} size={12} color={theme.primary} />
                  <ThemedText type="caption">{category.label}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {formatMoney(todayEntry?.amounts[category.id] ?? 0, currency)}
                  </ThemedText>
                </View>
              ))}
            </View>
          ) : null}

          <Button
            title={todayEntry ? "Edit today's entry" : 'Log spending'}
            icon={todayEntry ? 'create-outline' : 'add'}
            onPress={() => router.push('/checkin')}
          />
        </Card>

        <GettingStartedCard />

        <PaydayCard />

        <LimitsCard />

        <BillsDueCard />

        <AffordCard />

        <SavingsReminderCard />

        {quest.spinsAvailable > 0 ? (
          <Card tone="warning" style={styles.cardStack}>
            <View style={styles.rewardHeader}>
              <View style={[styles.rewardIcon, { backgroundColor: theme.warningSoft }]}>
                <Ionicons name="gift" size={18} color={theme.warning} />
              </View>
              <View style={styles.grow}>
                <ThemedText type="smallBold">
                  You have {quest.spinsAvailable} prize{' '}
                  {quest.spinsAvailable === 1 ? 'spin' : 'spins'}!
                </ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  Earned every 3 consecutive logging days.
                </ThemedText>
              </View>
            </View>
            <Button
              title="Spin the prize wheel"
              icon="gift-outline"
              onPress={openWheel}
            />
          </Card>
        ) : null}

        <View style={styles.statGrid}>
          <Card style={styles.statCard}>
            <ThemedText type="caption" themeColor="textSecondary">
              Logging streak
            </ThemedText>
            <ThemedText type="subtitle" style={{ color: theme.warning }}>
              {loggingStreak.current}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {loggingUnit}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              Best: {loggingStreak.best}
            </ThemedText>
          </Card>
          <Card style={styles.statCard}>
            <ThemedText type="caption" themeColor="textSecondary">
              Win streak
            </ThemedText>
            <ThemedText type="subtitle" style={{ color: theme.primary }}>
              {streak.current}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {winUnit}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              Best: {streak.best}
            </ThemedText>
          </Card>
        </View>

        {almostThere && almostThere.winsNeeded >= 1 && almostThere.winsNeeded <= 2 ? (
          <Card tone="warning" style={styles.almostCard}>
            <View style={styles.rewardHeader}>
              <View style={[styles.rewardIcon, { backgroundColor: theme.warningSoft }]}>
                <Ionicons
                  name={almostThere.reward.icon as keyof typeof Ionicons.glyphMap}
                  size={18}
                  color={theme.warning}
                />
              </View>
              <View style={styles.grow}>
                <ThemedText type="smallBold" style={{ color: theme.warning }}>
                  Almost there!
                </ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  {almostThere.winsNeeded} more winning {almostThereUnit}{' '}
                  {almostThere.winsNeeded === 1 ? 'unlocks' : 'unlock'}{' '}
                  {almostThere.reward.title}.
                </ThemedText>
              </View>
            </View>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push('/rewards')}
              style={({ pressed }) => [
                styles.almostLink,
                webCursor,
                { opacity: pressed ? 0.7 : 1 },
              ]}>
              <ThemedText type="smallBold" style={{ color: theme.primary }}>
                View badges
              </ThemedText>
              <Ionicons name="chevron-forward" size={14} color={theme.primary} />
            </Pressable>
          </Card>
        ) : null}

        <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
          {daysToSpin === 0
            ? 'Spin milestone reached — check your prize wheel!'
            : `Log ${daysToSpin} more ${daysToSpin === 1 ? 'day' : 'days'} for your next spin.`}
        </ThemedText>

        <Card style={styles.cardStack}>
          <View style={styles.rowBetween}>
            <ThemedText type="caption" themeColor="textSecondary">
              Points balance
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {quest.spinsAvailable} spin{quest.spinsAvailable === 1 ? '' : 's'} available
            </ThemedText>
          </View>
          <View style={styles.amountRow}>
            <ThemedText type="subtitle" style={{ color: theme.primary }}>
              {quest.points}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              points
            </ThemedText>
          </View>
          <ThemedText type="caption" themeColor="textSecondary">
            Progress toward {FIRST_REWARD.title} ({FIRST_REWARD.costPoints} points)
          </ThemedText>
          <ProgressBar
            value={nextRewardProgress}
            tone={quest.points >= FIRST_REWARD.costPoints ? 'success' : 'primary'}
            height={8}
          />
          <Button
            title="View rewards"
            variant="secondary"
            icon="gift-outline"
            onPress={() => router.push('/rewards')}
          />
        </Card>

        <View style={styles.historySection}>
          <View style={styles.rowBetween}>
            <ThemedText type="smallBold">Recent spending</ThemedText>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push('/history')}
              style={({ pressed }) => [webCursor, { opacity: pressed ? 0.7 : 1 }]}>
              <ThemedText type="smallBold" style={{ color: theme.primary }}>
                View all
              </ThemedText>
            </Pressable>
          </View>

          {recentEntries.length === 0 ? (
            <Card style={styles.empty}>
              <Ionicons name="receipt-outline" size={32} color={theme.textSecondary} />
              <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
                No spending logged yet. Your dated history will show up here.
              </ThemedText>
            </Card>
          ) : (
            <View style={styles.list}>
              {recentEntries.map((entry) => (
                <Card key={entry.id} style={styles.entryRow}>
                  <View style={styles.grow}>
                    <ThemedText type="smallBold">{formatDayLabel(entry.dateKey)}</ThemedText>
                    <ThemedText type="caption" themeColor="textSecondary">
                      {Object.values(entry.amounts).filter((value) => (value ?? 0) > 0).length}{' '}
                      categor
                      {Object.values(entry.amounts).filter((value) => (value ?? 0) > 0).length === 1
                        ? 'y'
                        : 'ies'}
                    </ThemedText>
                  </View>
                  <ThemedText type="smallBold">
                    {formatMoney(entry.totalCents, currency)}
                  </ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit entry for ${formatDayLabel(entry.dateKey)}`}
                    onPress={() =>
                      router.push({ pathname: '/checkin', params: { date: entry.dateKey } })
                    }
                    style={({ pressed }) => [
                      styles.editButton,
                      { borderColor: theme.border },
                      webCursor,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}>
                    <Ionicons name="create-outline" size={14} color={theme.primary} />
                    <ThemedText type="caption" style={{ color: theme.primary }}>
                      Edit
                    </ThemedText>
                  </Pressable>
                </Card>
              ))}
            </View>
          )}
        </View>

        <OverBudgetAlert
          visible={warningOpen}
          message={overBudgetMessage}
          onDismiss={dismissWarning}
          onEdit={editToday}
        />

        <PrizeWheel
          visible={wheelOpen}
          spins={quest.spinsAvailable}
          onSpin={spinWheel}
          onClose={closeWheel}
        />
      </Page>
    </CardFadeProvider>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerText: { flex: 1, gap: 2 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  cardStack: { gap: Spacing.two },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  grow: { flex: 1 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  statGrid: { flexDirection: 'row', gap: Spacing.three },
  statCard: { flex: 1, gap: Spacing.one },
  almostCard: { gap: Spacing.two },
  almostLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    alignSelf: 'flex-start',
  },
  rewardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rewardIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  historySection: { gap: Spacing.two },
  list: { gap: Spacing.two },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
  },
});
