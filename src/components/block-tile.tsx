import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BlockColor } from '@/game/engine';
import { blockTileTones, colors, radius } from '@/theme';

export type BlockTileVariant = 'solid' | 'valid-preview' | 'invalid-preview';

type BlockTileProps = {
  readonly color: BlockColor;
  readonly size: number;
  readonly variant?: BlockTileVariant;
};

/**
 * Reusable tactile 3D-styled block tile rendered with pure layered native Views (no per-cell
 * gradients or image assets). Shared across the board, tray previews, floating drag overlay, and
 * valid/invalid placement previews.
 */
export const BlockTile = memo(function BlockTile({
  color,
  size,
  variant = 'solid',
}: BlockTileProps) {
  const tileRadius = size <= 18 ? Math.max(4, radius.cell - 2) : radius.cell;
  const bevelThickness = Math.max(2, Math.round(size * 0.12));
  const tone = blockTileTones[color];

  if (variant === 'valid-preview' || variant === 'invalid-preview') {
    const valid = variant === 'valid-preview';
    return (
      <View
        style={[
          styles.tileBase,
          {
            width: size,
            height: size,
            borderRadius: tileRadius,
            backgroundColor: valid ? colors.previewValidFill : colors.previewInvalidFill,
            borderColor: valid ? colors.previewValidBorder : colors.previewInvalidBorder,
            borderWidth: 1.5,
          },
        ]}
      >
        <View
          style={[
            styles.topHighlight,
            {
              height: Math.max(2, bevelThickness - 1),
              backgroundColor: valid
                ? colors.previewValidHighlight
                : colors.previewInvalidHighlight,
            },
          ]}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.tileBase,
        {
          width: size,
          height: size,
          borderRadius: tileRadius,
          backgroundColor: tone.fill,
          borderColor: tone.border,
          borderWidth: 1,
        },
      ]}
    >
      <View
        style={[
          styles.topHighlight,
          {
            height: bevelThickness,
            backgroundColor: tone.highlight,
          },
        ]}
      />
      <View
        style={[
          styles.bottomShade,
          {
            height: bevelThickness,
            backgroundColor: tone.shade,
          },
        ]}
      />
      <View
        style={[
          styles.rightShade,
          {
            width: Math.max(2, bevelThickness - 1),
            backgroundColor: tone.shade,
          },
        ]}
      />
      <View style={[styles.innerSheen, { borderRadius: Math.max(2, tileRadius - 2) }]} />
    </View>
  );
});

const styles = StyleSheet.create({
  tileBase: {
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    opacity: 0.72,
  },
  bottomShade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    opacity: 0.85,
  },
  rightShade: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    opacity: 0.5,
  },
  innerSheen: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: 2,
    height: '32%',
    backgroundColor: colors.blockSheen,
  },
});
