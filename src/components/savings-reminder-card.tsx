import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { goalsWithPlans, planMessage } from '@/lib/savings';
import { fetchSavings, type SavingsGoal } from '@/lib/savings-api';
import { loadSessionToken } from '@/storage/session';
import { useApp } from '@/store/app-context';

const MAX_SHOWN = 2;

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

export function SavingsReminderCard() {
  const theme = useTheme();
  const router = useRouter();
  const { settings } = useApp();
  const currency = settings?.currency ?? 'USD';
  // Demo accounts have no backend token, so there are no goals to load.
  const isBackendAccount = Boolean(loadSessionToken());

  const [goals, setGoals] = useState<SavingsGoal[] | null>(null);

  // Reload every time Home is focused so changes made on the Savings page show up.
  useFocusEffect(
    useCallback(() => {
      if (!isBackendAccount) {
        setGoals(null);
        return;
      }
      let cancelled = false;
      void fetchSavings()
        .then((next) => {
          if (!cancelled) {
            setGoals(next);
          }
        })
        .catch(() => {
          // A failed load hides the card; the Savings page shows the error.
          if (!cancelled) {
            setGoals(null);
          }
        });
      return () => {
        cancelled = true;
      };
    }, [isBackendAccount]),
  );

  if (!isBackendAccount || !goals) {
    return null;
  }

  const planned = goalsWithPlans(goals).slice(0, MAX_SHOWN);
  if (planned.length === 0) {
    return null;
  }

  return (
    // A green edge and icon make the reminder easy to spot without making it bigger.
    <Card style={[styles.card, { borderLeftWidth: 4, borderLeftColor: theme.success }]}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View style={[styles.icon, { backgroundColor: theme.successSoft }]}>
            <Ionicons name="leaf" size={14} color={theme.success} />
          </View>
          <ThemedText type="smallBold">Savings reminder</ThemedText>
        </View>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="View savings"
          onPress={() => router.push('/savings')}
          style={({ pressed }) => [
            styles.link,
            { backgroundColor: theme.primary },
            webCursor,
            { opacity: pressed ? 0.7 : 1 },
          ]}>
          <ThemedText type="caption" style={{ color: theme.primaryText, fontWeight: '700' }}>
            View savings
          </ThemedText>
        </Pressable>
      </View>

      {planned.map(({ goal, plan, targetDate }) => (
        <ThemedText
          key={goal.id}
          type="caption"
          themeColor={plan.kind === 'late' ? 'warning' : 'textSecondary'}>
          {goal.title}: {planMessage(plan, targetDate, currency)}
        </ThemedText>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexShrink: 1,
  },
  icon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.sm,
  },
});
