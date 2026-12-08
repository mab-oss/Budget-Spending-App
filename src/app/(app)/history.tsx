import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LoadError } from '@/components/load-error';
import { Loading } from '@/components/loading';
import { Page } from '@/components/page';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney } from '@/lib/money';
import { formatDayLabel } from '@/lib/spending';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

export default function HistoryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { ready: authReady, currentUser } = useAuth();
  const { ready: appReady, settings, spendingEntries, loggingStreak, loadError, retryLoad } =
    useApp();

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
  const daysLogged = spendingEntries.length;
  const totalLogged = spendingEntries.reduce((sum, entry) => sum + entry.totalCents, 0);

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

      <View style={styles.statGrid}>
        <Card style={styles.statCard}>
          <ThemedText type="caption" themeColor="textSecondary">
            Days logged
          </ThemedText>
          <ThemedText type="subtitle" style={{ color: theme.primary }}>
            {daysLogged}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            entries saved
          </ThemedText>
        </Card>
        <Card style={styles.statCard}>
          <ThemedText type="caption" themeColor="textSecondary">
            Total logged
          </ThemedText>
          <ThemedText type="subtitle">{formatMoney(totalLogged, currency)}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            across all days
          </ThemedText>
        </Card>
        <Card style={styles.statCard}>
          <ThemedText type="caption" themeColor="textSecondary">
            Best streak
          </ThemedText>
          <ThemedText type="subtitle" style={{ color: theme.warning }}>
            {loggingStreak.best}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            days in a row
          </ThemedText>
        </Card>
      </View>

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
  statGrid: { flexDirection: 'row', gap: Spacing.three },
  statCard: { flex: 1, gap: Spacing.one },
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
