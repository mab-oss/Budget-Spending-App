import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchBills, type Bill } from '@/lib/bills-api';
import { getGettingStartedSteps } from '@/lib/getting-started';
import { fetchSavings, type SavingsGoal } from '@/lib/savings-api';
import { loadSessionToken } from '@/storage/session';
import { keys, readJSON, writeJSON } from '@/storage/storage';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';

interface LoadedData {
  bills: Bill[];
  goals: SavingsGoal[];
}

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

export function GettingStartedCard() {
  const theme = useTheme();
  const router = useRouter();
  const { currentUser } = useAuth();
  const { spendingEntries, streak } = useApp();
  const userId = currentUser?.id ?? null;
  // Demo accounts have no backend token, so there are no bills or goals to load.
  const isBackendAccount = Boolean(loadSessionToken());

  const [data, setData] = useState<LoadedData | null>(null);
  const [hidden, setHidden] = useState(() =>
    userId ? readJSON<boolean>(keys.gettingStartedHidden(userId), false) : false,
  );

  // Reload every time Home is focused so new bills and goals count right away.
  useFocusEffect(
    useCallback(() => {
      if (!isBackendAccount) {
        setData(null);
        return;
      }
      let cancelled = false;
      void Promise.all([fetchBills(), fetchSavings()])
        .then(([bills, goals]) => {
          if (!cancelled) {
            setData({ bills: bills.bills, goals });
          }
        })
        .catch(() => {
          // A failed load hides the card; the Bills and Savings pages show the error.
          if (!cancelled) {
            setData(null);
          }
        });
      return () => {
        cancelled = true;
      };
    }, [isBackendAccount]),
  );

  // Nothing while loading or after a failed load, and nothing for demo accounts.
  if (!isBackendAccount || hidden || !data) {
    return null;
  }

  const steps = getGettingStartedSteps({
    spendingEntries: spendingEntries.length,
    bills: data.bills.length,
    savingsGoals: data.goals.length,
    bestWinStreak: streak.best,
  });
  const doneCount = steps.filter((step) => step.done).length;

  // The card has served its purpose once every step is done.
  if (doneCount === steps.length) {
    return null;
  }

  const hide = () => {
    if (userId) {
      writeJSON(keys.gettingStartedHidden(userId), true);
    }
    setHidden(true);
  };

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <ThemedText type="smallBold">Getting started</ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hide getting started"
          onPress={hide}
          hitSlop={8}
          style={({ pressed }) => [webCursor, { opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText type="caption" themeColor="textSecondary">
            Hide
          </ThemedText>
        </Pressable>
      </View>

      <View style={styles.progressBlock}>
        <ThemedText type="caption" themeColor="textSecondary">
          {doneCount} of {steps.length} done
        </ThemedText>
        <ProgressBar value={doneCount / steps.length} tone="success" height={8} />
      </View>

      {steps.map((step) => (
        <Pressable
          key={step.id}
          disabled={step.done}
          accessibilityRole={step.done ? undefined : 'button'}
          accessibilityLabel={step.label}
          accessibilityState={{ disabled: step.done }}
          onPress={() => router.push(step.page)}
          style={({ pressed }) => [
            styles.stepRow,
            step.done ? null : webCursor,
            { opacity: pressed ? 0.7 : 1 },
          ]}>
          <Ionicons
            name={step.done ? 'checkmark-circle' : 'ellipse-outline'}
            size={20}
            color={step.done ? theme.success : theme.textSecondary}
          />
          <ThemedText
            type="small"
            themeColor={step.done ? 'textSecondary' : 'text'}
            style={[styles.stepLabel, step.done ? styles.stepDone : null]}>
            {step.label}
          </ThemedText>
        </Pressable>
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
  progressBlock: {
    gap: Spacing.one,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.half,
  },
  stepLabel: {
    flex: 1,
    minWidth: 0,
  },
  stepDone: {
    textDecorationLine: 'line-through',
  },
});
