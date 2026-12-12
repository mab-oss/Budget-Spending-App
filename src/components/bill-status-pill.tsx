import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { billStatus } from '@/lib/bills';

export function BillStatusPill({ days }: { days: number }) {
  const theme = useTheme();
  const status = billStatus(days);
  const color =
    status.tone === 'danger'
      ? theme.danger
      : status.tone === 'warning'
        ? theme.warning
        : theme.textSecondary;
  const background =
    status.tone === 'danger'
      ? theme.dangerSoft
      : status.tone === 'warning'
        ? theme.warningSoft
        : theme.backgroundSelected;

  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Ionicons
        name={
          status.tone === 'danger'
            ? 'alert-circle'
            : status.tone === 'warning'
              ? 'time'
              : 'calendar-outline'
        }
        size={12}
        color={color}
      />
      <ThemedText type="label" style={{ color }}>
        {status.label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
});
