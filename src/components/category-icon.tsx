import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

/** A category icon in white inside a small circle filled with the category's color. */
export function CategoryIcon({
  icon,
  color = '#64748B',
  size = 28,
  iconSize,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
  size?: number;
  iconSize?: number;
}) {
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
      ]}>
      <Ionicons name={icon} size={iconSize ?? Math.round(size * 0.55)} color="#FFFFFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
