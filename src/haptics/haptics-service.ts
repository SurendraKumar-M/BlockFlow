export type HapticCue = 'select' | 'place' | 'invalid' | 'clear' | 'gameOver' | 'button';

export type HapticsServiceDeps = {
  readonly trigger: (cue: HapticCue) => Promise<void>;
};

export interface HapticsService {
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  triggerCue(cue: HapticCue): void;
}

/**
 * Optional haptic feedback service that respects user preference and swallows hardware/platform
 * errors so unsupported devices remain unaffected.
 */
export function createHapticsService(deps: HapticsServiceDeps): HapticsService {
  let enabled = true;

  return {
    setEnabled(nextEnabled: boolean): void {
      enabled = nextEnabled;
    },

    isEnabled(): boolean {
      return enabled;
    },

    triggerCue(cue: HapticCue): void {
      if (!enabled) {
        return;
      }
      try {
        void deps.trigger(cue).catch(() => undefined);
      } catch {
        // Haptics are optional and non-fatal.
      }
    },
  };
}
