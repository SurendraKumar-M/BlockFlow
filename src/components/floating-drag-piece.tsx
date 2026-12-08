import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import type { Piece } from '@/game/engine';
import { shadows } from '@/theme';
import { PiecePreview } from './piece-preview';

type FloatingDragPieceProps = {
  readonly piece: Piece | null;
  readonly cellSize: number;
  readonly cellGap: number;
  readonly floatX: SharedValue<number>;
  readonly floatY: SharedValue<number>;
  readonly floatScale: SharedValue<number>;
  readonly floatOpacity: SharedValue<number>;
};

/**
 * Presentation-only overlay for the dragged piece. Runs strictly on the UI thread via Reanimated
 * shared values so pointer movement never triggers React re-renders.
 */
export function FloatingDragPiece({
  piece,
  cellSize,
  cellGap,
  floatX,
  floatY,
  floatScale,
  floatOpacity,
}: FloatingDragPieceProps) {
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: floatOpacity.get(),
    transform: [
      { translateX: floatX.get() },
      { translateY: floatY.get() },
      { scale: floatScale.get() },
    ],
  }));

  if (!piece) {
    return null;
  }

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.overlay, animatedStyle]}
      testID="floating-drag-piece"
    >
      <PiecePreview cellSize={cellSize} gap={cellGap} piece={piece} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 50,
    boxShadow: shadows.floatingPiece,
  },
});
