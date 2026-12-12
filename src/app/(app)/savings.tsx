import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { LoadError } from '@/components/load-error';
import { Loading } from '@/components/loading';
import { Page } from '@/components/page';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDueDate } from '@/lib/bills';
import { formatMoney, parseMoneyToCents } from '@/lib/money';
import {
  goalAmountError,
  goalPercent,
  goalPlan,
  goalProgress,
  parseTargetDateInput,
  totalSavedCents,
  type GoalPlan,
} from '@/lib/savings';
import {
  addToSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  fetchSavings,
  type SavingsGoal,
  type SavingsInput,
} from '@/lib/savings-api';
import { loadSessionToken } from '@/storage/session';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

// The backend's limit for any money amount.
const MAX_CENTS = 100_000_000;

interface FormErrors {
  title?: string;
  target?: string;
  targetDate?: string;
  form?: string;
}

interface AmountForm {
  id: string;
  takingOut: boolean;
}

function messageFor(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Something went wrong.';
}

function planMessage(plan: GoalPlan, targetDate: string, currency: string): string {
  const amount = formatMoney(plan.amountCents, currency);
  if (plan.kind === 'weekly') {
    return `Save ${amount} a week to reach this by ${formatDueDate(targetDate)}.`;
  }
  if (plan.kind === 'by-date') {
    return `Save ${amount} by ${formatDueDate(targetDate)} to reach this.`;
  }
  return `Target date passed. ${amount} to go.`;
}

export default function SavingsScreen() {
  const { currentUser } = useAuth();
  // Demo accounts have no backend token, so there is nowhere to save goals.
  const isBackendAccount = Boolean(currentUser && loadSessionToken());

  if (!isBackendAccount) {
    return <DemoSavingsNotice />;
  }
  return <SavingsManager />;
}

function DemoSavingsNotice() {
  const theme = useTheme();

  return (
    <Page>
      <ThemedText type="heading">Savings</ThemedText>
      <Card style={styles.noticeCard}>
        <View style={[styles.noticeIcon, { backgroundColor: theme.backgroundSelected }]}>
          <Ionicons name="wallet-outline" size={24} color={theme.primary} />
        </View>
        <ThemedText type="smallBold">Sign up for an account to track savings goals.</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
          Demo accounts live on this device. Savings goals are saved to your BudgetQuest account,
          so they need a real sign-in.
        </ThemedText>
      </Card>
    </Page>
  );
}

