import type { BlockColor } from '@/game/engine';

/**
 * Application palette. Every screen and component reads colors from here; no presentation file
 * defines its own hex values.
 */
export const colors = {
  background: '#0B1220',
  backgroundElevated: '#0F1A2E',
  surface: '#152138',
  surfaceRaised: '#1C2A45',
  boardSurface: '#101B2E',
  boardOuterBorder: '#32476B',
  cellEmpty: '#1A2740',
  cellEmptyBorder: '#2A3C5D',
  cellEmptyRecess: 'rgba(7, 12, 22, 0.38)',
  traySurface: '#111C31',
  border: '#2A3A58',
  blockBorder: 'rgba(255, 255, 255, 0.22)',
  blockSheen: 'rgba(255, 255, 255, 0.16)',
  blockShadeOverlay: 'rgba(8, 12, 22, 0.24)',
  previewValidFill: 'rgba(45, 212, 191, 0.34)',
  previewValidHighlight: 'rgba(153, 246, 228, 0.45)',
  previewValidBorder: '#2DD4BF',
  previewInvalidFill: 'rgba(248, 113, 113, 0.30)',
  previewInvalidHighlight: 'rgba(254, 202, 202, 0.35)',
  previewInvalidBorder: '#F87171',
  clearGlowFill: 'rgba(254, 240, 138, 0.34)',
  clearGlowBorder: '#FDE68A',
  textPrimary: '#F8FAFC',
  textSecondary: '#A9B6CB',
  textMuted: '#7385A0',
  accent: '#F5A623',
  accentPressed: '#D98A10',
  accentText: '#1B1204',
  secondary: '#26344F',
  secondaryPressed: '#32425F',
  ghostPressed: '#1B2740',
  success: '#4ADE80',
  danger: '#F87171',
  overlay: 'rgba(4, 8, 16, 0.8)',
  transparent: 'transparent',
  white: '#FFFFFF',
} as const;

export type BlockTileTone = {
  readonly fill: string;
  readonly highlight: string;
  readonly shade: string;
  readonly border: string;
};

/** Maps semantic engine block colors to display colors. */
export const blockColors: Record<BlockColor, string> = {
  coral: '#F87171',
  amber: '#FBBF24',
  lime: '#A3E635',
  teal: '#2DD4BF',
  sky: '#38BDF8',
  indigo: '#818CF8',
  violet: '#C084FC',
  slate: '#94A3B8',
};

/** Tactile 3D surface tones paired with each semantic block color. */
export const blockTileTones: Record<BlockColor, BlockTileTone> = {
  coral: {
    fill: blockColors.coral,
    highlight: '#FCA5A5',
    shade: '#DC2626',
    border: '#FECACA',
  },
  amber: {
    fill: blockColors.amber,
    highlight: '#FDE68A',
    shade: '#D97706',
    border: '#FEF3C7',
  },
  lime: {
    fill: blockColors.lime,
    highlight: '#D9F99D',
    shade: '#65A30D',
    border: '#ECFCCB',
  },
  teal: {
    fill: blockColors.teal,
    highlight: '#99F6E4',
    shade: '#0D9488',
    border: '#CCFBF1',
  },
  sky: {
    fill: blockColors.sky,
    highlight: '#BAE6FD',
    shade: '#0284C7',
    border: '#E0F2FE',
  },
  indigo: {
    fill: blockColors.indigo,
    highlight: '#C7D2FE',
    shade: '#4F46E5',
    border: '#E0E7FF',
  },
  violet: {
    fill: blockColors.violet,
    highlight: '#E9D5FF',
    shade: '#9333EA',
    border: '#F3E8FF',
  },
  slate: {
    fill: blockColors.slate,
    highlight: '#CBD5E1',
    shade: '#475569',
    border: '#E2E8F0',
  },
};
