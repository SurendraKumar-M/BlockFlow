import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { AppState, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BOARD_COLUMNS, BOARD_ROWS } from '@/game/engine';
import type { Cell, Piece, PlacementRejectionReason, PlacementResult } from '@/game/engine';
import {
  selectBoard,
  selectGame,
  selectScore,
  selectStatus,
  selectTray,
} from '@/game/state/game-store';
import {
  gameStore,
  notifyButtonPress,
  notifyPieceSelect,
  placePieceAt,
  setHapticsEnabled,
  setSoundEnabled,
  startNewGame,
} from '@/game/state/game-store-instance';
import { useGameStore } from '@/hooks/use-game-store';
import { usePersistence } from '@/hooks/use-persistence';
import { FloatingDragPiece } from '@/components/floating-drag-piece';
import {
  BOARD_CELL_GAP,
  BOARD_PADDING,
  GameBoard,
  computeBoardGeometry,
} from '@/components/game-board';
import { GameHeader } from '@/components/game-header';
import { GameOverModal } from '@/components/game-over-modal';
import { PauseModal } from '@/components/pause-modal';
import {
  PieceTray,
  TRAY_PREVIEW_CELL_SIZE,
  animateReturnToTray,
  type DragEndPayload,
  type DragSharedState,
} from '@/components/piece-tray';
import { colors, spacing, typography } from '@/theme';
import {
  beginDrag,
  cancelDrag,
  commitDragDrop,
  createIdleDragState,
  createLineClearPresentation,
  shouldCancelLineClearTransition,
  updateDragTarget,
  type DragSessionState,
  type LineClearPresentation,
} from '@/utils';

type GameMessage = {
  readonly id: number;
  readonly tone: 'error' | 'success';
  readonly text: string;
};

const MAX_BOARD_SIZE = 440;
const BOARD_HEIGHT_RATIO = 0.46;
/** Space reserved for system bars, header, two-line instructions, message row, tray, and padding. */
const VERTICAL_CHROME_ALLOWANCE = 384;
const INSTRUCTION_TWO_LINE_HEIGHT = (typography.bodyStrong.lineHeight ?? 24) * 2;
const MESSAGE_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** Maps typed engine rejections to short, player-facing copy. */
function rejectionMessage(reason: PlacementRejectionReason): string {
  switch (reason) {
    case 'out-of-bounds':
      return 'That block would hang off the board.';
    case 'occupied':
      return 'Those cells are already filled.';
    case 'piece-not-in-tray':
      return 'That block is no longer available.';
    case 'game-not-playing':
      return 'This game has already ended.';
  }
}

