import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, shadows, spacing, typography } from '@/theme';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

type GameHeaderProps = {
  readonly score: number;
  readonly onPause: () => void;
  readonly pauseDisabled?: boolean;
};

/** Score hierarchy with synchronized pop transition plus the pause control. */
export function GameHeader({ score, onPause, pauseDisabled = false }: GameHeaderProps) {
  const reducedMotion = useReducedMotion();
  const prevScoreRef = useRef(score);
  const scoreScale = useSharedValue(1);

  useEffect(() => {
    const previousScore = prevScoreRef.current;
    prevScoreRef.current = score;

    if (score > previousScore && !reducedMotion) {
      scoreScale.set(
        withSequence(
          withTiming(1.1, { duration: 120, easing: EASE_OUT }),
          withTiming(1, { duration: 180, easing: EASE_OUT }),
        ),
      );
    }
  }, [reducedMotion, score, scoreScale]);

  const scoreAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scoreScale.get() }],
  }));

  return (
    <View style={styles.header}>
      <View style={styles.scoreCard}>
        <Text style={typography.caption}>SCORE</Text>
        <Animated.Text
          selectable
          style={[typography.score, styles.scoreValue, scoreAnimatedStyle]}
          testID="game-score"
        >
          {score}
        </Animated.Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pause game"
        accessibilityState={{ disabled: pauseDisabled }}
        disabled={pauseDisabled}
        onPress={onPause}
        testID="game-pause-button"
        style={({ pressed }) => [styles.pauseButton, pressed && styles.pressed]}
      >
        <View style={styles.pauseIcon} importantForAccessibility="no-hide-descendants">
          <View style={styles.pauseBar} />
          <View style={styles.pauseBar} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  scoreCard: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 128,
    boxShadow: shadows.traySlot,
  },
  scoreValue: {
    lineHeight: 42,
  },
  pauseButton: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.traySlot,
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 5,
  },
  pauseBar: {
    width: 5,
    height: 18,
    borderRadius: 3,
    backgroundColor: colors.textPrimary,
  },
});
