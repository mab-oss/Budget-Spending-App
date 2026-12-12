import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Loading } from '@/components/loading';
import { ThemedText } from '@/components/themed-text';
import { UserChip } from '@/components/user-chip';
import { BOTTOM_BAR_HEIGHT, isNarrowWidth } from '@/constants/layout';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';

const NAV_ITEMS = [
  { name: 'home', href: '/home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  {
    name: 'bills',
    href: '/bills',
    label: 'Bills',
    icon: 'receipt-outline',
    activeIcon: 'receipt',
  },
  {
    name: 'savings',
    href: '/savings',
    label: 'Savings',
    icon: 'wallet-outline',
    activeIcon: 'wallet',
  },
  {
    name: 'history',
    href: '/history',
    label: 'History',
    icon: 'time-outline',
    activeIcon: 'time',
  },
  {
    name: 'rewards',
    href: '/rewards',
    label: 'Rewards',
    icon: 'gift-outline',
    activeIcon: 'gift',
  },
  {
    name: 'settings',
    href: '/settings',
    label: 'Settings',
    icon: 'settings-outline',
    activeIcon: 'settings',
  },
] as const;

export default function AppLayout() {
  const { ready, currentUser } = useAuth();
  const { ready: appReady, settings } = useApp();
  const narrow = isNarrowWidth(useWindowDimensions().width);

  if (!ready) {
    return <Loading label="Loading BudgetQuest..." />;
  }

  if (!currentUser) {
    return <Redirect href="/login" />;
  }

  if (appReady && !settings?.onboardingComplete) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <Tabs style={styles.shell}>
      <TabList asChild>
        <TopNav narrow={narrow}>
          {NAV_ITEMS.map((item) => (
            <TabTrigger key={item.name} name={item.name} href={item.href} asChild>
              <NavItem
                label={item.label}
                icon={item.icon}
                activeIcon={item.activeIcon}
                compact={narrow}
              />
            </TabTrigger>
          ))}
        </TopNav>
      </TabList>
      <TabSlot style={styles.slot} />
    </Tabs>
  );
}

function TopNav({
  children,
  narrow,
  ...props
}: TabListProps & { narrow: boolean }) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const account = currentUser ? (
    <View style={styles.account}>
      <UserChip user={currentUser} onLogout={handleLogout} />
    </View>
  ) : null;

  if (narrow) {
    return (
      <>
        <View
          {...props}
          style={[
            styles.nav,
            { backgroundColor: theme.background, borderBottomColor: theme.border },
          ]}>
          <View style={[styles.navInner, styles.navInnerNarrow]}>
            <View style={styles.brand}>
              <View style={[styles.logo, { backgroundColor: theme.primary }]}>
                <Ionicons name="wallet" size={18} color={theme.primaryText} />
              </View>
              <ThemedText type="smallBold">BudgetQuest</ThemedText>
            </View>
            {account}
          </View>
        </View>
        <View
          style={[
            styles.bottomBar,
            {
              backgroundColor: theme.backgroundElement,
              borderTopColor: theme.border,
              paddingBottom: insets.bottom,
            },
          ]}>
          <View style={styles.bottomItems}>{children}</View>
        </View>
      </>
    );
  }

  return (
    <View
      {...props}
      style={[styles.nav, { backgroundColor: theme.background, borderBottomColor: theme.border }]}>
      <View style={styles.navInner}>
        <View style={styles.brand}>
          <View style={[styles.logo, { backgroundColor: theme.primary }]}>
            <Ionicons name="wallet" size={18} color={theme.primaryText} />
          </View>
          <ThemedText type="smallBold">BudgetQuest</ThemedText>
        </View>

        <View style={styles.links}>{children}</View>
        {account}
      </View>
    </View>
  );
}

function NavItem({
  label,
  icon,
  activeIcon,
  compact,
  isFocused,
  ...props
}: Omit<TabTriggerSlotProps, 'ref'> & {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  compact: boolean;
}) {
  const theme = useTheme();

  if (compact) {
    return (
      <Pressable {...props} style={styles.bottomItem}>
        <Ionicons
          name={isFocused ? activeIcon : icon}
          size={20}
          color={isFocused ? theme.primary : theme.textSecondary}
        />
        <ThemedText
          style={[
            styles.bottomLabel,
            { color: isFocused ? theme.primary : theme.textSecondary },
          ]}>
          {label}
        </ThemedText>
      </Pressable>
    );
  }

  return (
    <Pressable
      {...props}
      style={[styles.navItem, isFocused && { backgroundColor: theme.backgroundSelected }]}>
      <Ionicons
        name={icon}
        size={16}
        color={isFocused ? theme.primary : theme.textSecondary}
      />
      <ThemedText type="smallBold" themeColor={isFocused ? 'text' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
  },
  slot: {
    flex: 1,
  },
  nav: {
    borderBottomWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  navInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.three,
    rowGap: Spacing.two,
  },
  navInnerNarrow: {
    flexWrap: 'nowrap',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginRight: 'auto',
  },
  account: {
    flexShrink: 1,
    minWidth: 0,
  },
  logo: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: Spacing.one,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radius.sm,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    zIndex: 10,
  },
  bottomItems: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: BOTTOM_BAR_HEIGHT,
  },
  bottomItem: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: Spacing.one,
  },
  bottomLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
