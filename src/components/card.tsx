import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Animated, Easing, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';

type Tone = 'default' | 'success' | 'danger' | 'warning' | 'primary';

type RegisterCardFade = (opacity: Animated.Value) => void;

const CardFadeContext = createContext<RegisterCardFade | null>(null);

/**
 * Fades every Card below it in on first mount, 40ms apart. Cards that mount
 * later (after new data arrives) show up right away instead of animating.
 */
export function CardFadeProvider({ children }: { children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const opacities = useRef<Animated.Value[]>([]);
  const started = useRef(false);

  const register = useCallback((opacity: Animated.Value) => {
    if (started.current) {
      opacity.setValue(1);
      return;
    }
    if (!opacities.current.includes(opacity)) {
      opacities.current.push(opacity);
    }
  }, []);

  useEffect(() => {
    if (reduceMotion === null || started.current) {
      return;
    }
    started.current = true;
    if (reduceMotion) {
      opacities.current.forEach((opacity) => opacity.setValue(1));
      return;
    }
    Animated.stagger(
      40,
      opacities.current.map((opacity) =>
        Animated.timing(opacity, {
          toValue: 1,
          duration: 250,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [reduceMotion]);

  return <CardFadeContext.Provider value={register}>{children}</CardFadeContext.Provider>;
}

export function Card({
  children,
  style,
  tone = 'default',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: Tone;
}) {
  const theme = useTheme();
  const registerFade = useContext(CardFadeContext);
  const [opacity] = useState(() => new Animated.Value(registerFade ? 0 : 1));

  useEffect(() => {
    registerFade?.(opacity);
  }, [opacity, registerFade]);

  const backgrounds: Record<Tone, string> = {
    default: theme.backgroundElement,
    success: theme.successSoft,
    danger: theme.dangerSoft,
    warning: theme.warningSoft,
    primary: theme.backgroundSelected,
  };

  return (
    <Animated.View
      style={[
        styles.card,
        { backgroundColor: backgrounds[tone], borderColor: theme.border, opacity },
        style,
      ]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.three,
  },
});
