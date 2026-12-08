import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { computeAffordability } from '@/lib/afford';
import { checkBudget } from '@/lib/budget-api';
import { formatMoney, parseMoneyToCents } from '@/lib/money';
import { loadSessionToken } from '@/storage/session';
import { useApp } from '@/store/app-context';
import type { PeriodType } from '@/types';

interface Answer {
  key: string;
  periodType: PeriodType;
  budgetCents: number;
  spentCents: number;
  billsDueCents: number;
  amountCents: number;
  leftAfterCents: number;
  overByCents: number;
  withinBudget: boolean;
}

interface CheckError {
  key: string;
  message: string;
}

function periodWord(periodType: PeriodType): string {
  return periodType === 'weekly' ? 'this week' : 'today';
}

function MathRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.mathRow}>
      <ThemedText type="caption" themeColor="textSecondary" style={styles.grow}>
        {label}
      </ThemedText>
      <ThemedText type="caption">{value}</ThemedText>
    </View>
  );
}

export function AffordCard() {
  const theme = useTheme();
  const { settings, periodSpentCents } = useApp();
  const [amount, setAmount] = useState('');
  const [checking, setChecking] = useState(false);
  const [lastAnswer, setLastAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<CheckError | null>(null);
  const requestId = useRef(0);

  const budgetCents = settings?.budgetCents ?? 0;
  const periodType: PeriodType = settings?.periodType ?? 'daily';
  const currency = settings?.currency ?? 'USD';
  // Demo accounts have no backend token, so their check is done on this device.
  const isBackendAccount = Boolean(loadSessionToken());

  // Changing the amount, budget or spending hides the old answer.
  const checkKey = `${amount}|${periodType}|${budgetCents}|${periodSpentCents}`;
  const answer = lastAnswer?.key === checkKey ? lastAnswer : null;
  const errorMessage = error?.key === checkKey ? error.message : null;

  // Bills can change on the Bills page, so leaving Home clears the answer too.
  useFocusEffect(useCallback(() => () => setLastAnswer(null), []));

  const handleCheck = async () => {
    if (checking) {
      return;
    }
    const amountCents = parseMoneyToCents(amount);
    if (amountCents === null || amountCents <= 0) {
      setLastAnswer(null);
      setError({ key: checkKey, message: 'Enter an amount greater than $0.' });
      return;
    }

    const id = ++requestId.current;
    const key = checkKey;
    setChecking(true);
    setError(null);
    setLastAnswer(null);
    try {
      if (isBackendAccount) {
        const result = await checkBudget(amountCents);
        if (requestId.current !== id) {
          return;
        }
        const math = computeAffordability(result);
        setLastAnswer({
          ...math,
          key,
          periodType: result.periodType,
          budgetCents: result.budgetCents,
          spentCents: result.spentCents,
          billsDueCents: result.billsDueCents,
          amountCents: result.amountCents,
        });
      } else {
        const math = computeAffordability({
          budgetCents,
          spentCents: periodSpentCents,
          amountCents,
        });
        if (requestId.current !== id) {
          return;
        }
        setLastAnswer({
          ...math,
          key,
          periodType,
          budgetCents,
          spentCents: periodSpentCents,
          billsDueCents: 0,
          amountCents,
        });
      }
    } catch (caught) {
      if (requestId.current !== id) {
        return;
      }
      setError({
        key,
        message:
          caught instanceof Error && caught.message ? caught.message : 'Something went wrong.',
      });
    } finally {
      if (requestId.current === id) {
        setChecking(false);
      }
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <View style={[styles.icon, { backgroundColor: theme.backgroundSelected }]}>
          <Ionicons name="wallet-outline" size={18} color={theme.primary} />
        </View>
        <View style={styles.grow}>
          <ThemedText type="smallBold">Can I afford this?</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            Check it against your budget for {periodWord(periodType)}. Nothing is saved.
          </ThemedText>
        </View>
      </View>

      <View style={styles.inputRow}>
        <View
          style={[
            styles.moneyBox,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            $
          </ThemedText>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            placeholderTextColor={theme.textSecondary}
            inputMode="decimal"
            accessibilityLabel="Purchase amount"
            onSubmitEditing={() => {
              void handleCheck();
            }}
            style={[styles.amountInput, { color: theme.text }]}
          />
        </View>
        <Button
          title="Check"
          icon="search"
          onPress={() => {
            void handleCheck();
          }}
          loading={checking}
          style={styles.checkButton}
        />
      </View>

      {errorMessage ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={14} color={theme.danger} />
          <ThemedText type="caption" style={[styles.grow, { color: theme.danger }]}>
            {errorMessage}
          </ThemedText>
        </View>
      ) : null}

      {answer ? (
        <View
          style={[
            styles.answer,
            {
              backgroundColor: answer.withinBudget ? theme.successSoft : theme.dangerSoft,
            },
          ]}>
          <View style={styles.answerTitle}>
            <Ionicons
              name={answer.withinBudget ? 'checkmark-circle' : 'alert-circle'}
              size={16}
              color={answer.withinBudget ? theme.success : theme.danger}
            />
            <ThemedText
              type="smallBold"
              style={[
                styles.grow,
                { color: answer.withinBudget ? theme.success : theme.danger },
              ]}>
              {answer.withinBudget ? 'Yes, this fits your budget.' : 'Not right now.'}
            </ThemedText>
          </View>
          <ThemedText
            type="small"
            style={{ color: answer.withinBudget ? theme.success : theme.danger }}>
            {answer.withinBudget
              ? `${formatMoney(answer.leftAfterCents, currency)} left after this purchase.`
              : `${formatMoney(answer.overByCents, currency)} over your budget.`}
          </ThemedText>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <MathRow
            label={`Budget ${periodWord(answer.periodType)}`}
            value={formatMoney(answer.budgetCents, currency)}
          />
          <MathRow label="Already spent" value={formatMoney(answer.spentCents, currency)} />
          {answer.billsDueCents > 0 ? (
            <MathRow label="Bills due" value={formatMoney(answer.billsDueCents, currency)} />
          ) : null}
          <MathRow
            label="This purchase"
            value={formatMoney(answer.amountCents, currency)}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: {
    flex: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  moneyBox: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.two,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    fontSize: 18,
    fontWeight: '700',
    paddingVertical: Spacing.one,
  },
  checkButton: {
    minWidth: 96,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  answer: {
    gap: Spacing.one,
    borderRadius: Radius.md,
    padding: Spacing.two,
  },
  answerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  divider: {
    height: 1,
    marginVertical: Spacing.one,
  },
  mathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
