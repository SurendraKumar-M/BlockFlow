import { memo, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  type AnimatedRef,
} from 'react-native-reanimated';
import { BOARD_SIZE } from '@/game/engine';
import type { BlockColor, Board, Cell } from '@/game/engine';
import { colors, radius, shadows, spacing } from '@/theme';
import { GridCell } from './grid-cell';

export const BOARD_PADDING = spacing.sm;
export const BOARD_CELL_GAP = 3;
const MIN_CELL_SIZE = 18;
const SHAKE_EASING = Easing.bezier(0.23, 1, 0.32, 1);
const SHAKE_STEP_MS = 38;

export function computeBoardGeometry(size: number): {
  readonly cellSize: number;
  readonly boardSize: number;
} {
  const innerSize = size - BOARD_PADDING * 2 - BOARD_CELL_GAP * (BOARD_SIZE - 1);
  const cellSize = Math.max(MIN_CELL_SIZE, Math.floor(innerSize / BOARD_SIZE));
  const boardSize = cellSize * BOARD_SIZE + BOARD_CELL_GAP * (BOARD_SIZE - 1) + BOARD_PADDING * 2;
  return { cellSize, boardSize };
}

type GameBoardProps = {
  readonly board: Board;
  readonly preClearBoard?: Board | null;
  readonly size: number;
  readonly disabled: boolean;
  readonly clearedRows?: readonly number[];
  readonly clearedColumns?: readonly number[];
  readonly clearPulseId?: number;
  readonly invalidAttemptId?: number;
  readonly previewCells?: readonly Cell[];
  readonly previewColor?: BlockColor | null;
  readonly previewValid?: boolean;
  readonly boardRef?: AnimatedRef<Animated.View>;
  readonly onBoardLayout?: () => void;
  readonly onCellPress: (row: number, column: number) => void;
};

/**
 * Fixed 10×10 grid. Renders recessed wells, tactile placed blocks, synchronized drag ghost
 * previews, and temporary pre-clear row/column dissolve overlays without touching engine state.
 */
export const GameBoard = memo(function GameBoard({
  board,
  preClearBoard = null,
  size,
  disabled,
  clearedRows = [],
  clearedColumns = [],
  clearPulseId = 0,
  invalidAttemptId = 0,
  previewCells = [],
  previewColor = null,
  previewValid = false,
  boardRef,
  onBoardLayout,
  onCellPress,
}: GameBoardProps) {
  const reducedMotion = useReducedMotion();
  const shakeX = useSharedValue(0);
  const prevInvalidIdRef = useRef(invalidAttemptId);

  useEffect(() => {
    const previous = prevInvalidIdRef.current;
    prevInvalidIdRef.current = invalidAttemptId;
    if (invalidAttemptId > previous && invalidAttemptId > 0 && !reducedMotion) {
      shakeX.set(
        withSequence(
          withTiming(-6, { duration: SHAKE_STEP_MS, easing: SHAKE_EASING }),
          withTiming(6, { duration: SHAKE_STEP_MS, easing: SHAKE_EASING }),
          withTiming(-4, { duration: SHAKE_STEP_MS, easing: SHAKE_EASING }),
          withTiming(0, { duration: SHAKE_STEP_MS, easing: SHAKE_EASING }),
        ),
      );
    }
  }, [invalidAttemptId, reducedMotion, shakeX]);

  const boardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.get() }],
  }));

  const clearedRowSet = useMemo(() => new Set(clearedRows), [clearedRows]);
  const clearedColumnSet = useMemo(() => new Set(clearedColumns), [clearedColumns]);
  const previewCellKeySet = useMemo(
    () => new Set(previewCells.map((cell) => `${cell.row}:${cell.column}`)),
    [previewCells],
  );

  const { cellSize, boardSize } = computeBoardGeometry(size);

  return (
    <Animated.View
      ref={boardRef}
      accessibilityLabel="BlockFlow board"
      onLayout={onBoardLayout}
      style={[styles.board, { width: boardSize, height: boardSize }, boardAnimatedStyle]}
      testID="game-board"
    >
      {board.map((row, rowIndex) => {
        const rowCleared = clearedRowSet.has(rowIndex);
        return (
          <View key={rowIndex} style={styles.row}>
            {row.map((cell, columnIndex) => {
              const isClearing =
                clearPulseId > 0 && (rowCleared || clearedColumnSet.has(columnIndex));
              const displayColor =
                isClearing && preClearBoard
                  ? (preClearBoard[rowIndex]?.[columnIndex] ?? cell)
                  : cell;
              const isPreview = previewCellKeySet.has(`${rowIndex}:${columnIndex}`);

              return (
                <GridCell
                  key={columnIndex}
                  clearPulse={isClearing ? clearPulseId : 0}
                  color={displayColor}
                  column={columnIndex}
                  disabled={disabled}
                  onPress={onCellPress}
                  previewColor={isPreview ? previewColor : null}
                  previewMode={isPreview ? (previewValid ? 'valid' : 'invalid') : 'none'}
                  row={rowIndex}
                  size={cellSize}
                />
              );
            })}
          </View>
        );
      })}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  board: {
    backgroundColor: colors.boardSurface,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.boardOuterBorder,
    padding: BOARD_PADDING,
    gap: BOARD_CELL_GAP,
    alignSelf: 'center',
    boxShadow: shadows.board,
  },
  row: {
    flexDirection: 'row',
    gap: BOARD_CELL_GAP,
  },
});
