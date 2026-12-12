import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A soft warning that drops in near the top of the screen. The page behind it
 * stays visible (no dark backdrop). Tapping anywhere else closes it.
 */
export function OverBudgetAlert({
  visible,
  message,
  onDismiss,
  onEdit,
}: {
  visible: boolean;
  message: string;
  onDismiss: () => void;
  onEdit: () => void;
}) {
  const theme = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={styles.overlay} onPress={onDismiss}>
        <Pressable
          accessibilityRole="alert"
          style={[
            styles.card,
            { backgroundColor: theme.warningSoft, borderColor: theme.warning },
          ]}
          onPress={(event) => event.stopPropagation()}>
          <View style={styles.titleRow}>
            <Ionicons name="warning" size={20} color={theme.warning} />
            <ThemedText type="smallBold" style={[styles.grow, { color: theme.warning }]}>
              You&apos;re over budget
            </ThemedText>
          </View>
          <ThemedText type="small">{message}</ThemedText>
          <View style={styles.actions}>
            <Button title="Got it" variant="ghost" onPress={onDismiss} style={styles.button} />
            <Button title="Edit today's entry" onPress={onEdit} style={styles.button} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: 96,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.three,
    gap: Spacing.two,
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  button: {
    flexGrow: 1,
    flexShrink: 1,
  },
});
