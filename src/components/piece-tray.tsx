import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cubicBezier,
  measure,
  useAnimatedRef,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { TRAY_SIZE } from '@/game/engine';
import type { Piece } from '@/game/engine';
import { colors, radius, shadows, spacing } from '@/theme';
import {
  computeFloatingPieceTopLeft,
  getPieceGridSpan,
  getRenderedPieceSize,
  mapPieceOriginToBoard,
  scaleGrabOffset,
  type BoardMetrics,
} from '@/utils';
import { PiecePreview } from './piece-preview';

export const TRAY_PREVIEW_CELL_SIZE = 16;
export const TRAY_PREVIEW_GAP = 3;
const TRAY_TRANSITION_EASING = cubicBezier(0.23, 1, 0.32, 1);

export type DragEndPayload = {
  readonly row: number;
  readonly column: number;
  readonly overBoard: boolean;
  readonly canceled: boolean;
  readonly returnX: number;
  readonly returnY: number;
};

export type DragSharedState = {
  readonly boardRef: AnimatedRef<Animated.View>;
  readonly overlayRef: AnimatedRef<Animated.View>;
  readonly floatX: SharedValue<number>;
  readonly floatY: SharedValue<number>;
  readonly floatScale: SharedValue<number>;
  readonly floatOpacity: SharedValue<number>;
  readonly boardPadding: number;
  readonly boardCellSize: number;
  readonly boardCellGap: number;
  readonly boardRows: number;
  readonly boardColumns: number;
  readonly liftOffsetY: number;
};

type PieceTrayProps = {
  readonly tray: readonly Piece[];
  readonly selectedPieceId: string | null;
  readonly draggingPieceId: string | null;
  readonly disabled: boolean;
  readonly dragShared: DragSharedState;
  readonly onSelect: (pieceId: string) => void;
  readonly onDragStart: (piece: Piece, row: number, column: number, overBoard: boolean) => void;
  readonly onDragMove: (row: number, column: number, overBoard: boolean) => void;
  readonly onDragEnd: (payload: DragEndPayload) => void;
  readonly onDragCancel: (returnX: number, returnY: number) => void;
};

type DraggableTraySlotProps = {
  readonly index: number;
  readonly piece: Piece;
  readonly selected: boolean;
  readonly isDragging: boolean;
  readonly disabled: boolean;
  readonly dragShared: DragSharedState;
  readonly onSelect: (pieceId: string) => void;
  readonly onDragStart: (piece: Piece, row: number, column: number, overBoard: boolean) => void;
  readonly onDragMove: (row: number, column: number, overBoard: boolean) => void;
  readonly onDragEnd: (payload: DragEndPayload) => void;
  readonly onDragCancel: (returnX: number, returnY: number) => void;
};

