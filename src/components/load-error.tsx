import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Shown when a real account cannot load its data, with a way to retry. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Ionicons name="cloud-offline-outline" size={32} color={theme.danger} />
      <ThemedText type="smallBold" style={[styles.message, { color: theme.danger }]}>
        {message}
      </ThemedText>
      <Button title="Try again" icon="refresh" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
  },
  message: {
    textAlign: 'center',
  },
});