function SavingsManager() {
  const theme = useTheme();
  const { settings } = useApp();
  const currency = settings?.currency ?? 'USD';

  const [goals, setGoals] = useState<SavingsGoal[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const [amountForm, setAmountForm] = useState<AmountForm | null>(null);
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [amountSaving, setAmountSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchSavings()
      .then((next) => {
        if (!cancelled) {
          setGoals(next);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(messageFor(error));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const reload = () => {
    setLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  };

  const openAdd = () => {
    setTitle('');
    setTargetAmount('');
    setTargetDate('');
    setFormErrors({});
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) {
      return;
    }
    setFormOpen(false);
    setFormErrors({});
  };

  const handleCreate = async () => {
    if (saving) {
      return;
    }
    const errors: FormErrors = {};
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      errors.title = 'Enter a name for the goal.';
    } else if (cleanTitle.length > 100) {
      errors.title = 'Use 100 characters or fewer.';
    }
    const targetCents = parseMoneyToCents(targetAmount);
    if (!targetCents || targetCents <= 0) {
      errors.target = 'Enter an amount greater than $0.';
    } else if (targetCents > MAX_CENTS) {
      errors.target = 'Enter $1,000,000 or less.';
    }
    const date = parseTargetDateInput(targetDate);
    if (date.error) {
      errors.targetDate = date.error;
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0 || !targetCents) {
      return;
    }

    const input: SavingsInput = { title: cleanTitle, targetCents };
    if (date.dateKey) {
      input.targetDate = date.dateKey;
    }
    setSaving(true);
    try {
      await createSavingsGoal(input);
      setFormOpen(false);
      reload();
    } catch (error) {
      setFormErrors({ form: messageFor(error) });
    } finally {
      setSaving(false);
    }
  };

  const openAmountForm = (goal: SavingsGoal, takingOut: boolean) => {
    if (amountSaving) {
      return;
    }
    setAmountForm({ id: goal.id, takingOut });
    setAmount('');
    setAmountError(null);
  };

  const closeAmountForm = () => {
    if (amountSaving) {
      return;
    }
    setAmountForm(null);
    setAmount('');
    setAmountError(null);
  };

  const handleAmount = async () => {
    if (!amountForm || amountSaving) {
      return;
    }
    const goal = goals?.find((item) => item.id === amountForm.id);
    if (!goal) {
      closeAmountForm();
      return;
    }
    const amountCents = parseMoneyToCents(amount) ?? 0;
    const problem = goalAmountError(amountCents, goal.savedCents, amountForm.takingOut);
    if (problem) {
      setAmountError(problem);
      return;
    }

    setAmountSaving(true);
    try {
      await addToSavingsGoal(goal.id, amountForm.takingOut ? -amountCents : amountCents);
      setAmountForm(null);
      setAmount('');
      setAmountError(null);
      reload();
    } catch (error) {
      setAmountError(messageFor(error));
    } finally {
      setAmountSaving(false);
    }
  };

  const handleDelete = async () => {
    const goal = deleteTarget;
    if (!goal || busy) {
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await deleteSavingsGoal(goal.id);
      setDeleteTarget(null);
      if (amountForm?.id === goal.id) {
        setAmountForm(null);
      }
      reload();
    } catch (error) {
      setActionError(messageFor(error));
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !goals) {
    return <Loading label="Loading your savings..." />;
  }

  if (!goals) {
    return <LoadError message={loadError ?? 'Something went wrong.'} onRetry={reload} />;
  }

  return (
    <Page>
      <View style={styles.header}>
        <ThemedText type="label" themeColor="textSecondary">
          Your money
        </ThemedText>
        <ThemedText type="heading">Savings</ThemedText>
        <ThemedText themeColor="textSecondary">
          Savings goals only track what you put aside. This moves no real money and does not
          change your spending budget.
        </ThemedText>
      </View>

      <Card style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.grow}>
            <ThemedText type="caption" themeColor="textSecondary">
              Total saved
            </ThemedText>
            <ThemedText type="hero">{formatMoney(totalSavedCents(goals), currency)}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              across all goals
            </ThemedText>
          </View>
        </View>
      </Card>

      {loadError ? (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: theme.dangerSoft, borderColor: theme.danger },
          ]}>
          <Ionicons name="cloud-offline-outline" size={16} color={theme.danger} />
          <ThemedText type="small" style={[styles.grow, { color: theme.danger }]}>
            {loadError}
          </ThemedText>
          <Button title="Try again" variant="ghost" onPress={reload} />
        </View>
      ) : null}

      {actionError ? (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: theme.dangerSoft, borderColor: theme.danger },
          ]}>
          <Ionicons name="alert-circle" size={16} color={theme.danger} />
          <ThemedText type="small" style={[styles.grow, { color: theme.danger }]}>
            {actionError}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss error"
            onPress={() => setActionError(null)}
            hitSlop={8}
            style={({ pressed }) => [webCursor, { opacity: pressed ? 0.6 : 1 }]}>
            <Ionicons name="close" size={16} color={theme.danger} />
          </Pressable>
        </View>
      ) : null}

      {formOpen ? (
        <Card style={styles.formCard}>
          <View style={styles.headerRow}>
            <ThemedText type="smallBold">Add a savings goal</ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close form"
              disabled={saving}
              onPress={closeForm}
              hitSlop={8}
              style={({ pressed }) => [webCursor, { opacity: pressed ? 0.6 : 1 }]}>
              <Ionicons name="close" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          <Field label="Name" error={formErrors.title}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Vacation"
              placeholderTextColor={theme.textSecondary}
              maxLength={100}
              accessibilityLabel="Goal name"
              style={[
                styles.input,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
            />
          </Field>

          <Field label="Target amount" error={formErrors.target}>
            <View
              style={[
                styles.moneyRow,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                $
              </ThemedText>
              <TextInput
                value={targetAmount}
                onChangeText={setTargetAmount}
                inputMode="decimal"
                placeholder="0.00"
                placeholderTextColor={theme.textSecondary}
                accessibilityLabel="Target amount"
                style={[styles.moneyInput, { color: theme.text }]}
              />
            </View>
          </Field>

          <Field label="Target date (optional)" error={formErrors.targetDate}>
            <TextInput
              value={targetDate}
              onChangeText={setTargetDate}
              placeholder="MM/DD/YYYY"
              placeholderTextColor={theme.textSecondary}
              maxLength={10}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel="Target date"
              style={[
                styles.input,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
            />
            <ThemedText type="caption" themeColor="textSecondary">
              MM/DD/YYYY, today or later.
            </ThemedText>
          </Field>

          {formErrors.form ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {formErrors.form}
            </ThemedText>
          ) : null}

          <View style={styles.rowGap}>
            <Button
              title="Add goal"
              icon="save-outline"
              onPress={handleCreate}
              loading={saving}
              style={styles.flex}
            />
            <Button
              title="Cancel"
              variant="ghost"
              onPress={closeForm}
              disabled={saving}
              style={styles.flex}
            />
          </View>
        </Card>
      ) : (
        <Button title="Add a savings goal" icon="add" onPress={openAdd} />
      )}

      {goals.length === 0 ? (
        <Card style={styles.empty}>
          <Ionicons name="wallet-outline" size={32} color={theme.textSecondary} />
          <ThemedText type="smallBold">No savings goals yet</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
            Add a goal to start tracking what you save.
          </ThemedText>
        </Card>
      ) : (
        <View style={styles.list}>
          {goals.map((goal) => {
            const percent = goalPercent(goal.savedCents, goal.targetCents);
            const reached = percent >= 100;
            const plan = goalPlan(goal.savedCents, goal.targetCents, goal.targetDate);
            const activeAmountForm = amountForm?.id === goal.id ? amountForm : null;
            const takingOut = activeAmountForm?.takingOut === true;

            return (
              <Card key={goal.id} style={styles.goalCard}>
                <View style={styles.goalHeader}>
                  <View
                    style={[
                      styles.goalIcon,
                      {
                        backgroundColor: reached
                          ? theme.successSoft
                          : theme.backgroundSelected,
                      },
                    ]}>
                    <Ionicons
                      name={reached ? 'trophy-outline' : 'wallet-outline'}
                      size={18}
                      color={reached ? theme.success : theme.primary}
                    />
                  </View>
                  <View style={styles.grow}>
                    <ThemedText type="smallBold">{goal.title}</ThemedText>
                    {goal.targetDate ? (
                      <ThemedText type="caption" themeColor="textSecondary">
                        Target {formatDueDate(goal.targetDate)}
                      </ThemedText>
                    ) : null}
                  </View>
                </View>

                <View style={styles.amountsRow}>
                  <ThemedText type="smallBold">
                    {formatMoney(goal.savedCents, currency)}
                  </ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    of {formatMoney(goal.targetCents, currency)}
                  </ThemedText>
                </View>

                <ProgressBar
                  value={goalProgress(goal.savedCents, goal.targetCents)}
                  tone={reached ? 'success' : 'primary'}
                />

                <View style={styles.statusRow}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {percent}%
                  </ThemedText>
                  {reached ? (
                    <View style={[styles.reachedPill, { backgroundColor: theme.successSoft }]}>
                      <Ionicons name="checkmark-circle" size={12} color={theme.success} />
                      <ThemedText type="label" style={{ color: theme.success }}>
                        Goal reached!
                      </ThemedText>
                    </View>
                  ) : null}
                </View>

                {plan && goal.targetDate ? (
                  <ThemedText
                    type="caption"
                    themeColor={plan.kind === 'late' ? 'warning' : 'textSecondary'}>
                    {planMessage(plan, goal.targetDate, currency)}
                  </ThemedText>
                ) : null}

                {activeAmountForm ? (
                  <View style={[styles.amountForm, { borderTopColor: theme.border }]}>
                    <View style={styles.headerRow}>
                      <ThemedText type="smallBold">
                        {takingOut ? 'Take out' : 'Add money'}
                      </ThemedText>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Close amount form"
                        disabled={amountSaving}
                        onPress={closeAmountForm}
                        hitSlop={8}
                        style={({ pressed }) => [
                          webCursor,
                          { opacity: pressed ? 0.6 : 1 },
                        ]}>
                        <Ionicons name="close" size={18} color={theme.textSecondary} />
                      </Pressable>
                    </View>

                    <View
                      style={[
                        styles.moneyRow,
                        {
                          backgroundColor: theme.backgroundElement,
                          borderColor: theme.border,
                        },
                      ]}>
                      <ThemedText type="smallBold" themeColor="textSecondary">
                        $
                      </ThemedText>
                      <TextInput
                        value={amount}
                        onChangeText={setAmount}
                        inputMode="decimal"
                        placeholder="0.00"
                        placeholderTextColor={theme.textSecondary}
                        accessibilityLabel={
                          takingOut ? 'Amount to take out' : 'Amount to add'
                        }
                        style={[styles.moneyInput, { color: theme.text }]}
                      />
                    </View>

                    {amountError ? (
                      <ThemedText type="caption" style={{ color: theme.danger }}>
                        {amountError}
                      </ThemedText>
                    ) : null}

                    <View style={styles.rowGap}>
                      <Button
                        title={takingOut ? 'Take out' : 'Add money'}
                        onPress={handleAmount}
                        loading={amountSaving}
                        style={styles.flex}
                      />
                      <Button
                        title="Cancel"
                        variant="ghost"
                        onPress={closeAmountForm}
                        disabled={amountSaving}
                        style={styles.flex}
                      />
                    </View>
                  </View>
                ) : (
                  <View style={styles.rowGap}>
                    <Button
                      title="Add money"
                      variant="secondary"
                      icon="add-circle-outline"
                      onPress={() => openAmountForm(goal, false)}
                      style={styles.flex}
                    />
                    <Button
                      title="Take out"
                      variant="ghost"
                      icon="remove-circle-outline"
                      onPress={() => openAmountForm(goal, true)}
                      disabled={goal.savedCents <= 0}
                      style={styles.flex}
                    />
                  </View>
                )}

                <Button
                  title="Delete goal"
                  variant="danger"
                  icon="trash-outline"
                  onPress={() => setDeleteTarget(goal)}
                />
              </Card>
            );
          })}
        </View>
      )}

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Delete this savings goal?"
        message="This removes the goal and its saved amount from BudgetQuest. It moves no real money."
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={() => {
          void handleDelete();
        }}
        onCancel={() => {
          if (!busy) {
            setDeleteTarget(null);
          }
        }}
      />
    </Page>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <ThemedText type="label" themeColor="textSecondary">
        {label}
      </ThemedText>
      {children}
      {error ? (
        <ThemedText type="caption" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 2,
  },
  noticeCard: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  noticeIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
  summaryCard: {
    gap: Spacing.two,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  goalCard: {
    gap: Spacing.two,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  goalIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  reachedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  amountForm: {
    borderTopWidth: 1,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  rowGap: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  list: {
    gap: Spacing.two,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  formCard: {
    gap: Spacing.two,
  },
  field: {
    gap: Spacing.one,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  moneyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
  },
  moneyInput: {
    flex: 1,
    minHeight: 46,
    fontSize: 20,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
});
