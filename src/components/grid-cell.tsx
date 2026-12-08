import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { BlockColor, BoardCell } from '@/game/engine';
import { colors, radius } from '@/theme';
import { BlockTile } from './block-tile';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const PLACE_DURATION_MS = 130;
const CLEAR_HIGHLIGHT_MS = 140;
const CLEAR_DISSOLVE_MS = 230;
const REDUCED_DURATION_MS = 120;

export type CellPreviewMode = 'none' | 'valid' | 'invalid';

type GridCellProps = {
  readonly row: number;
  readonly column: number;
  readonly color: BoardCell;
  readonly previewColor: BlockColor | null;
  readonly previewMode: CellPreviewMode;
  readonly size: number;
  readonly disabled: boolean;
  readonly clearPulse: number;
  readonly onPress: (row: number, column: number) => void;
};

/**
 * Single 10×10 board cell. Renders a recessed well, tactile BlockTile, ghost placement preview,
 * and UI-thread placement / two-stage line-clear dissolve animations without blocking state.
 */
export const GridCell = memo(function GridCell({
  row,
  column,
  color,
  previewColor,
  previewMode,
  size,
  disabled,
  clearPulse,
  onPress,
}: GridCellProps) {
  const filled = color !== null;
  const reducedMotion = useReducedMotion();

  const prevColorRef = useRef<BoardCell>(color);
  const prevClearPulseRef = useRef<number>(clearPulse);

  const tileScale = useSharedValue(1);
  const tileOpacity = useSharedValue(1);
  const glowOpacity = useSharedValue(0);

  useEffect(() => {
    const previousColor = prevColorRef.current;
    prevColorRef.current = color;

    if (previousColor === null && color !== null && clearPulse === 0) {
      tileOpacity.set(0.75);
      tileOpacity.set(withTiming(1, { duration: REDUCED_DURATION_MS, easing: EASE_OUT }));

      if (!reducedMotion) {
        tileScale.set(0.86);
        tileScale.set(withTiming(1, { duration: PLACE_DURATION_MS, easing: EASE_OUT }));
      } else {
        tileScale.set(1);
      }
    } else if (color === null && clearPulse === 0) {
      tileScale.set(1);
      tileOpacity.set(1);
      glowOpacity.set(0);
    }
  }, [clearPulse, color, glowOpacity, reducedMotion, tileOpacity, tileScale]);

  useEffect(() => {
    const previousPulse = prevClearPulseRef.current;
    prevClearPulseRef.current = clearPulse;

    if (clearPulse > previousPulse && clearPulse > 0) {
      if (reducedMotion) {
        glowOpacity.set(0.55);
        glowOpacity.set(withTiming(0, { duration: REDUCED_DURATION_MS, easing: EASE_OUT }));
        tileScale.set(1);
        tileOpacity.set(1);
        tileOpacity.set(withTiming(0, { duration: REDUCED_DURATION_MS, easing: EASE_OUT }));
      } else {
        glowOpacity.set(
          withSequence(
            withTiming(0.92, { duration: CLEAR_HIGHLIGHT_MS, easing: EASE_OUT }),
            withTiming(0, { duration: CLEAR_DISSOLVE_MS, easing: EASE_OUT }),
          ),
        );
        tileScale.set(
          withSequence(
            withTiming(1.07, { duration: CLEAR_HIGHLIGHT_MS, easing: EASE_OUT }),
            withTiming(0.42, { duration: CLEAR_DISSOLVE_MS, easing: EASE_IN_OUT }),
          ),
        );
        tileOpacity.set(
          withSequence(
            withTiming(1, { duration: CLEAR_HIGHLIGHT_MS }),
            withTiming(0, { duration: CLEAR_DISSOLVE_MS, easing: EASE_OUT }),
          ),
        );
      }
    } else if (clearPulse === 0 && previousPulse > 0) {
      glowOpacity.set(0);
      tileScale.set(1);
      tileOpacity.set(1);
    }
  }, [clearPulse, glowOpacity, reducedMotion, tileOpacity, tileScale]);

  const tileAnimatedStyle = useAnimatedStyle(() => ({
    opacity: tileOpacity.get(),
    transform: [{ scale: tileScale.get() }],
  }));

  const glowAnimatedStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.get(),
  }));

  const showPreview = previewMode !== 'none' && previewColor !== null;

  return (
    <Pressable
      accessibilityLabel={`Row ${row + 1}, column ${column + 1}, ${filled ? 'filled' : 'empty'}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onPress(row, column)}
      testID={`game-cell-${row}-${column}`}
      style={({ pressed }) => [
        styles.well,
        {
          width: size,
          height: size,
        },
        pressed && !filled && styles.pressed,
      ]}
    >
      <View style={styles.recessShadow} />

      {filled ? (
        <Animated.View pointerEvents="none" style={[styles.layer, tileAnimatedStyle]}>
          <BlockTile color={color} size={size} />
        </Animated.View>
      ) : null}

      {showPreview ? (
        <View
          pointerEvents="none"
          style={styles.layer}
          testID={
            previewMode === 'valid'
              ? `game-preview-valid-${row}-${column}`
              : `game-preview-invalid-${row}-${column}`
          }
        >
          <BlockTile
            color={previewColor}
            size={size}
            variant={previewMode === 'valid' ? 'valid-preview' : 'invalid-preview'}
          />
        </View>
      ) : null}

      <Animated.View pointerEvents="none" style={[styles.clearGlow, glowAnimatedStyle]} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  well: {
    borderRadius: radius.cell,
    borderCurve: 'continuous',
    backgroundColor: colors.cellEmpty,
    borderWidth: 1,
    borderColor: colors.cellEmptyBorder,
    overflow: 'hidden',
  },
  recessShadow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: colors.cellEmptyRecess,
  },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  clearGlow: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.clearGlowFill,
    borderWidth: 1.5,
    borderColor: colors.clearGlowBorder,
    borderRadius: radius.cell,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.94 }],
  },
});
