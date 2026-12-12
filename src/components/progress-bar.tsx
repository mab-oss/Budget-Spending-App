import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';

type Tone = 'primary' | 'success' | 'danger' | 'warning';

export function ProgressBar({
  value,
  tone = 'primary',
  color,
  height = 10,
}: {
  value: number;
  tone?: Tone;
  /** Overrides the tone color, e.g. for a category's own color. */
  color?: string;
  height?: number;
}) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const colors: Record<Tone, string> = {
    primary: theme.primary,
    success: theme.success,
    danger: theme.danger,
    warning: theme.warning,
  };

  useEffect(() => {
    if (reduceMotion === null) {
      return;
    }
    if (reduceMotion) {
      progress.setValue(clamped);
      return;
    }
    Animated.timing(progress, {
      toValue: clamped,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped, progress, reduceMotion]);

  // Width is a layout property, so this one cannot use the native driver.
  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={[styles.track, { backgroundColor: theme.track, height, borderRadius: height / 2 }]}>
      <Animated.View
        style={[
          styles.fill,
          { width, backgroundColor: color ?? colors[tone], borderRadius: height / 2 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