function DraggableTraySlot({
  index,
  piece,
  selected,
  isDragging,
  disabled,
  dragShared,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}: DraggableTraySlotProps) {
  const reducedMotion = useReducedMotion();
  const previewRef = useAnimatedRef<Animated.View>();
  const [pressed, setPressed] = useState(false);

  const span = getPieceGridSpan(piece);
  const floatingSize = getRenderedPieceSize(
    span,
    dragShared.boardCellSize,
    dragShared.boardCellGap,
  );
  const pickupScale =
    dragShared.boardCellSize > 0 ? TRAY_PREVIEW_CELL_SIZE / dragShared.boardCellSize : 0.6;

  const beginTouchX = useSharedValue(0);
  const beginTouchY = useSharedValue(0);
  const grabOffsetX = useSharedValue(floatingSize.width / 2);
  const grabOffsetY = useSharedValue(floatingSize.height / 2);
  const overlayPageX = useSharedValue(0);
  const overlayPageY = useSharedValue(0);
  const returnLocalX = useSharedValue(0);
  const returnLocalY = useSharedValue(0);
  const boardMetricsX = useSharedValue(0);
  const boardMetricsY = useSharedValue(0);
  const lastRow = useSharedValue(Number.NaN);
  const lastCol = useSharedValue(Number.NaN);
  const lastOverBoard = useSharedValue(false);
  const dragActive = useSharedValue(false);
  const dropHandled = useSharedValue(false);

  const panGesture = usePanGesture({
    minDistance: 8,
    maxPointers: 1,
    enabled: !disabled,
    onBegin: (event) => {
      'worklet';
      beginTouchX.set(event.absoluteX);
      beginTouchY.set(event.absoluteY);
      dragActive.set(false);
      dropHandled.set(false);
      scheduleOnRN(setPressed, true);
    },
    onActivate: (event) => {
      'worklet';
      const measuredPreview = measure(previewRef);
      const measuredBoard = measure(dragShared.boardRef);
      const measuredOverlay = measure(dragShared.overlayRef);

      const overlayX = measuredOverlay ? measuredOverlay.pageX : 0;
      const overlayY = measuredOverlay ? measuredOverlay.pageY : 0;
      overlayPageX.set(overlayX);
      overlayPageY.set(overlayY);

      const bX = measuredBoard ? measuredBoard.pageX : 0;
      const bY = measuredBoard ? measuredBoard.pageY : 0;
      boardMetricsX.set(bX);
      boardMetricsY.set(bY);

      let nextGrabX = floatingSize.width / 2;
      let nextGrabY = floatingSize.height / 2;
      let nextReturnX = event.absoluteX - floatingSize.width / 2 - overlayX;
      let nextReturnY = event.absoluteY - floatingSize.height / 2 - overlayY;

      if (measuredPreview && measuredPreview.width > 0 && measuredPreview.height > 0) {
        const scaled = scaleGrabOffset(
          {
            x: beginTouchX.get() - measuredPreview.pageX,
            y: beginTouchY.get() - measuredPreview.pageY,
          },
          { width: measuredPreview.width, height: measuredPreview.height },
          floatingSize,
        );
        nextGrabX = scaled.x;
        nextGrabY = scaled.y;
        nextReturnX =
          measuredPreview.pageX + measuredPreview.width / 2 - floatingSize.width / 2 - overlayX;
        nextReturnY =
          measuredPreview.pageY + measuredPreview.height / 2 - floatingSize.height / 2 - overlayY;
      }

      grabOffsetX.set(nextGrabX);
      grabOffsetY.set(nextGrabY);
      returnLocalX.set(nextReturnX);
      returnLocalY.set(nextReturnY);

      const topLeft = computeFloatingPieceTopLeft(
        { x: event.absoluteX, y: event.absoluteY },
        { x: nextGrabX, y: nextGrabY },
        dragShared.liftOffsetY,
      );

      dragShared.floatX.set(topLeft.x - overlayX);
      dragShared.floatY.set(topLeft.y - overlayY);
      dragShared.floatOpacity.set(1);
      if (reducedMotion) {
        dragShared.floatScale.set(1);
      } else {
        dragShared.floatScale.set(pickupScale);
        dragShared.floatScale.set(
          withSpring(1, { duration: 160, dampingRatio: 0.85, overshootClamping: true }),
        );
      }

      const metrics: BoardMetrics = {
        x: bX,
        y: bY,
        paddingLeft: dragShared.boardPadding,
        paddingTop: dragShared.boardPadding,
        cellWidth: dragShared.boardCellSize,
        cellHeight: dragShared.boardCellSize,
        gapX: dragShared.boardCellGap,
        gapY: dragShared.boardCellGap,
        rows: dragShared.boardRows,
        columns: dragShared.boardColumns,
      };
      const mapped = mapPieceOriginToBoard(metrics, topLeft, span);

      lastRow.set(mapped.row);
      lastCol.set(mapped.column);
      lastOverBoard.set(mapped.overBoard);
      dragActive.set(true);
      scheduleOnRN(setPressed, false);
      scheduleOnRN(onDragStart, piece, mapped.row, mapped.column, mapped.overBoard);
    },
    onUpdate: (event) => {
      'worklet';
      if (!dragActive.get()) {
        return;
      }

      const topLeft = computeFloatingPieceTopLeft(
        { x: event.absoluteX, y: event.absoluteY },
        { x: grabOffsetX.get(), y: grabOffsetY.get() },
        dragShared.liftOffsetY,
      );

      dragShared.floatX.set(topLeft.x - overlayPageX.get());
      dragShared.floatY.set(topLeft.y - overlayPageY.get());

      const metrics: BoardMetrics = {
        x: boardMetricsX.get(),
        y: boardMetricsY.get(),
        paddingLeft: dragShared.boardPadding,
        paddingTop: dragShared.boardPadding,
        cellWidth: dragShared.boardCellSize,
        cellHeight: dragShared.boardCellSize,
        gapX: dragShared.boardCellGap,
        gapY: dragShared.boardCellGap,
        rows: dragShared.boardRows,
        columns: dragShared.boardColumns,
      };
      const mapped = mapPieceOriginToBoard(metrics, topLeft, span);

      if (
        mapped.row !== lastRow.get() ||
        mapped.column !== lastCol.get() ||
        mapped.overBoard !== lastOverBoard.get()
      ) {
        lastRow.set(mapped.row);
        lastCol.set(mapped.column);
        lastOverBoard.set(mapped.overBoard);
        scheduleOnRN(onDragMove, mapped.row, mapped.column, mapped.overBoard);
      }
    },
    onDeactivate: (event) => {
      'worklet';
      scheduleOnRN(setPressed, false);
      if (!dragActive.get() || dropHandled.get()) {
        return;
      }
      dropHandled.set(true);
      dragActive.set(false);

      const topLeft = computeFloatingPieceTopLeft(
        { x: event.absoluteX, y: event.absoluteY },
        { x: grabOffsetX.get(), y: grabOffsetY.get() },
        dragShared.liftOffsetY,
      );
      const metrics: BoardMetrics = {
        x: boardMetricsX.get(),
        y: boardMetricsY.get(),
        paddingLeft: dragShared.boardPadding,
        paddingTop: dragShared.boardPadding,
        cellWidth: dragShared.boardCellSize,
        cellHeight: dragShared.boardCellSize,
        gapX: dragShared.boardCellGap,
        gapY: dragShared.boardCellGap,
        rows: dragShared.boardRows,
        columns: dragShared.boardColumns,
      };
      const mapped = mapPieceOriginToBoard(metrics, topLeft, span);

      scheduleOnRN(onDragEnd, {
        row: mapped.row,
        column: mapped.column,
        overBoard: mapped.overBoard,
        canceled: event.canceled,
        returnX: returnLocalX.get(),
        returnY: returnLocalY.get(),
      });
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(setPressed, false);
      if (dragActive.get() && !dropHandled.get()) {
        dropHandled.set(true);
        dragActive.set(false);
        scheduleOnRN(onDragCancel, returnLocalX.get(), returnLocalY.get());
      }
    },
  });

  const tapGesture = useTapGesture({
    enabled: !disabled,
    maxDistance: 10,
    onDeactivate: (event) => {
      'worklet';
      if (!event.canceled) {
        scheduleOnRN(onSelect, piece.instanceId);
      }
    },
  });

  const gesture = useExclusiveGestures(panGesture, tapGesture);

  return (
    <View style={styles.slotWrapper} testID={`game-piece-slot-${index}`}>
      <GestureDetector gesture={gesture}>
        <Animated.View
          accessible
          accessibilityHint="Drag onto the board to place, or double tap to select for tap placement"
          accessibilityLabel={`Block ${index + 1}, ${piece.shapeId.replace(/-/g, ' ')}`}
          accessibilityRole="button"
          accessibilityState={{ disabled, selected }}
          testID={`game-piece-${piece.instanceId}`}
          style={[
            styles.slot,
            selected && styles.selected,
            pressed && !disabled && !isDragging && styles.pressed,
            {
              transform: [{ scale: selected && !isDragging && !reducedMotion ? 1.03 : 1 }],
              transitionProperty: ['transform', 'borderColor', 'backgroundColor'],
              transitionDuration: reducedMotion ? 0 : 120,
              transitionTimingFunction: TRAY_TRANSITION_EASING,
            },
          ]}
        >
          <Animated.View
            ref={previewRef}
            collapsable={false}
            style={[
              styles.previewHost,
              {
                opacity: isDragging ? 0.16 : 1,
                transform: [{ scale: isDragging ? 0.94 : 1 }],
              },
            ]}
          >
            <PiecePreview cellSize={TRAY_PREVIEW_CELL_SIZE} gap={TRAY_PREVIEW_GAP} piece={piece} />
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** Three tray slots with primary drag-and-drop gestures and an accessible tap-to-select fallback. */
export function PieceTray({
  tray,
  selectedPieceId,
  draggingPieceId,
  disabled,
  dragShared,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}: PieceTrayProps) {
  return (
    <View accessibilityLabel="Piece tray" style={styles.trayContainer}>
      <View style={styles.tray}>
        {Array.from({ length: TRAY_SIZE }, (_, index) => {
          const piece = tray[index];

          if (!piece) {
            return (
              <View
                key={`empty-${index}`}
                accessibilityLabel={`Slot ${index + 1}, empty`}
                style={[styles.slot, styles.emptySlot]}
                testID={`game-piece-slot-${index}`}
              >
                <View style={styles.emptyDot} />
              </View>
            );
          }

          return (
            <DraggableTraySlot
              key={piece.instanceId}
              disabled={disabled}
              dragShared={dragShared}
              index={index}
              isDragging={draggingPieceId === piece.instanceId}
              onDragCancel={onDragCancel}
              onDragEnd={onDragEnd}
              onDragMove={onDragMove}
              onDragStart={onDragStart}
              onSelect={onSelect}
              piece={piece}
              selected={piece.instanceId === selectedPieceId}
            />
          );
        })}
      </View>
    </View>
  );
}

export function animateReturnToTray(params: {
  readonly floatX: SharedValue<number>;
  readonly floatY: SharedValue<number>;
  readonly floatScale: SharedValue<number>;
  readonly floatOpacity: SharedValue<number>;
  readonly returnX: number;
  readonly returnY: number;
  readonly targetScale: number;
  readonly reducedMotion: boolean;
  readonly onFinish: () => void;
}): void {
  const {
    floatX,
    floatY,
    floatScale,
    floatOpacity,
    returnX,
    returnY,
    targetScale,
    reducedMotion,
    onFinish,
  } = params;

  if (reducedMotion) {
    floatOpacity.set(
      withTiming(0, { duration: 110 }, (finished) => {
        if (finished) {
          scheduleOnRN(onFinish);
        }
      }),
    );
    return;
  }

  floatX.set(withSpring(returnX, { duration: 240, dampingRatio: 0.85 }));
  floatY.set(withSpring(returnY, { duration: 240, dampingRatio: 0.85 }));
  floatScale.set(withTiming(targetScale, { duration: 200 }));
  floatOpacity.set(
    withTiming(0, { duration: 210 }, (finished) => {
      if (finished) {
        scheduleOnRN(onFinish);
      }
    }),
  );
}

const styles = StyleSheet.create({
  trayContainer: {
    width: '100%',
    backgroundColor: colors.traySurface,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xs + 2,
  },
  tray: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    width: '100%',
  },
  slotWrapper: {
    flex: 1,
  },
  slot: {
    minHeight: 88,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.traySlot,
  },
  emptySlot: {
    flex: 1,
    backgroundColor: colors.backgroundElevated,
    borderColor: colors.cellEmptyBorder,
    borderStyle: 'dashed',
    opacity: 0.55,
    boxShadow: 'none',
  },
  emptyDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.cellEmptyBorder,
  },
  selected: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceRaised,
  },
  pressed: {
    opacity: 0.84,
  },
  previewHost: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
