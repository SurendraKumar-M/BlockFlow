/** CSS boxShadow tokens kept light and surface-only for UI-thread performance on Android. */
export const shadows = {
  board: '0 8px 20px rgba(3, 7, 18, 0.42)',
  traySlot: '0 2px 6px rgba(3, 7, 18, 0.25)',
  floatingPiece: '0 10px 22px rgba(3, 7, 18, 0.45)',
} as const;
