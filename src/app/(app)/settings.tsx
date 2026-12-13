import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { type ComponentProps, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CategoryIcon } from '@/components/category-icon';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { LoadError } from '@/components/load-error';
import { Loading } from '@/components/loading';
import { Page } from '@/components/page';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { AVATAR_COLORS, AVATAR_ICONS } from '@/constants/avatars';
import { SPENDING_CATEGORIES } from '@/constants/categories';
import {
  BackgroundThemes,
  Radius,
  Spacing,
  THEME_LABELS,
  THEME_NAMES,
  type ThemeName,
} from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { formatDueDateInput, parseDueDateInput } from '@/lib/bills';
import {
  deleteLimit,
  fetchLimits,
  saveLimit,
  type CategoryLimit,
  type LimitPeriod,
} from '@/lib/limits-api';
import { centsToInput, formatMoney, parseMoneyToCents } from '@/lib/money';
import {
  deletePayday,
  fetchPayday,
  savePayday,
  type Payday,
  type PaydayFrequency,
} from '@/lib/payday-api';
import { changePassword } from '@/lib/profile-api';
import {
  isPasswordValid,
  PASSWORD_RULES,
  validateEmail,
  validateFullName,
} from '@/lib/signup';
import { loadSessionToken } from '@/storage/session';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';
import type { AppUser, PeriodType, Settings, SpendingCategory } from '@/types';

const PERIOD_OPTIONS: { label: string; value: PeriodType }[] = [
  { label: 'Daily', value: 'daily' },
  { label: 'Weekly', value: 'weekly' },
];

const PAYDAY_OPTIONS: { label: string; value: PaydayFrequency }[] = [
  { label: 'Weekly', value: 'weekly' },
  { label: 'Every 2 weeks', value: 'biweekly' },
  { label: 'Monthly', value: 'monthly' },
];

const LIMIT_PERIOD_OPTIONS: { label: string; value: LimitPeriod }[] = [
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
];

type MoneyTab = 'budget' | 'payday' | 'limits';

const MONEY_TABS: {
  label: string;
  value: MoneyTab;
  icon: ComponentProps<typeof Ionicons>['name'];
}[] = [
  { label: 'Budget', value: 'budget', icon: 'wallet-outline' },
  { label: 'Payday', value: 'payday', icon: 'calendar-outline' },
  { label: 'Limits', value: 'limits', icon: 'speedometer-outline' },
];

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

function messageFor(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Something went wrong.';
}

type DialogKind = 'reset-progress' | 'start-over' | null;

export default function SettingsScreen() {
  const { currentUser } = useAuth();
  const { ready, settings, loadError, retryLoad } = useApp();

  if (!ready || !settings || !currentUser) {
    return loadError ? (
      <LoadError message={loadError} onRetry={retryLoad} />
    ) : (
      <Loading />
    );
  }

  return <SettingsForm settings={settings} user={currentUser} />;
}

