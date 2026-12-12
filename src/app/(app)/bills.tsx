import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { BillStatusPill } from '@/components/bill-status-pill';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { LoadError } from '@/components/load-error';
import { Loading } from '@/components/loading';
import { Page } from '@/components/page';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { SPENDING_CATEGORIES } from '@/constants/categories';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  daysUntilDue,
  formatDueDate,
  formatDueDateInput,
  formatPaidDate,
  isBillPaid,
  parseDueDateInput,
  paymentsThisMonthTotal,
  sortBillsByDue,
  FREQUENCY_LABELS,
} from '@/lib/bills';
import {
  createBill,
  deleteBill,
  fetchBills,
  fetchPayments,
  payBill,
  updateBill,
  type Bill,
  type BillFrequency,
  type BillInput,
  type BillPayment,
  type BillsResponse,
} from '@/lib/bills-api';
import { centsToInput, formatMoney, parseMoneyToCents } from '@/lib/money';
import { toDateKey } from '@/lib/periods';
import { loadSessionToken } from '@/storage/session';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';
import type { SpendingCategory } from '@/types';

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

const FREQUENCY_OPTIONS: { label: string; value: BillFrequency }[] = [
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Yearly', value: 'yearly' },
];

interface FormErrors {
  title?: string;
  amount?: string;
  nextDue?: string;
  form?: string;
}

function messageFor(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Something went wrong.';
}

export default function BillsScreen() {
  const { currentUser } = useAuth();
  // Demo accounts have no backend token, so there is nowhere to save bills.
  const isBackendAccount = Boolean(currentUser && loadSessionToken());

  if (!isBackendAccount) {
    return <DemoBillsNotice />;
  }
  return <BillsManager />;
}

function DemoBillsNotice() {
  const theme = useTheme();

  return (
    <Page>
      <ThemedText type="heading">Bills</ThemedText>
      <Card style={styles.noticeCard}>
        <View style={[styles.noticeIcon, { backgroundColor: theme.backgroundSelected }]}>
          <Ionicons name="receipt-outline" size={24} color={theme.primary} />
        </View>
        <ThemedText type="smallBold">Sign up for an account to track bills.</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
          Demo accounts live on this device. Bills are saved to your BudgetQuest account, so they
          need a real sign-in.
        </ThemedText>
      </Card>
    </Page>
  );
}

