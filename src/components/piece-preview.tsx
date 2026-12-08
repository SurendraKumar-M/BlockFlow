import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Piece } from '@/game/engine';
import { getPieceGridSpan } from '@/utils';
import { BlockTile } from './block-tile';

const DEFAULT_GAP = 3;

type PiecePreviewProps = {
  readonly piece: Piece;
  readonly cellSize?: number;
  readonly gap?: number;
};

/** Renders a polyomino piece from its real normalized shape cells using tactile BlockTile views. */
export const PiecePreview = memo(function PiecePreview({
  piece,
  cellSize = 16,
  gap = DEFAULT_GAP,
}: PiecePreviewProps) {
  const occupied = new Set(piece.cells.map((cell) => `${cell.row}:${cell.column}`));
  const span = getPieceGridSpan(piece);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.grid, { gap }]}
    >
      {Array.from({ length: span.rows }, (_, row) => (
        <View key={row} style={[styles.row, { gap }]}>
          {Array.from({ length: span.columns }, (_, column) => {
            const filled = occupied.has(`${row}:${column}`);
            if (!filled) {
              return <View key={column} style={{ width: cellSize, height: cellSize }} />;
            }
            return <BlockTile key={column} color={piece.color} size={cellSize} />;
          })}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  grid: {
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
  },
});
