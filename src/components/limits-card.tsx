import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { SPENDING_CATEGORIES } from '@/constants/categories';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { limitMessage } from '@/lib/limits';
import { fetchLimits, type CategoryLimit } from '@/lib/limits-api';
import { formatMoney } from '@/lib/money';
import { loadSessionToken } from '@/storage/session';
import { useApp } from '@/store/app-context';

export function LimitsCard() {
  const theme = useTheme();
  const { settings } = useApp();
  const currency = settings?.currency ?? 'USD';
  // Demo accounts have no backend token, so there are no limits to load.
  const isBackendAccount = Boolean(loadSessionToken());

  // null while loading or after a failed load, [] when none are saved.
  const [limits, setLimits] = useState<CategoryLimit[] | null>(null);

  // Reload every time Home is focused so Settings changes show up.
  useFocusEffect(
    useCallback(() => {
      if (!isBackendAccount) {
        setLimits(null);
        return;
      }
      let cancelled = false;
      void fetchLimits()
        .then((next) => {
          if (!cancelled) {
            setLimits(next);
          }
        })
        .catch(() => {
          // A failed load hides the card; the Settings page shows the error.
          if (!cancelled) {
            setLimits(null);
          }
        });
      return () => {
        cancelled = true;
      };
    }, [isBackendAccount]),
  );

  if (!isBackendAccount || !limits || limits.length === 0) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Category limits</ThemedText>
      {limits.map((limit) => {
        const category = SPENDING_CATEGORIES.find((item) => item.id === limit.category);
        return (
          <View key={limit.category} style={styles.limitRow}>
            <View style={styles.limitHeader}>
              <View style={styles.categoryLabel}>
                <Ionicons
                  name={category?.icon ?? 'ellipsis-horizontal'}
                  size={16}
                  color={theme.textSecondary}
                />
                <ThemedText type="smallBold">{category?.label ?? limit.category}</ThemedText>
              </View>
              <ThemedText type="caption" themeColor="textSecondary">
                {formatMoney(limit.spentCents, currency)} of{' '}
                {formatMoney(limit.limitCents, currency)}
              </ThemedText>
            </View>
            <ProgressBar
              value={Math.min(1, limit.percent / 100)}
              tone={
                limit.status === 'over'
                  ? 'danger'
                  : limit.status === 'close'
                    ? 'warning'
                    : 'primary'
              }
              height={8}
            />
            <ThemedText type="caption" themeColor="textSecondary">
              {limitMessage(limit)}
            </ThemedText>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  limitRow: {
    gap: Spacing.one,
  },
  limitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  categoryLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    flexShrink: 1,
  },
});
