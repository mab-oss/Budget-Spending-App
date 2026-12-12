import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius } from '@/constants/theme';

/** A colored circle with the user's icon, or their initials when no icon is set. */
export function Avatar({
  initials,
  color,
  icon,
  size = 34,
  iconSize = 18,
}: {
  initials: string;
  color: string;
  icon: string | null;
  size?: number;
  iconSize?: number;
}) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: Radius.pill, backgroundColor: color },
      ]}>
      {icon ? (
        <Ionicons
          name={icon as keyof typeof Ionicons.glyphMap}
          size={iconSize}
          color="#FFFFFF"
        />
      ) : (
        <ThemedText type="smallBold" style={styles.initials}>
          {initials}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#FFFFFF',
  },
});
