import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AppUser } from '@/types';

export function UserChip({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  const theme = useTheme();

  return (
    <View style={styles.wrap}>
      <Avatar
        initials={user.initials}
        color={user.color}
        icon={user.avatarIcon}
      />
      <View style={styles.nameWrap}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {user.name}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
          {user.persona}
        </ThemedText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log out"
        onPress={onLogout}
        style={styles.logout}>
        <Ionicons name="log-out-outline" size={18} color={theme.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minWidth: 0,
  },
  nameWrap: {
    gap: 0,
    minWidth: 0,
    flexShrink: 1,
  },
  logout: {
    padding: Spacing.one,
  },
});