export default function GameScreen() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const board = useGameStore(selectBoard);
  const tray = useGameStore(selectTray);
  const score = useGameStore(selectScore);
  const status = useGameStore(selectStatus);
  const { settings } = usePersistence();

  const overlayRef = useAnimatedRef<Animated.View>();
  const boardRef = useAnimatedRef<Animated.View>();
  const floatX = useSharedValue(0);
  const floatY = useSharedValue(0);
  const floatScale = useSharedValue(1);
  const floatOpacity = useSharedValue(0);
  const messageScale = useSharedValue(1);

  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [dragSession, setDragSession] = useState<DragSessionState>(createIdleDragState);
  const [paused, setPaused] = useState(false);
  const [isAppActive, setIsAppActive] = useState(AppState.currentState === 'active');
  const [message, setMessage] = useState<GameMessage | null>(null);
  const [clearPresentation, setClearPresentation] = useState<LineClearPresentation | null>(null);
  const [invalidAttemptId, setInvalidAttemptId] = useState(0);

  const dragSessionRef = useRef<DragSessionState>(createIdleDragState());
  const clearCounterRef = useRef(0);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messageCounterRef = useRef(0);

  const gameOver = status === 'gameOver';
  const activeClearPresentation = shouldCancelLineClearTransition({
    paused,
    status,
    isAppActive,
  })
    ? null
    : clearPresentation;
  const isTransitioningClear = activeClearPresentation !== null;
  const interactionDisabled = paused || gameOver || isTransitioningClear;

  const boardSize = useMemo(() => {
    const widthLimit = width - spacing.md * 2;
    const heightLimit = Math.min(height * BOARD_HEIGHT_RATIO, height - VERTICAL_CHROME_ALLOWANCE);
    return Math.max(200, Math.floor(Math.min(widthLimit, heightLimit, MAX_BOARD_SIZE)));
  }, [height, width]);

  const { cellSize: boardCellSize } = useMemo(() => computeBoardGeometry(boardSize), [boardSize]);
  const liftOffsetY = Math.round(boardCellSize * 1.45);
  const trayTargetScale = boardCellSize > 0 ? TRAY_PREVIEW_CELL_SIZE / boardCellSize : 0.6;

  const dragShared = useMemo<DragSharedState>(
    () => ({
      boardRef,
      overlayRef,
      floatX,
      floatY,
      floatScale,
      floatOpacity,
      boardPadding: BOARD_PADDING,
      boardCellSize,
      boardCellGap: BOARD_CELL_GAP,
      boardRows: BOARD_ROWS,
      boardColumns: BOARD_COLUMNS,
      liftOffsetY,
    }),
    [boardCellSize, boardRef, floatOpacity, floatScale, floatX, floatY, liftOffsetY, overlayRef],
  );

  const stopClearTransition = useCallback(() => {
    if (clearTimerRef.current !== null) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    setClearPresentation(null);
  }, []);

  const resetActiveDragImmediately = useCallback(() => {
    floatOpacity.set(0);
    const next = cancelDrag(dragSessionRef.current);
    dragSessionRef.current = next;
    setDragSession(createIdleDragState());
  }, [floatOpacity]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const nextActive = nextState === 'active';
      setIsAppActive(nextActive);
      if (!nextActive) {
        stopClearTransition();
        resetActiveDragImmediately();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [resetActiveDragImmediately, stopClearTransition]);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        clearTimeout(clearTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!message || reducedMotion) {
      messageScale.set(1);
      return;
    }
    messageScale.set(
      withSequence(
        withTiming(1.06, { duration: 110, easing: MESSAGE_EASE_OUT }),
        withTiming(1, { duration: 170, easing: MESSAGE_EASE_OUT }),
      ),
    );
  }, [message, messageScale, reducedMotion]);

  const messageAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: messageScale.get() }],
  }));

  const applyPlacement = useCallback(
    (piece: Piece, origin: Cell): PlacementResult => {
      const boardBeforePlacement = selectBoard(gameStore.getState());
      const result = placePieceAt(piece.instanceId, origin);

      if (!result.ok) {
        setInvalidAttemptId((current) => current + 1);
        messageCounterRef.current += 1;
        setMessage({
          id: messageCounterRef.current,
          tone: 'error',
          text: rejectionMessage(result.reason),
        });
        return result;
      }

      setSelectedPieceId(null);
      const lineCount = result.clearedRows.length + result.clearedColumns.length;
      if (lineCount > 0) {
        if (clearTimerRef.current !== null) {
          clearTimeout(clearTimerRef.current);
        }
        clearCounterRef.current += 1;
        const nextPresentation = createLineClearPresentation({
          id: clearCounterRef.current,
          boardBeforePlacement,
          placedPiece: piece,
          origin,
          clearedRows: result.clearedRows,
          clearedColumns: result.clearedColumns,
          pointsGained: result.pointsGained,
          reducedMotion,
        });
        if (nextPresentation) {
          setClearPresentation(nextPresentation);
          clearTimerRef.current = setTimeout(() => {
            clearTimerRef.current = null;
            setClearPresentation(null);
          }, nextPresentation.durationMs);
        }
      }

      messageCounterRef.current += 1;
      setMessage({
        id: messageCounterRef.current,
        tone: 'success',
        text:
          lineCount > 0
            ? `Cleared ${lineCount} ${lineCount === 1 ? 'line' : 'lines'} · +${result.pointsGained}`
            : `+${result.pointsGained}`,
      });
      return result;
    },
    [reducedMotion],
  );

  const handleSelectPiece = useCallback(
    (pieceId: string) => {
      if (interactionDisabled) {
        return;
      }
      notifyPieceSelect();
      setSelectedPieceId((current) => (current === pieceId ? null : pieceId));
      setMessage(null);
    },
    [interactionDisabled],
  );

  const handleCellPress = useCallback(
    (row: number, column: number) => {
      if (!selectedPieceId || interactionDisabled) {
        return;
      }
      const piece = tray.find((candidate) => candidate.instanceId === selectedPieceId);
      if (!piece) {
        return;
      }
      applyPlacement(piece, { row, column });
    },
    [applyPlacement, interactionDisabled, selectedPieceId, tray],
  );

  const handleDragStart = useCallback(
    (piece: Piece, row: number, column: number, overBoard: boolean) => {
      if (interactionDisabled) {
        floatOpacity.set(0);
        return;
      }
      notifyPieceSelect();
      setSelectedPieceId(null);
      setMessage(null);
      const started = beginDrag(createIdleDragState(), piece);
      const updated = updateDragTarget(started, selectGame(gameStore.getState()), {
        overBoard,
        origin: { row, column },
      });
      dragSessionRef.current = updated;
      setDragSession(updated);
    },
    [floatOpacity, interactionDisabled],
  );

  const handleDragMove = useCallback((row: number, column: number, overBoard: boolean) => {
    const current = dragSessionRef.current;
    if (!current.piece || current.dropCommitted) {
      return;
    }
    const updated = updateDragTarget(current, selectGame(gameStore.getState()), {
      overBoard,
      origin: { row, column },
    });
    dragSessionRef.current = updated;
    setDragSession(updated);
  }, []);

  const handleDragCancel = useCallback(
    (returnX: number, returnY: number) => {
      const cancelled = cancelDrag(dragSessionRef.current);
      dragSessionRef.current = cancelled;
      setDragSession(cancelled);

      animateReturnToTray({
        floatX,
        floatY,
        floatScale,
        floatOpacity,
        returnX,
        returnY,
        targetScale: trayTargetScale,
        reducedMotion,
        onFinish: () => {
          const idle = createIdleDragState();
          dragSessionRef.current = idle;
          setDragSession(idle);
        },
      });
    },
    [floatOpacity, floatScale, floatX, floatY, reducedMotion, trayTargetScale],
  );

  const handleDragEnd = useCallback(
    (payload: DragEndPayload) => {
      const current = dragSessionRef.current;
      if (!current.piece || current.dropCommitted) {
        return;
      }

      if (payload.canceled) {
        handleDragCancel(payload.returnX, payload.returnY);
        return;
      }

      const targetSession = updateDragTarget(current, selectGame(gameStore.getState()), {
        overBoard: payload.overBoard,
        origin: { row: payload.row, column: payload.column },
      });

      const pieceToPlace = targetSession.piece;
      const outcome = commitDragDrop(targetSession, (_pieceId, origin) => {
        if (!pieceToPlace) {
          return { ok: false, reason: 'piece-not-in-tray' };
        }
        return applyPlacement(pieceToPlace, origin);
      });

      if (outcome.placementResult?.ok) {
        floatOpacity.set(0);
        const idle = createIdleDragState();
        dragSessionRef.current = idle;
        setDragSession(idle);
        return;
      }

      dragSessionRef.current = outcome.nextState;
      setDragSession(outcome.nextState);

      animateReturnToTray({
        floatX,
        floatY,
        floatScale,
        floatOpacity,
        returnX: payload.returnX,
        returnY: payload.returnY,
        targetScale: trayTargetScale,
        reducedMotion,
        onFinish: () => {
          const idle = createIdleDragState();
          dragSessionRef.current = idle;
          setDragSession(idle);
        },
      });
    },
    [
      applyPlacement,
      floatOpacity,
      floatScale,
      floatX,
      floatY,
      handleDragCancel,
      reducedMotion,
      trayTargetScale,
    ],
  );

  const handleOpenPause = useCallback(() => {
    notifyButtonPress();
    resetActiveDragImmediately();
    stopClearTransition();
    setPaused(true);
  }, [resetActiveDragImmediately, stopClearTransition]);

  const handleResume = useCallback(() => {
    notifyButtonPress();
    setPaused(false);
  }, []);

  const handleNewGame = useCallback(() => {
    notifyButtonPress();
    resetActiveDragImmediately();
    stopClearTransition();
    setSelectedPieceId(null);
    setMessage(null);
    setInvalidAttemptId(0);
    setPaused(false);
    void startNewGame();
  }, [resetActiveDragImmediately, stopClearTransition]);

  const handleLeaveGame = useCallback(() => {
    notifyButtonPress();
    resetActiveDragImmediately();
    stopClearTransition();
    setPaused(false);
    setSelectedPieceId(null);
    setMessage(null);
    router.replace('/');
  }, [resetActiveDragImmediately, router, stopClearTransition]);

  const instruction = dragSession.piece
    ? dragSession.phase === 'dragging-valid'
      ? 'Release to place the block.'
      : dragSession.phase === 'dragging-invalid'
        ? 'Move onto open board cells.'
        : 'Drag the block over the board.'
    : selectedPieceId
      ? "Tap a cell to place the block's top-left corner there."
      : 'Drag a block onto the board (or tap to place).';

  const draggingPieceId = dragSession.piece ? dragSession.piece.instanceId : null;

  return (
    <SafeAreaView style={styles.screen} testID="game-screen">
      <Animated.View ref={overlayRef} collapsable={false} style={styles.container}>
        <GameHeader onPause={handleOpenPause} pauseDisabled={gameOver} score={score} />

        <View style={styles.playArea}>
          <View style={styles.instructions}>
            <Text style={[typography.bodyStrong, styles.instructionText]}>{instruction}</Text>
            <Text style={[typography.caption, styles.instructionHint]}>
              COMPLETE A FULL ROW OR COLUMN TO CLEAR IT
            </Text>
          </View>

          <GameBoard
            board={board}
            boardRef={boardRef}
            clearedColumns={activeClearPresentation?.clearedColumns ?? []}
            clearedRows={activeClearPresentation?.clearedRows ?? []}
            clearPulseId={activeClearPresentation?.id ?? 0}
            disabled={interactionDisabled}
            invalidAttemptId={invalidAttemptId}
            onCellPress={handleCellPress}
            preClearBoard={activeClearPresentation?.preClearBoard ?? null}
            previewCells={dragSession.previewCells}
            previewColor={dragSession.piece?.color ?? null}
            previewValid={dragSession.isValidCandidate}
            size={boardSize}
          />

          <View accessibilityLiveRegion="polite" style={styles.messageArea}>
            {message ? (
              <Animated.Text
                style={[
                  typography.label,
                  styles.message,
                  message.tone === 'error' ? styles.error : styles.success,
                  messageAnimatedStyle,
                ]}
                testID="game-message"
              >
                {message.text}
              </Animated.Text>
            ) : (
              <Text style={[typography.label, styles.idleMessage]}>Blocks cannot be rotated.</Text>
            )}
          </View>

          <PieceTray
            disabled={interactionDisabled}
            draggingPieceId={draggingPieceId}
            dragShared={dragShared}
            onDragCancel={handleDragCancel}
            onDragEnd={handleDragEnd}
            onDragMove={handleDragMove}
            onDragStart={handleDragStart}
            onSelect={handleSelectPiece}
            selectedPieceId={selectedPieceId}
            tray={tray}
          />
        </View>

        <FloatingDragPiece
          cellGap={BOARD_CELL_GAP}
          cellSize={boardCellSize}
          floatOpacity={floatOpacity}
          floatScale={floatScale}
          floatX={floatX}
          floatY={floatY}
          piece={dragSession.piece}
        />
      </Animated.View>

      <PauseModal
        hapticsEnabled={settings.hapticsEnabled}
        onHome={handleLeaveGame}
        onNewGame={handleNewGame}
        onResume={handleResume}
        onToggleHaptics={(next) => {
          void setHapticsEnabled(next);
        }}
        onToggleSound={(next) => {
          void setSoundEnabled(next);
        }}
        soundEnabled={settings.soundEnabled}
        visible={paused && !gameOver}
      />
      <GameOverModal
        onHome={handleLeaveGame}
        onPlayAgain={handleNewGame}
        score={score}
        visible={gameOver}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  playArea: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  instructions: {
    gap: spacing.xs,
    alignItems: 'center',
  },
  instructionText: {
    textAlign: 'center',
    minHeight: INSTRUCTION_TWO_LINE_HEIGHT,
  },
  instructionHint: {
    textAlign: 'center',
  },
  messageArea: {
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    textAlign: 'center',
  },
  error: {
    color: colors.danger,
  },
  success: {
    color: colors.success,
  },
  idleMessage: {
    color: colors.textMuted,
  },
});