function SettingsForm({ settings, user }: { settings: Settings; user: AppUser }) {
  const theme = useTheme();
  const router = useRouter();
  const { logout } = useAuth();
  const { updateSettings, resetProgress, resetAll } = useApp();

  const [periodType, setPeriodType] = useState<PeriodType>(settings.periodType);
  const [budgetInput, setBudgetInput] = useState(centsToInput(settings.budgetCents));
  const [moneyTab, setMoneyTab] = useState<MoneyTab>('budget');
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const isBackendAccount = Boolean(loadSessionToken());

  const handleSave = async () => {
    if (saving) {
      return;
    }
    const budgetCents = parseMoneyToCents(budgetInput);
    if (!budgetCents || budgetCents <= 0) {
      setError('Enter a budget greater than $0.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateSettings({ periodType, budgetCents });
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetProgress = async () => {
    if (resetting) {
      return;
    }
    setResetting(true);
    setError(null);
    try {
      await resetProgress();
      setDialog(null);
    } catch (err) {
      setDialog(null);
      setError(err instanceof Error ? err.message : 'Could not reset your progress.');
    } finally {
      setResetting(false);
    }
  };

  const handleResetAll = async () => {
    if (resetting) {
      return;
    }
    setResetting(true);
    setError(null);
    try {
      await resetAll();
      setDialog(null);
      router.replace('/onboarding');
    } catch (err) {
      setDialog(null);
      setError(err instanceof Error ? err.message : 'Could not reset your account.');
    } finally {
      setResetting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <Page>
      <ThemedText type="heading">Settings</ThemedText>

      <SectionHeading label="Account" />
      <ProfileCard user={user} onLogout={handleLogout} canEdit={isBackendAccount} />
      {isBackendAccount ? <PersonalInfoCard key={`info-${user.id}`} user={user} /> : null}
      {isBackendAccount ? <ChangePasswordCard key={`password-${user.id}`} /> : null}

      <SectionHeading label="Money" />
      {isBackendAccount ? (
        <SegmentedControl options={MONEY_TABS} value={moneyTab} onChange={setMoneyTab} />
      ) : null}
      {!isBackendAccount || moneyTab === 'budget' ? (
        <Card style={styles.cardStack}>
          <ThemedText type="smallBold">Budget</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            Change how often you check in and how much you can spend.
          </ThemedText>
          <SegmentedControl
            options={PERIOD_OPTIONS}
            value={periodType}
            onChange={setPeriodType}
          />
          <View style={styles.field}>
            <ThemedText type="label" themeColor="textSecondary">
              {periodType === 'daily' ? 'Daily' : 'Weekly'} budget
            </ThemedText>
            <View
              style={[
                styles.inputRow,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              <ThemedText type="heading" themeColor="textSecondary">
                $
              </ThemedText>
              <TextInput
                value={budgetInput}
                onChangeText={setBudgetInput}
                inputMode="decimal"
                placeholder="0.00"
                placeholderTextColor={theme.textSecondary}
                style={[styles.input, { color: theme.text }]}
                onSubmitEditing={handleSave}
                returnKeyType="done"
                accessibilityLabel="Budget amount"
              />
            </View>
          </View>
          {error ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {error}
            </ThemedText>
          ) : null}
          {saved ? (
            <ThemedText type="small" style={{ color: theme.success }}>
              Saved.
            </ThemedText>
          ) : null}
          <Button
            title="Save changes"
            icon="save-outline"
            onPress={handleSave}
            loading={saving}
          />
          <ThemedText type="caption" themeColor="textSecondary">
            Weeks start on Sunday · Currency: USD
          </ThemedText>
        </Card>
      ) : null}

      {isBackendAccount && moneyTab === 'payday' ? <PaydaySettingsCard /> : null}

      {isBackendAccount && moneyTab === 'limits' ? <CategoryLimitsCard /> : null}

      {isBackendAccount ? (
        <>
          <SectionHeading label="Look" />
          <BackgroundColorCard key={`background-${user.id}`} />
        </>
      ) : null}

      <Card tone="danger" style={styles.cardStack}>
        <ThemedText type="smallBold">Danger zone</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          Reset clears your spending entries, points, spins, and unlocked rewards. Start over
          also removes your budget.
        </ThemedText>
        <Button
          title="Reset progress"
          variant="secondary"
          onPress={() => setDialog('reset-progress')}
        />
        <Button title="Start over" variant="danger" onPress={() => setDialog('start-over')} />
      </Card>

      <ConfirmDialog
        visible={dialog === 'reset-progress'}
        title="Reset progress?"
        message="This clears all spending entries, points, spins, and unlocked rewards for this account. Your budget stays the same."
        confirmLabel="Reset progress"
        destructive
        busy={resetting}
        onConfirm={() => {
          void handleResetProgress();
        }}
        onCancel={() => {
          if (!resetting) {
            setDialog(null);
          }
        }}
      />
      <ConfirmDialog
        visible={dialog === 'start-over'}
        title="Start over?"
        message="This clears your budget, spending entries, points, spins, and rewards, then sends you back to setup."
        confirmLabel="Start over"
        destructive
        busy={resetting}
        onConfirm={() => {
          void handleResetAll();
        }}
        onCancel={() => {
          if (!resetting) {
            setDialog(null);
          }
        }}
      />
    </Page>
  );
}

function SectionHeading({ label }: { label: string }) {
  return (
    <ThemedText type="label" themeColor="textSecondary">
      {label}
    </ThemedText>
  );
}

function PaydaySettingsCard() {
  const theme = useTheme();
  const [payday, setPayday] = useState<Payday | null>(null);
  const [frequency, setFrequency] = useState<PaydayFrequency>('biweekly');
  const [nextPayday, setNextPayday] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchPayday()
      .then((next) => {
        if (cancelled || !next) {
          return;
        }
        setPayday(next);
        setFrequency(next.frequency);
        setNextPayday(formatDueDateInput(next.nextPayday));
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(messageFor(caught));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async () => {
    if (saving) {
      return;
    }
    const date = parseDueDateInput(nextPayday);
    if (!date) {
      setError('Enter a real date as MM/DD/YYYY.');
      return;
    }
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const next = await savePayday({ frequency, nextPayday: date });
      setPayday(next);
      setNextPayday(formatDueDateInput(next.nextPayday));
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (removing) {
      return;
    }
    setError(null);
    setSaved(false);
    setRemoving(true);
    try {
      await deletePayday();
      setPayday(null);
      setNextPayday('');
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Card style={styles.cardStack}>
      <ThemedText type="smallBold">Payday</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Set your pay schedule to get a countdown on Home.
      </ThemedText>

      <View style={styles.field}>
        <ThemedText type="label" themeColor="textSecondary">
          How often
        </ThemedText>
        <SegmentedControl
          options={PAYDAY_OPTIONS}
          value={frequency}
          onChange={setFrequency}
        />
      </View>

      <View style={styles.field}>
        <ThemedText type="label" themeColor="textSecondary">
          Next payday
        </ThemedText>
        <TextInput
          value={nextPayday}
          onChangeText={setNextPayday}
          placeholder="MM/DD/YYYY"
          placeholderTextColor={theme.textSecondary}
          maxLength={10}
          keyboardType="numbers-and-punctuation"
          accessibilityLabel="Next payday"
          style={[
            styles.textInput,
            {
              color: theme.text,
              backgroundColor: theme.backgroundElement,
              borderColor: theme.border,
            },
          ]}
        />
      </View>

      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
      {saved ? (
        <ThemedText type="small" style={{ color: theme.success }}>
          Saved.
        </ThemedText>
      ) : null}

      <Button title="Save" icon="save-outline" onPress={handleSave} loading={saving} />
      {payday ? (
        <Button
          title="Remove payday"
          variant="danger"
          icon="trash-outline"
          onPress={handleRemove}
          loading={removing}
        />
      ) : null}
    </Card>
  );
}

function CategoryLimitsCard() {
  const theme = useTheme();
  const { settings } = useApp();
  const currency = settings?.currency ?? 'USD';
  const [limits, setLimits] = useState<CategoryLimit[]>([]);
  const [category, setCategory] = useState<SpendingCategory>(SPENDING_CATEGORIES[0].id);
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState<LimitPeriod>('monthly');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<SpendingCategory | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchLimits()
      .then((next) => {
        if (!cancelled) {
          setLimits(next);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(messageFor(caught));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async () => {
    if (saving) {
      return;
    }
    const limitCents = parseMoneyToCents(amount);
    if (!limitCents || limitCents <= 0) {
      setError('Enter a limit greater than $0.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const saved = await saveLimit(category, { limitCents, period });
      setLimits((prev) =>
        [...prev.filter((item) => item.category !== saved.category), saved].sort((a, b) =>
          a.category.localeCompare(b.category),
        ),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (target: SpendingCategory) => {
    if (removing) {
      return;
    }
    setError(null);
    setRemoving(target);
    try {
      await deleteLimit(target);
      setLimits((prev) => prev.filter((item) => item.category !== target));
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Card style={styles.cardStack}>
      <ThemedText type="smallBold">Category limits</ThemedText>

      <View style={styles.field}>
        <ThemedText type="label" themeColor="textSecondary">
          Category
        </ThemedText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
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
                <CategoryIcon icon={item.icon} color={item.color} size={20} iconSize={11} />
                <ThemedText type="caption" themeColor={active ? 'text' : 'textSecondary'}>
                  {item.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.field}>
        <ThemedText type="label" themeColor="textSecondary">
          Limit amount
        </ThemedText>
        <View
          style={[
            styles.inputRow,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <ThemedText type="heading" themeColor="textSecondary">
            $
          </ThemedText>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            inputMode="decimal"
            placeholder="0.00"
            placeholderTextColor={theme.textSecondary}
            style={[styles.input, { color: theme.text }]}
            onSubmitEditing={handleSave}
            returnKeyType="done"
            accessibilityLabel="Limit amount"
          />
        </View>
      </View>

      <View style={styles.field}>
        <ThemedText type="label" themeColor="textSecondary">
          How often
        </ThemedText>
        <SegmentedControl
          options={LIMIT_PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
        />
      </View>

      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}

      <Button title="Add limit" icon="add" onPress={handleSave} loading={saving} />

      {limits.length > 0 ? (
        <View style={styles.limitList}>
          {limits.map((limit) => {
            const definition = SPENDING_CATEGORIES.find(
              (item) => item.id === limit.category,
            );
            const label = definition?.label ?? limit.category;
            return (
              <View key={limit.category} style={styles.limitRow}>
                <CategoryIcon
                  icon={definition?.icon ?? 'ellipsis-horizontal'}
                  color={definition?.color}
                  size={24}
                  iconSize={13}
                />
                <View style={styles.grow}>
                  <ThemedText type="smallBold">{label}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {formatMoney(limit.limitCents, currency)} ·{' '}
                    {limit.period === 'weekly' ? 'Weekly' : 'Monthly'}
                  </ThemedText>
                </View>
                <Button
                  title="Remove"
                  variant="ghost"
                  onPress={() => void handleRemove(limit.category)}
                  loading={removing === limit.category}
                  style={styles.removeButton}
                />
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

function ProfileCard({
  user,
  onLogout,
  canEdit,
}: {
  user: AppUser;
  onLogout: () => void;
  canEdit: boolean;
}) {
  const theme = useTheme();
  const { updateProfile } = useAuth();
  const [avatarIcon, setAvatarIcon] = useState<string | null>(user.avatarIcon);
  const [avatarColor, setAvatarColor] = useState(user.color);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    if (saving) {
      return;
    }
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await updateProfile({ avatarIcon, avatarColor });
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Could not save your profile.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.cardStack}>
      <ThemedText type="smallBold">Profile</ThemedText>

      <View style={styles.accountRow}>
        <Avatar
          initials={user.initials}
          color={avatarColor}
          icon={avatarIcon}
          size={44}
          iconSize={22}
        />
        <View style={styles.grow}>
          <ThemedText type="smallBold">{user.name}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {user.email}
          </ThemedText>
        </View>
      </View>

      {canEdit ? (
        <>
          <ThemedText type="caption" themeColor="textSecondary">
            Pick an icon and color, or keep your initials.
          </ThemedText>

          <View style={styles.avatarGrid}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use initials"
              accessibilityState={{ selected: avatarIcon === null }}
              onPress={() => setAvatarIcon(null)}
              style={[
                styles.avatarChoice,
                {
                  backgroundColor:
                    avatarIcon === null
                      ? theme.backgroundSelected
                      : theme.backgroundElement,
                  borderColor: avatarIcon === null ? theme.primary : theme.border,
                },
                webCursor,
              ]}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                {user.initials}
              </ThemedText>
            </Pressable>
            {AVATAR_ICONS.map((icon) => {
              const selected = avatarIcon === icon;
              return (
                <Pressable
                  key={icon}
                  accessibilityRole="button"
                  accessibilityLabel={icon}
                  accessibilityState={{ selected }}
                  onPress={() => setAvatarIcon(icon)}
                  style={[
                    styles.avatarChoice,
                    {
                      backgroundColor: selected
                        ? theme.backgroundSelected
                        : theme.backgroundElement,
                      borderColor: selected ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}>
                  <Ionicons
                    name={icon}
                    size={20}
                    color={selected ? theme.primary : theme.textSecondary}
                  />
                </Pressable>
              );
            })}
          </View>

          <View style={styles.colorRow}>
            {AVATAR_COLORS.map((color) => {
              const selected = avatarColor === color;
              return (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={`Avatar color ${color}`}
                  accessibilityState={{ selected }}
                  onPress={() => setAvatarColor(color)}
                  style={[
                    styles.colorChoice,
                    { backgroundColor: color, borderColor: selected ? theme.text : color },
                    webCursor,
                  ]}>
                  {selected ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
                </Pressable>
              );
            })}
          </View>

          {error ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {error}
            </ThemedText>
          ) : null}
          {saved ? (
            <ThemedText type="small" style={{ color: theme.success }}>
              Saved.
            </ThemedText>
          ) : null}

          <Button title="Save" icon="save-outline" onPress={handleSave} loading={saving} />
        </>
      ) : null}

      <View style={styles.rowGap}>
        <Button
          title="Log out"
          variant="secondary"
          icon="log-out-outline"
          onPress={onLogout}
          style={styles.flex}
        />
        <Button
          title="Switch account"
          variant="ghost"
          icon="swap-horizontal-outline"
          onPress={onLogout}
          style={styles.flex}
        />
      </View>
    </Card>
  );
}

function BackgroundColorCard() {
  const theme = useTheme();
  const scheme = useColorScheme();
  const mode = scheme === 'dark' ? 'dark' : 'light';
  const { theme: currentTheme, updateProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePick = async (name: ThemeName) => {
    if (saving || name === currentTheme) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ theme: name });
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.cardStack}>
      <ThemedText type="smallBold">Background color</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Pick the background used across the app.
      </ThemedText>

      <View style={styles.themeRow}>
        {THEME_NAMES.map((name) => {
          const palette = BackgroundThemes[name][mode];
          const selected = currentTheme === name;
          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`${THEME_LABELS[name]} background`}
              accessibilityState={{ selected, disabled: saving }}
              disabled={saving}
              onPress={() => {
                void handlePick(name);
              }}
              style={({ pressed }) => [
                styles.themeChoice,
                webCursor,
                { opacity: saving && !selected ? 0.55 : pressed ? 0.8 : 1 },
              ]}>
              <View
                style={[
                  styles.themePreview,
                  {
                    backgroundColor: palette.background,
                    borderColor: selected ? theme.primary : theme.border,
                  },
                ]}>
                <View
                  style={[
                    styles.themePreviewInner,
                    { backgroundColor: palette.backgroundElement },
                  ]}>
                  {selected ? (
                    <Ionicons name="checkmark" size={14} color={theme.primary} />
                  ) : null}
                </View>
              </View>
              <ThemedText
                type={selected ? 'smallBold' : 'caption'}
                themeColor={selected ? 'text' : 'textSecondary'}
                numberOfLines={1}>
                {THEME_LABELS[name]}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
    </Card>
  );
}

function PersonalInfoCard({ user }: { user: AppUser }) {
  const theme = useTheme();
  const { updateAccount } = useAuth();
  const [fullName, setFullName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (saving) {
      return;
    }
    const nextNameError = validateFullName(fullName);
    const nextEmailError = validateEmail(email);
    setNameError(nextNameError);
    setEmailError(nextEmailError);
    setError(null);
    setSaved(false);
    if (nextNameError || nextEmailError) {
      return;
    }
    setSaving(true);
    try {
      await updateAccount({ fullName: fullName.trim(), email: email.trim() });
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.cardStack}>
      <ThemedText type="smallBold">Personal info</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        This name and email are shown across the app.
      </ThemedText>

      <View style={styles.field}>
        <ThemedText type="label" themeColor="textSecondary">
          Full name
        </ThemedText>
        <TextInput
          value={fullName}
          onChangeText={(text) => {
            setFullName(text);
            setNameError(null);
          }}
          placeholder="Alex Rivera"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="words"
          autoComplete="name"
          style={[
            styles.textInput,
            {
              color: theme.text,
              backgroundColor: theme.backgroundElement,
              borderColor: nameError ? theme.danger : theme.border,
            },
          ]}
          accessibilityLabel="Full name"
        />
        {nameError ? (
          <ThemedText type="caption" style={{ color: theme.danger }}>
            {nameError}
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.field}>
        <ThemedText type="label" themeColor="textSecondary">
          Email
        </ThemedText>
        <TextInput
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setEmailError(null);
          }}
          placeholder="you@example.com"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="none"
          autoComplete="email"
          inputMode="email"
          style={[
            styles.textInput,
            {
              color: theme.text,
              backgroundColor: theme.backgroundElement,
              borderColor: emailError ? theme.danger : theme.border,
            },
          ]}
          accessibilityLabel="Email address"
        />
        {emailError ? (
          <ThemedText type="caption" style={{ color: theme.danger }}>
            {emailError}
          </ThemedText>
        ) : null}
      </View>

      {error ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
      {saved ? (
        <ThemedText type="small" style={{ color: theme.success }}>
          Saved.
        </ThemedText>
      ) : null}

      <Button title="Save changes" icon="save-outline" onPress={handleSave} loading={saving} />
    </Card>
  );
}

function ChangePasswordCard() {
  const theme = useTheme();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const close = () => {
    if (saving) {
      return;
    }
    setEditing(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    setChanged(false);
  };

  const edit = (setter: (value: string) => void) => (text: string) => {
    setter(text);
    setError(null);
    setChanged(false);
  };

  const handleSave = async () => {
    if (saving) {
      return;
    }
    setError(null);
    setChanged(false);
    if (!currentPassword) {
      setError('Enter your current password.');
      return;
    }
    if (!isPasswordValid(newPassword)) {
      setError('Password does not meet all requirements below.');
      return;
    }
    if (confirmPassword !== newPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setChanged(true);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.cardStack}>
      <ThemedText type="smallBold">Change password</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        Other devices are signed out after a change. This one stays signed in.
      </ThemedText>

      {editing ? (
        <>
          <SecretInput
            label="Current password"
            value={currentPassword}
            onChange={edit(setCurrentPassword)}
            show={showCurrent}
            onToggleShow={() => setShowCurrent((prev) => !prev)}
            placeholder="Your current password"
            autoComplete="current-password"
          />
          <SecretInput
            label="New password"
            value={newPassword}
            onChange={edit(setNewPassword)}
            show={showNew}
            onToggleShow={() => setShowNew((prev) => !prev)}
            placeholder="Create a new password"
            autoComplete="new-password"
          />

          <View style={styles.requirements}>
            <ThemedText type="caption" themeColor="textSecondary">
              Password requirements:
            </ThemedText>
            {PASSWORD_RULES.map((rule) => {
              const met = rule.test(newPassword);
              return (
                <View key={rule.label} style={styles.ruleRow}>
                  <Ionicons
                    name={met ? 'checkmark-circle' : 'ellipse-outline'}
                    size={14}
                    color={met ? theme.success : theme.textSecondary}
                  />
                  <ThemedText
                    type="caption"
                    themeColor={met ? 'success' : 'textSecondary'}>
                    {rule.label}
                  </ThemedText>
                </View>
              );
            })}
          </View>

          <SecretInput
            label="Confirm new password"
            value={confirmPassword}
            onChange={edit(setConfirmPassword)}
            show={showConfirm}
            onToggleShow={() => setShowConfirm((prev) => !prev)}
            placeholder="Re-enter the new password"
            autoComplete="new-password"
          />

          {error ? (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {error}
            </ThemedText>
          ) : null}
          {changed ? (
            <ThemedText type="small" style={{ color: theme.success }}>
              Password changed. Other devices were signed out.
            </ThemedText>
          ) : null}

          <Button
            title="Change password"
            icon="lock-closed-outline"
            onPress={handleSave}
            loading={saving}
          />
          <Button
            title="Cancel"
            variant="ghost"
            onPress={close}
            disabled={saving}
          />
        </>
      ) : (
        <Button
          title="Change password"
          icon="lock-closed-outline"
          onPress={() => setEditing(true)}
        />
      )}
    </Card>
  );
}

function SecretInput({
  label,
  value,
  onChange,
  show,
  onToggleShow,
  placeholder,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  show: boolean;
  onToggleShow: () => void;
  placeholder: string;
  autoComplete: 'current-password' | 'new-password';
}) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <ThemedText type="label" themeColor="textSecondary">
        {label}
      </ThemedText>
      <View
        style={[
          styles.secretRow,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={theme.textSecondary}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoComplete={autoComplete}
          style={[styles.secretInput, { color: theme.text }]}
          accessibilityLabel={label}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`
          }
          onPress={onToggleShow}
          hitSlop={8}
          style={({ pressed }) => [styles.eye, webCursor, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons
            name={show ? 'eye-off' : 'eye'}
            size={20}
            color={theme.textSecondary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardStack: {
    gap: Spacing.two,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  avatarChoice: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  colorChoice: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: {
    flex: 1,
  },
  themeRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  themeChoice: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: Spacing.one,
  },
  themePreview: {
    width: 56,
    height: 56,
    borderRadius: Radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themePreviewInner: {
    width: 28,
    height: 28,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowGap: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  field: {
    gap: Spacing.one,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  limitList: {
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  removeButton: {
    minHeight: 0,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontSize: 22,
    fontWeight: '700',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
    minHeight: 46,
  },
  secretRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.two,
  },
  secretInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingHorizontal: Spacing.two,
    fontSize: 16,
  },
  eye: {
    padding: Spacing.one,
  },
  requirements: {
    gap: Spacing.half,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
