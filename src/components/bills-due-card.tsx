import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { BillStatusPill } from '@/components/bill-status-pill';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { billsDueSoon, daysUntilDue } from '@/lib/bills';
import { fetchBills, type Bill } from '@/lib/bills-api';
import { formatMoney } from '@/lib/money';
import { loadSessionToken } from '@/storage/session';
import { useApp } from '@/store/app-context';

const MAX_SHOWN = 3;

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

export function BillsDueCard() {
  const theme = useTheme();
  const router = useRouter();
  const { settings } = useApp();
  const currency = settings?.currency ?? 'USD';
  // Demo accounts have no backend token, so there are no bills to load.
  const isBackendAccount = Boolean(loadSessionToken());

  const [bills, setBills] = useState<Bill[] | null>(null);

  // Reload every time Home is focused so changes made on the Bills page show up.
  useFocusEffect(
    useCallback(() => {
      if (!isBackendAccount) {
        setBills(null);
        return;
      }
      let cancelled = false;
      void fetchBills()
        .then((next) => {
          if (!cancelled) {
            setBills(next.bills);
          }
        })
        .catch(() => {
          // A failed load hides the card; the Bills page shows the error.
          if (!cancelled) {
            setBills(null);
          }
        });
      return () => {
        cancelled = true;
      };
    }, [isBackendAccount]),
  );

  if (!isBackendAccount || !bills) {
    return null;
  }

  const dueSoon = billsDueSoon(bills);
  if (dueSoon.length === 0) {
    return null;
  }

  const shown = dueSoon.slice(0, MAX_SHOWN);
  const extra = dueSoon.length - shown.length;

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <ThemedText type="smallBold">Bills due soon</ThemedText>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="View bills"
          onPress={() => router.push('/bills')}
          style={({ pressed }) => [webCursor, { opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText type="smallBold" style={{ color: theme.primary }}>
            View bills
          </ThemedText>
        </Pressable>
      </View>

      {shown.map((bill) => (
        <View key={bill.id} style={styles.billRow}>
          <View style={styles.billInfo}>
            <ThemedText type="smallBold" numberOfLines={1}>
              {bill.title}
            </ThemedText>
            <BillStatusPill days={daysUntilDue(bill.nextDue)} />
          </View>
          <ThemedText type="smallBold">
            {formatMoney(bill.amountCents, currency)}
          </ThemedText>
        </View>
      ))}

      {extra > 0 ? (
        <ThemedText type="caption" themeColor="textSecondary">
          +{extra} more
        </ThemedText>
      ) : null}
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
  billRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  billInfo: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.one,
  },
});
