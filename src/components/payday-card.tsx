import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatDueDate } from '@/lib/bills';
import { paydayHeadline, paydayProgress } from '@/lib/payday';
import { fetchPayday, type Payday } from '@/lib/payday-api';
import { loadSessionToken } from '@/storage/session';

export function PaydayCard() {
  // Demo accounts have no backend token, so there is no payday to load.
  const isBackendAccount = Boolean(loadSessionToken());

  // undefined while loading or after a failed load, null when none is saved.
  const [payday, setPayday] = useState<Payday | null | undefined>(undefined);

  // Reload every time Home is focused so Settings changes show up.
  useFocusEffect(
    useCallback(() => {
      if (!isBackendAccount) {
        setPayday(undefined);
        return;
      }
      let cancelled = false;
      void fetchPayday()
        .then((next) => {
          if (!cancelled) {
            setPayday(next);
          }
        })
        .catch(() => {
          // A failed load hides the card; the Settings page shows the error.
          if (!cancelled) {
            setPayday(undefined);
          }
        });
      return () => {
        cancelled = true;
      };
    }, [isBackendAccount]),
  );

  // Nothing to show while loading, after a failed load, or when none is saved.
  if (!isBackendAccount || !payday) {
    return null;
  }

  const dayNumber = Math.min(
    payday.periodDays,
    Math.max(1, payday.periodDays - payday.daysUntil),
  );

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <ThemedText type="smallBold">{paydayHeadline(payday.daysUntil)}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {formatDueDate(payday.nextPayday)}
        </ThemedText>
      </View>
      <ProgressBar value={paydayProgress(payday)} tone="primary" height={8} />
      <ThemedText type="caption" themeColor="textSecondary">
        Day {dayNumber} of {payday.periodDays}
      </ThemedText>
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
});
