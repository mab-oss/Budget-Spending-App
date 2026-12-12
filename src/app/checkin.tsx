import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CategoryIcon } from '@/components/category-icon';
import { LoadError } from '@/components/load-error';
import { Loading } from '@/components/loading';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { SPENDING_CATEGORIES } from '@/constants/categories';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { centsToInput, formatMoney, parseMoneyToCents } from '@/lib/money';
import { getPeriodForDate, fromDateKey, toDateKey } from '@/lib/periods';
import {
  entriesInPeriod,
  formatDayLabel,
  parseDateKeyOrDefault,
  sumEntries,
} from '@/lib/spending';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';
import type { CategoryAmounts, Settings, SpendingCategory } from '@/types';

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

type Inputs = Record<SpendingCategory, string>;

function emptyInputs(): Inputs {
  const inputs = {} as Inputs;
  for (const category of SPENDING_CATEGORIES) {
    inputs[category.id] = '';
  }
  return inputs;
}

export default function CheckinScreen() {
  const { ready: authReady, currentUser } = useAuth();
  const { ready: appReady, settings, loadError, retryLoad } = useApp();
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const dateKey = parseDateKeyOrDefault(params.date, new Date());

  if (!authReady || !appReady) {
    return loadError ? (
      <LoadError message={loadError} onRetry={retryLoad} />
    ) : (
      <Loading />
    );
  }

  if (!currentUser) {
    return <Redirect href="/login" />;
  }

  if (!settings) {
    return <Redirect href="/onboarding" />;
  }

  return <SpendingForm key={dateKey} dateKey={dateKey} settings={settings} />;
}

function SpendingForm({ dateKey, settings }: { dateKey: string; settings: Settings }) {
  const theme = useTheme();
  const router = useRouter();
  const { spendingEntries, saveSpendingEntry } = useApp();

  const existing = spendingEntries.find((entry) => entry.dateKey === dateKey) ?? null;
  const [inputs, setInputs] = useState<Inputs>(() => {
    if (!existing) {
      return emptyInputs();
    }
    const initial = emptyInputs();
    for (const category of SPENDING_CATEGORIES) {
      const cents = existing.amounts[category.id] ?? 0;
      if (cents > 0) {
        initial[category.id] = centsToInput(cents);
      }
    }
    return initial;
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const now = new Date();
  const isToday = dateKey === toDateKey(now);
  const amounts: CategoryAmounts = {};
  let totalCents = 0;
  for (const category of SPENDING_CATEGORIES) {
    const cents = parseMoneyToCents(inputs[category.id]);
    if (cents && cents > 0) {
      amounts[category.id] = cents;
      totalCents += cents;
    }
  }

  const period = getPeriodForDate(
    fromDateKey(dateKey),
    settings.periodType,
    settings.weekStartDay,
  );
  const otherDaysTotal = sumEntries(
    entriesInPeriod(spendingEntries, period.startKey, period.endKey).filter(
      (entry) => entry.dateKey !== dateKey,
    ),
  );
  const draftPeriodTotal = otherDaysTotal + totalCents;
  const budget = settings.budgetCents;
  const progress = budget > 0 ? draftPeriodTotal / budget : 0;
  const over = draftPeriodTotal > budget;
  const remaining = budget - draftPeriodTotal;

  const setCategoryInput = (category: SpendingCategory, text: string) => {
    setInputs((prev) => ({ ...prev, [category]: text }));
    setError(null);
  };

  const handleSave = async () => {
    if (saving) {
      return;
    }
    if (totalCents <= 0) {
      setError('Enter at least one amount to save.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveSpendingEntry(dateKey, amounts);
      router.replace('/home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    router.replace('/home');
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>
          <View style={styles.headerRow}>
            <View style={styles.grow}>
              <ThemedText type="label" themeColor="textSecondary">
                {isToday ? 'Daily spending' : 'Past entry'}
              </ThemedText>
              <ThemedText type="heading">
                {isToday ? 'Log spending' : 'Edit entry'}
              </ThemedText>
              <ThemedText themeColor="textSecondary">
                {formatDayLabel(dateKey, now)}
              </ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={handleCancel}
              style={({ pressed }) => [styles.close, webCursor, { opacity: pressed ? 0.7 : 1 }]}>
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </Pressable>
          </View>

          <Card style={styles.cardStack}>
            <ThemedText type="smallBold">Enter amounts by category</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              Fill in what applies and save everything together. You can add more later today
              or fix any day from your history.
            </ThemedText>

            <View style={styles.categories}>
              {SPENDING_CATEGORIES.map((category, index) => (
                <View
                  key={category.id}
                  style={[
                    styles.categoryRow,
                    index < SPENDING_CATEGORIES.length - 1 && [
                      styles.categoryDivider,
                      { borderBottomColor: theme.border },
                    ],
                  ]}>
                  <View style={styles.categoryLabel}>
                    <CategoryIcon
                      icon={category.icon}
                      color={category.color}
                      size={24}
                      iconSize={13}
                    />
                    <ThemedText type="small" style={styles.grow}>
                      {category.label}
                    </ThemedText>
                  </View>
                  <View
                    style={[
                      styles.moneyInput,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.border,
                      },
                    ]}>
                    <ThemedText type="small" themeColor="textSecondary">
                      $
                    </ThemedText>
                    <TextInput
                      value={inputs[category.id]}
                      onChangeText={(text) => setCategoryInput(category.id, text)}
                      placeholder="0.00"
                      placeholderTextColor={theme.textSecondary}
                      inputMode="decimal"
                      style={[styles.amountInput, { color: theme.text }]}
                      accessibilityLabel={`${category.label} amount`}
                    />
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.totalRow}>
              <ThemedText type="smallBold">Total</ThemedText>
              <ThemedText type="subtitle">{formatMoney(totalCents, settings.currency)}</ThemedText>
            </View>
          </Card>

          <Card style={styles.cardStack}>
            <View style={styles.rowBetween}>
              <ThemedText type="caption" themeColor="textSecondary">
                {formatDayLabel(dateKey, now)} vs {settings.periodType} budget
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {formatMoney(draftPeriodTotal, settings.currency)} of{' '}
                {formatMoney(budget, settings.currency)}
              </ThemedText>
            </View>
            <ProgressBar value={progress} tone={over ? 'danger' : 'success'} height={8} />
            <View style={styles.rowBetween}>
              <ThemedText type="caption" themeColor="textSecondary">
                {over ? 'Over budget' : 'Remaining'}
              </ThemedText>
              <ThemedText
                type="smallBold"
                style={{ color: over ? theme.danger : theme.success }}>
                {formatMoney(Math.abs(remaining), settings.currency)}
              </ThemedText>
            </View>
          </Card>

          {error ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {error}
            </ThemedText>
          ) : null}

          <Button
            title={existing ? 'Save changes' : 'Save spending'}
            icon="checkmark"
            onPress={handleSave}
            loading={saving}
          />
          <Button title="Cancel" variant="ghost" onPress={handleCancel} disabled={saving} />

          <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
            Editing an old day won&apos;t change your logging streak.
          </ThemedText>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.five,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 560,
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  grow: { flex: 1 },
  close: {
    padding: Spacing.one,
  },
  cardStack: {
    gap: Spacing.two,
  },
  categories: {
    gap: Spacing.two,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingBottom: Spacing.two,
  },
  categoryDivider: {
    borderBottomWidth: 1,
  },
  categoryLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flex: 1,
  },
  moneyInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.two,
    width: 124,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: Spacing.one,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    borderTopWidth: 1,
    borderTopColor: 'transparent',
    paddingTop: Spacing.one,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});
