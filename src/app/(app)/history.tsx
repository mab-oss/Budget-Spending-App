import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LoadError } from '@/components/load-error';
import { Loading } from '@/components/loading';
import { Page } from '@/components/page';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { SPENDING_CATEGORIES } from '@/constants/categories';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchPayments, type BillPayment } from '@/lib/bills-api';
import { formatMoney } from '@/lib/money';
import { categoryTotalsLast30Days, formatDayLabel } from '@/lib/spending';
import { monthlySummary } from '@/lib/summary';
import { loadSessionToken } from '@/storage/session';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

export default function HistoryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { ready: authReady, currentUser } = useAuth();
  const {
    ready: appReady,
    settings,
    spendingEntries,
    checkins,
    loggingStreak,
    loadError,
    retryLoad,
  } = useApp();
  // Demo accounts have no backend token, so there are no bill payments to load.
  const isBackendAccount = Boolean(loadSessionToken());
  const [payments, setPayments] = useState<BillPayment[] | null>(() =>
    isBackendAccount ? null : [],
  );

  // Reload payments every time History is focused so newly paid bills show up.
  useFocusEffect(
    useCallback(() => {
      if (!isBackendAccount) {
        setPayments([]);
        return;
      }
      let cancelled = false;
      void fetchPayments()
        .then((next) => {
          if (!cancelled) {
            setPayments(next);
          }
        })
        .catch(() => {
          // A failed load shows a dash for bills paid; the rest of the card stays.
          if (!cancelled) {
            setPayments(null);
          }
        });
      return () => {
        cancelled = true;
      };
    }, [isBackendAccount]),
  );

  if (!authReady || !appReady) {
    return loadError ? (
      <LoadError message={loadError} onRetry={retryLoad} />
    ) : (
      <Loading label="Loading history..." />
    );
  }

  if (!currentUser) {
    return <Redirect href="/login" />;
  }

  if (!settings) {
    return <Redirect href="/onboarding" />;
  }

  const currency = settings.currency;
  const today = new Date();
  const summary = monthlySummary(spendingEntries, checkins, payments ?? [], today);
  const winsLabel =
    settings.periodType === 'weekly' ? 'Weeks under budget' : 'Days under budget';

  let comparisonText = 'Same as last month';
  let comparisonColor: string = theme.textSecondary;
  if (summary.spentLastMonthCents === 0) {
    comparisonText = 'First month tracked';
  } else if (summary.spentDifferenceCents < 0) {
    comparisonText = `${formatMoney(-summary.spentDifferenceCents, currency)} less than last month`;
    comparisonColor = theme.success;
  } else if (summary.spentDifferenceCents > 0) {
    comparisonText = `${formatMoney(summary.spentDifferenceCents, currency)} more than last month`;
    comparisonColor = theme.warning;
  }

  const totalLogged = spendingEntries.reduce((sum, entry) => sum + entry.totalCents, 0);
  const categoryTotals = categoryTotalsLast30Days(spendingEntries, today);
  const last30DaysTotal = categoryTotals.reduce((sum, item) => sum + item.totalCents, 0);

  return (
    <Page>
      <View style={styles.header}>
        <ThemedText type="label" themeColor="textSecondary">
          Your quest
        </ThemedText>
        <ThemedText type="heading">Spending history</ThemedText>
        <ThemedText themeColor="textSecondary">
          Every day you&apos;ve logged, most recent first. Tap Edit to fix any amount.
        </ThemedText>
      </View>

      <Card style={styles.summaryCard}>
        <ThemedText type="smallBold">{format(today, 'MMMM yyyy')}</ThemedText>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCell}>
            <ThemedText type="caption" themeColor="textSecondary">
              Spent
            </ThemedText>
            <ThemedText type="subtitle" style={{ color: theme.primary }}>
              {formatMoney(summary.spentThisMonthCents, currency)}
            </ThemedText>
          </View>
          <View style={styles.summaryCell}>
            <ThemedText type="caption" themeColor="textSecondary">
              Days logged
            </ThemedText>
            <ThemedText type="subtitle">{summary.daysLoggedThisMonth}</ThemedText>
          </View>
          <View style={styles.summaryCell}>
            <ThemedText type="caption" themeColor="textSecondary">
              {winsLabel}
            </ThemedText>
            <ThemedText type="subtitle" style={{ color: theme.success }}>
              {summary.winsThisMonth}
            </ThemedText>
          </View>
          <View style={styles.summaryCell}>
            <ThemedText type="caption" themeColor="textSecondary">
              Bills paid
            </ThemedText>
            <ThemedText type="subtitle">
              {payments === null
                ? '—'
                : formatMoney(summary.billsPaidThisMonthCents, currency)}
            </ThemedText>
          </View>
        </View>
        <ThemedText type="caption" style={{ color: comparisonColor }}>
          {comparisonText}
        </ThemedText>
      </Card>

      <View style={styles.statGrid}>
        <Card style={styles.statCard}>
          <ThemedText type="caption" themeColor="textSecondary">
            Total logged, all time
          </ThemedText>
          <ThemedText type="subtitle">{formatMoney(totalLogged, currency)}</ThemedText>
        </Card>
        <Card style={styles.statCard}>
          <ThemedText type="caption" themeColor="textSecondary">
            Best logging streak
          </ThemedText>
          <ThemedText type="subtitle" style={{ color: theme.warning }}>
            {loggingStreak.best}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {loggingStreak.best === 1 ? 'day in a row' : 'days in a row'}
          </ThemedText>
        </Card>
      </View>

      {categoryTotals.length > 0 ? (
        <Card style={styles.chart}>
          <View style={styles.chartHeader}>
            <ThemedText type="smallBold">Where your money went</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              Last 30 days · {formatMoney(last30DaysTotal, currency)}
            </ThemedText>
          </View>
          <View style={styles.chartRows}>
            {categoryTotals.map((item) => {
              const definition = SPENDING_CATEGORIES.find(
                (category) => category.id === item.category,
              );
              return (
                <View key={item.category} style={styles.chartRow}>
                  <View style={styles.chartRowHeader}>
                    <Ionicons
                      name={definition?.icon ?? 'ellipsis-horizontal'}
                      size={16}
                      color={theme.primary}
                    />
                    <ThemedText type="small" style={styles.grow} numberOfLines={1}>
                      {definition?.label ?? item.category}
                    </ThemedText>
                    <ThemedText type="smallBold">
                      {formatMoney(item.totalCents, currency)}
                    </ThemedText>
                    <ThemedText
                      type="caption"
                      themeColor="textSecondary"
                      style={styles.percent}>
                      {item.percent === 0 ? '<1%' : `${item.percent}%`}
                    </ThemedText>
                  </View>
                  <ProgressBar value={item.totalCents / last30DaysTotal} height={8} />
                </View>
              );
            })}
          </View>
        </Card>
      ) : null}

      {spendingEntries.length === 0 ? (
        <Card style={styles.empty}>
          <Ionicons name="receipt-outline" size={32} color={theme.textSecondary} />
          <ThemedText type="smallBold">No spending logged yet</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
            Log your first day and it will show up here with a full breakdown.
          </ThemedText>
          <Button title="Log spending" icon="add" onPress={() => router.push('/checkin')} />
        </Card>
      ) : (
        <View style={styles.list}>
          {spendingEntries.map((entry) => {
            const categoryCount = Object.values(entry.amounts).filter(
              (value) => (value ?? 0) > 0,
            ).length;
            return (
              <Card key={entry.id} style={styles.entryRow}>
                <View style={styles.grow}>
                  <ThemedText type="smallBold">{formatDayLabel(entry.dateKey)}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {categoryCount} categor{categoryCount === 1 ? 'y' : 'ies'}
                  </ThemedText>
                </View>
                <ThemedText type="smallBold">{formatMoney(entry.totalCents, currency)}</ThemedText>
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
            );
          })}
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  summaryCard: { gap: Spacing.three },
  // Two by two; flexGrow keeps the cells even and lets long labels wrap.
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  summaryCell: { flexBasis: '40%', flexGrow: 1, minWidth: 0, gap: Spacing.one },
  // Three across on a computer, two and then one on a phone.
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  statCard: { flexGrow: 1, flexBasis: 130, gap: Spacing.one },
  chart: { gap: Spacing.three },
  chartHeader: { gap: 2 },
  chartRows: { gap: Spacing.two },
  chartRow: { gap: Spacing.one },
  chartRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  percent: { minWidth: 32, textAlign: 'right' },
  list: { gap: Spacing.two },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grow: { flex: 1 },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  center: { textAlign: 'center' },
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
