import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { WHEEL_PRIZES, type WheelPrize } from '@/constants/wheel';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';

const WHEEL_SIZE = 240;
const SEGMENT = 360 / WHEEL_PRIZES.length;
const CHIP_DISTANCE = 84;
const CHIP_WIDTH = 54;
const CHIP_HEIGHT = 34;
const TURNS_PER_SPIN = 4;

interface PrizeWheelProps {
  visible: boolean;
  spins: number;
  onSpin: () => Promise<WheelPrize | null>;
  onClose: () => void;
}

type Phase = 'idle' | 'spinning' | 'won';

export function PrizeWheel({ visible, spins, onSpin, onClose }: PrizeWheelProps) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const [phase, setPhase] = useState<Phase>('idle');
  const [wonPrize, setWonPrize] = useState<WheelPrize | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [rotation] = useState(() => new Animated.Value(0));
  const [rotationTotal, setRotationTotal] = useState(0);

  // Waiting covers both the server call and the wheel animation.
  const waiting = busy || phase === 'spinning';

  const handleClose = () => {
    if (waiting) {
      return;
    }
    setPhase('idle');
    setWonPrize(null);
    setError(null);
    onClose();
  };

  const handleSpin = async () => {
    if (busyRef.current || waiting || spins < 1) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const prize = await onSpin();
      if (!prize) {
        setError('You have no spins left.');
        return;
      }
      const index = WHEEL_PRIZES.findIndex((candidate) => candidate.id === prize.id);
      const prizeAngle = ((index * SEGMENT) % 360 + 360) % 360;
      const minTarget = rotationTotal + TURNS_PER_SPIN * 360;
      const target = Math.ceil((minTarget - prizeAngle) / 360) * 360 + prizeAngle;

      setWonPrize(prize);
      setPhase('spinning');
      const finishSpin = () => {
        setRotationTotal(target);
        setPhase('won');
      };
      if (reduceMotion) {
        rotation.setValue(target);
        finishSpin();
      } else {
        Animated.timing(rotation, {
          toValue: target,
          duration: 3200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }).start(finishSpin);
      }
    } catch (spinError) {
      setError(
        spinError instanceof Error && spinError.message
          ? spinError.message
          : 'Something went wrong.',
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleLater = () => {
    if (waiting) {
      return;
    }
    handleClose();
  };

  const spinDisabled = waiting || spins < 1;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleLater}>
      <Pressable style={styles.backdrop} onPress={handleLater} disabled={waiting}>
        <Pressable
          style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
          onPress={(event) => event.stopPropagation()}
          disabled={waiting}>
          <View style={styles.header}>
            <View style={styles.grow}>
              <ThemedText type="subtitle">Prize wheel</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {spins > 0
                  ? `${spins} spin${spins === 1 ? '' : 's'} available`
                  : 'Earn a spin every 3 logging days'}
              </ThemedText>
            </View>
            <View style={[styles.spinBadge, { backgroundColor: theme.warningSoft }]}>
              <Ionicons name="gift" size={14} color={theme.warning} />
              <ThemedText type="smallBold" style={{ color: theme.warning }}>
                {spins}
              </ThemedText>
            </View>
          </View>

          <View style={styles.wheelWrap}>
            <View
              style={[
                styles.pointer,
                { borderBottomColor: theme.danger },
              ]}
            />
            <View
              style={[
                styles.wheelOuter,
                { backgroundColor: theme.backgroundSelected, borderColor: theme.border },
              ]}>
              <Animated.View
                style={[
                  styles.wheelInner,
                  {
                    transform: [
                      {
                        rotate: rotation.interpolate({
                          inputRange: [0, 360],
                          outputRange: ['0deg', '360deg'],
                        }),
                      },
                    ],
                  },
                ]}>
                {WHEEL_PRIZES.map((prize, index) => {
                  const angle = ((index * SEGMENT) * Math.PI) / 180;
                  const x = Math.sin(angle) * CHIP_DISTANCE;
                  const y = -Math.cos(angle) * CHIP_DISTANCE;
                  return (
                    <View
                      key={prize.id}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: prize.color,
                          left: WHEEL_SIZE / 2 + x - CHIP_WIDTH / 2,
                          top: WHEEL_SIZE / 2 + y - CHIP_HEIGHT / 2,
                        },
                      ]}>
                      <ThemedText type="smallBold" style={styles.chipText}>
                        {prize.label}
                      </ThemedText>
                    </View>
                  );
                })}
                {WHEEL_PRIZES.map((_, index) => {
                  if (index >= WHEEL_PRIZES.length / 2) {
                    return null;
                  }
                  const boundary = (index + 0.5) * SEGMENT;
                  return (
                    <View
                      key={`line-${index}`}
                      style={[
                        styles.separator,
                        { backgroundColor: theme.border },
                        { transform: [{ rotate: `${boundary}deg` }] },
                      ]}
                    />
                  );
                })}
              </Animated.View>
              <View
                style={[
                  styles.hub,
                  { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                ]}>
                <Ionicons name="sparkles" size={22} color={theme.primary} />
              </View>
            </View>
          </View>

          {error ? (
            <View style={[styles.result, { backgroundColor: theme.dangerSoft }]}>
              <Ionicons name="alert-circle" size={20} color={theme.danger} />
              <ThemedText type="smallBold" style={[styles.grow, { color: theme.danger }]}>
                {error}
              </ThemedText>
            </View>
          ) : phase === 'won' && wonPrize ? (
            <View style={[styles.result, { backgroundColor: theme.successSoft }]}>
              <Ionicons name="trophy" size={20} color={theme.success} />
              <ThemedText type="smallBold" style={{ color: theme.success }}>
                You won {wonPrize.points} points!
              </ThemedText>
            </View>
          ) : (
            <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
              Points land in your balance as soon as you spin.
            </ThemedText>
          )}

          <View style={styles.actions}>
            {phase === 'won' ? (
              <Button title="Done" onPress={handleClose} style={styles.flex} />
            ) : (
              <>
                <Button
                  title="Spin now"
                  icon="play"
                  onPress={() => {
                    void handleSpin();
                  }}
                  loading={waiting}
                  disabled={spinDisabled}
                  style={styles.flex}
                />
                {!waiting ? (
                  <Button
                    title="Spin later"
                    variant="ghost"
                    onPress={handleLater}
                    style={styles.flex}
                  />
                ) : null}
              </>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
    gap: 2,
  },
  spinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  wheelWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 11,
    borderRightWidth: 11,
    borderTopWidth: 18,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    zIndex: 2,
    marginBottom: -6,
  },
  wheelOuter: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    borderRadius: WHEEL_SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  wheelInner: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    position: 'absolute',
  },
  chip: {
    position: 'absolute',
    width: CHIP_WIDTH,
    height: CHIP_HEIGHT,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    color: '#FFFFFF',
  },
  separator: {
    position: 'absolute',
    left: WHEEL_SIZE / 2 - 1,
    top: 0,
    width: 2,
    height: WHEEL_SIZE,
  },
  hub: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Radius.md,
    paddingVertical: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