function BillsManager() {
  const theme = useTheme();
  const { settings } = useApp();
  const currency = settings?.currency ?? 'USD';

  const [data, setData] = useState<BillsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<SpendingCategory>('subscriptions');
  const [frequency, setFrequency] = useState<BillFrequency>('monthly');
  const [nextDue, setNextDue] = useState('');
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const [payTarget, setPayTarget] = useState<Bill | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Bill | null>(null);
  const [paidNotice, setPaidNotice] = useState<{ id: number; message: string } | null>(null);
  const [payments, setPayments] = useState<BillPayment[] | null>(null);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [showAllPayments, setShowAllPayments] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchBills()
      .then((next) => {
        if (!cancelled) {
          setData(next);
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

  useEffect(() => {
    let cancelled = false;
    void fetchPayments()
      .then((next) => {
        if (!cancelled) {
          setPayments(next);
          setPaymentsError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setPaymentsError(messageFor(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!paidNotice) {
      return;
    }
    const timer = setTimeout(() => setPaidNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [paidNotice]);

  const reload = () => {
    setLoading(true);
    setLoadError(null);
    setPaymentsError(null);
    setReloadKey((key) => key + 1);
  };

  const openAdd = () => {
    setEditingId(null);
    setTitle('');
    setAmount('');
    setCategory('subscriptions');
    setFrequency('monthly');
    setNextDue(formatDueDateInput(toDateKey(new Date())));
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (bill: Bill) => {
    setEditingId(bill.id);
    setTitle(bill.title);
    setAmount(centsToInput(bill.amountCents));
    setCategory(bill.category);
    setFrequency(bill.frequency);
    setNextDue(formatDueDateInput(bill.nextDue));
    setFormErrors({});
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) {
      return;
    }
    setFormOpen(false);
    setEditingId(null);
    setFormErrors({});
  };

  const handleSave = async () => {
    if (saving) {
      return;
    }
    const errors: FormErrors = {};
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      errors.title = 'Enter a name for the bill.';
    } else if (cleanTitle.length > 100) {
      errors.title = 'Use 100 characters or fewer.';
    }
    const amountCents = parseMoneyToCents(amount);
    if (!amountCents || amountCents <= 0) {
      errors.amount = 'Enter an amount greater than $0.';
    }
    const dueDate = parseDueDateInput(nextDue);
    if (!dueDate) {
      errors.nextDue = 'Enter a real date as MM/DD/YYYY.';
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0 || !amountCents || !dueDate) {
      return;
    }

    const input: BillInput = {
      title: cleanTitle,
      category,
      amountCents,
      frequency,
      nextDue: dueDate,
    };
    setSaving(true);
    try {
      if (editingId) {
        await updateBill(editingId, input);
      } else {
        await createBill(input);
      }
      setFormOpen(false);
      setEditingId(null);
      reload();
    } catch (error) {
      setFormErrors({ form: messageFor(error) });
    } finally {
      setSaving(false);
    }
  };

  const handlePay = async () => {
    const bill = payTarget;
    if (!bill || busy) {
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const paid = await payBill(bill.id, bill.nextDue);
      setPaidNotice({
        id: Date.now(),
        message: `${bill.title} marked as paid. Next due ${formatDueDate(paid.nextDue)}.`,
      });
      setPayTarget(null);
      if (editingId === bill.id) {
        setFormOpen(false);
        setEditingId(null);
      }
      reload();
    } catch (error) {
      setActionError(messageFor(error));
      setPayTarget(null);
      reload();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    const bill = deleteTarget;
    if (!bill || busy) {
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await deleteBill(bill.id);
      setDeleteTarget(null);
      if (editingId === bill.id) {
        setFormOpen(false);
        setEditingId(null);
      }
      reload();
    } catch (error) {
      setActionError(messageFor(error));
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return <Loading label="Loading your bills..." />;
  }

  if (!data) {
    return (
      <LoadError
        message={loadError ?? 'Something went wrong.'}
        onRetry={reload}
      />
    );
  }

  const bills = sortBillsByDue(data.bills);
  const nextBill = bills[0] ?? null;
  const sortedPayments = payments
    ? [...payments].sort((a, b) => b.paidOn.localeCompare(a.paidOn))
    : [];
  const shownPayments = showAllPayments ? sortedPayments : sortedPayments.slice(0, 5);
  const hasMorePayments = sortedPayments.length > shownPayments.length;

  return (
    <Page>
      <View style={styles.header}>
        <ThemedText type="label" themeColor="textSecondary">
          Your money
        </ThemedText>
        <ThemedText type="heading">Bills</ThemedText>
        <ThemedText themeColor="textSecondary">
          Subscriptions and bills, soonest first. Nothing here sends real money. Bills are
          tracked separately from your spending budget.
        </ThemedText>
      </View>

      {paidNotice ? (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: theme.successSoft, borderColor: theme.success },
          ]}>
          <Ionicons name="checkmark-circle" size={16} color={theme.success} />
          <ThemedText type="small" style={[styles.grow, { color: theme.success }]}>
            {paidNotice.message}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss payment message"
            onPress={() => setPaidNotice(null)}
            hitSlop={8}
            style={({ pressed }) => [webCursor, { opacity: pressed ? 0.6 : 1 }]}>
            <Ionicons name="close" size={16} color={theme.success} />
          </Pressable>
        </View>
      ) : null}

      <Card style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.grow}>
            <ThemedText type="caption" themeColor="textSecondary">
              Monthly total
            </ThemedText>
            <ThemedText type="hero">{formatMoney(data.monthlyTotalCents, currency)}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              across all bills
            </ThemedText>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <View style={styles.summaryRow}>
          <View style={styles.grow}>
            <ThemedText type="caption" themeColor="textSecondary">
              Next bill due
            </ThemedText>
            {nextBill ? (
              <>
                <ThemedText type="smallBold">{nextBill.title}</ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  {formatDueDate(nextBill.nextDue)} · {formatMoney(nextBill.amountCents, currency)}
                </ThemedText>
              </>
            ) : (
              <ThemedText type="smallBold">No bills yet</ThemedText>
            )}
          </View>
          {nextBill ? <BillStatusPill days={daysUntilDue(nextBill.nextDue)} /> : null}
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
            <ThemedText type="smallBold">
              {editingId ? 'Edit bill' : 'Add a bill'}
            </ThemedText>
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
              placeholder="Netflix"
              placeholderTextColor={theme.textSecondary}
              maxLength={100}
              accessibilityLabel="Bill name"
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

          <Field label="Amount" error={formErrors.amount}>
            <View
              style={[
                styles.moneyRow,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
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
                accessibilityLabel="Bill amount"
                style={[styles.moneyInput, { color: theme.text }]}
              />
            </View>
          </Field>

          <View style={styles.field}>
            <ThemedText type="label" themeColor="textSecondary">
              Category
            </ThemedText>
            <View style={styles.chipWrap}>
              {SPENDING_CATEGORIES.map((item) => {
                const active = item.id === category;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setCategory(item.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active
                          ? theme.backgroundSelected
                          : theme.backgroundElement,
                        borderColor: active ? theme.primary : theme.border,
                      },
                      webCursor,
                    ]}>
                    <Ionicons
                      name={item.icon}
                      size={12}
                      color={active ? theme.primary : theme.textSecondary}
                    />
                    <ThemedText
                      type="caption"
                      themeColor={active ? 'text' : 'textSecondary'}>
                      {item.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <ThemedText type="label" themeColor="textSecondary">
              How often
            </ThemedText>
            <SegmentedControl
              options={FREQUENCY_OPTIONS}
              value={frequency}
              onChange={setFrequency}
            />
          </View>

          <Field label="Next due date" error={formErrors.nextDue}>
            <TextInput
              value={nextDue}
              onChangeText={setNextDue}
              placeholder="MM/DD/YYYY"
              placeholderTextColor={theme.textSecondary}
              maxLength={10}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel="Next due date"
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

          {formErrors.form ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {formErrors.form}
            </ThemedText>
          ) : null}

          <View style={styles.rowGap}>
            <Button
              title={editingId ? 'Save changes' : 'Add bill'}
              icon="save-outline"
              onPress={handleSave}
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
        <Button title="Add a bill" icon="add" onPress={openAdd} />
      )}

      {bills.length === 0 ? (
        <Card style={styles.empty}>
          <Ionicons name="receipt-outline" size={32} color={theme.textSecondary} />
          <ThemedText type="smallBold">No bills yet</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
            Add your subscriptions and bills to see what is due next.
          </ThemedText>
        </Card>
      ) : (
        <View style={styles.list}>
          {bills.map((bill) => {
            const categoryInfo = SPENDING_CATEGORIES.find(
              (item) => item.id === bill.category,
            );
            const paid = isBillPaid(bill);
            return (
              <Card
                key={bill.id}
                tone={paid ? 'success' : 'default'}
                style={styles.billCard}>
                <View style={styles.billHeader}>
                  <View
                    style={[styles.billIcon, { backgroundColor: theme.backgroundSelected }]}>
                    <Ionicons
                      name={categoryInfo?.icon ?? 'receipt-outline'}
                      size={18}
                      color={theme.primary}
                    />
                  </View>
                  <View style={styles.grow}>
                    <ThemedText type="smallBold">{bill.title}</ThemedText>
                    <ThemedText type="caption" themeColor="textSecondary">
                      {FREQUENCY_LABELS[bill.frequency]} · Due {formatDueDate(bill.nextDue)}
                    </ThemedText>
                  </View>
                  <ThemedText type="smallBold">
                    {formatMoney(bill.amountCents, currency)}
                  </ThemedText>
                </View>

                <BillStatusPill days={daysUntilDue(bill.nextDue)} />

                {paid && bill.lastPaidOn ? (
                  <View style={styles.paidRow}>
                    <Ionicons name="checkmark-circle" size={18} color={theme.success} />
                    <ThemedText type="smallBold" style={{ color: theme.success }}>
                      Paid on {formatPaidDate(bill.lastPaidOn)}
                    </ThemedText>
                  </View>
                ) : (
                  <Button
                    title="Mark as paid"
                    variant="secondary"
                    onPress={() => setPayTarget(bill)}
                  />
                )}
                <View style={styles.rowGap}>
                  <Button
                    title="Edit"
                    variant="ghost"
                    icon="create-outline"
                    onPress={() => openEdit(bill)}
                    style={styles.flex}
                  />
                  <Button
                    title="Delete"
                    variant="danger"
                    icon="trash-outline"
                    onPress={() => setDeleteTarget(bill)}
                    style={styles.flex}
                  />
                </View>
              </Card>
            );
          })}
        </View>
      )}

      <View style={styles.historySection}>
        <ThemedText type="smallBold">Payment history</ThemedText>

        {payments ? (
          <ThemedText type="caption" themeColor="textSecondary">
            Paid this month: {formatMoney(paymentsThisMonthTotal(payments), currency)}
          </ThemedText>
        ) : null}

        {paymentsError ? (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: theme.dangerSoft, borderColor: theme.danger },
            ]}>
            <Ionicons name="alert-circle" size={16} color={theme.danger} />
            <ThemedText type="small" style={[styles.grow, { color: theme.danger }]}>
              {paymentsError}
            </ThemedText>
            <Button title="Try again" variant="ghost" onPress={reload} />
          </View>
        ) : null}

        {payments && payments.length === 0 ? (
          <Card style={styles.empty}>
            <Ionicons name="receipt-outline" size={32} color={theme.textSecondary} />
            <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
              No payments yet. Bills you mark as paid will show up here.
            </ThemedText>
          </Card>
        ) : null}

        {shownPayments.length > 0 ? (
          <View style={styles.list}>
            {shownPayments.map((payment) => {
              const categoryInfo = SPENDING_CATEGORIES.find(
                (item) => item.id === payment.category,
              );
              return (
                <Card key={payment.id} style={styles.paymentRow}>
                  <View
                    style={[styles.billIcon, { backgroundColor: theme.backgroundSelected }]}>
                    <Ionicons
                      name={categoryInfo?.icon ?? 'receipt-outline'}
                      size={18}
                      color={theme.primary}
                    />
                  </View>
                  <View style={styles.grow}>
                    <ThemedText type="smallBold">{payment.title}</ThemedText>
                    <ThemedText type="caption" themeColor="textSecondary">
                      Paid {formatPaidDate(payment.paidOn)} · Due{' '}
                      {formatPaidDate(payment.dueDate)}
                    </ThemedText>
                  </View>
                  <ThemedText type="smallBold">
                    {formatMoney(payment.amountCents, currency)}
                  </ThemedText>
                </Card>
              );
            })}
          </View>
        ) : null}

        {hasMorePayments ? (
          <Button
            title="Show all"
            variant="secondary"
            icon="chevron-down"
            onPress={() => setShowAllPayments(true)}
          />
        ) : null}
      </View>

      <ConfirmDialog
        visible={payTarget !== null}
        title="Mark as paid?"
        message="This moves the bill to its next due date and saves it to your payment history. Bills don't count against your spending budget. No real money is sent."
        confirmLabel="Mark as paid"
        busy={busy}
        onConfirm={() => {
          void handlePay();
        }}
        onCancel={() => {
          if (!busy) {
            setPayTarget(null);
          }
        }}
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Delete this bill?"
        message="This only stops tracking the bill in BudgetQuest. It does not cancel the real subscription or any payment."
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
  divider: {
    height: 1,
  },
  grow: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  billCard: {
    gap: Spacing.two,
  },
  billHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  billIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
  },
  historySection: {
    gap: Spacing.two,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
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
