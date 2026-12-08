export type SoundCue = 'select' | 'place' | 'invalid' | 'clear' | 'gameOver' | 'button';

export interface SoundPlayerHandle {
  play(): void;
  pause(): void;
  seekTo(seconds: number): Promise<void>;
  remove(): void;
}

export type SoundServiceDeps<TSource> = {
  readonly sources: Readonly<Record<SoundCue, TSource>>;
  readonly createPlayer: (source: TSource) => SoundPlayerHandle;
  readonly configureAudioMode?: () => Promise<void>;
  readonly setAudioActive?: (active: boolean) => Promise<void>;
};

export interface SoundService {
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  setActive(active: boolean): void;
  playCue(cue: SoundCue): void;
  getPlayerCount(): number;
  dispose(): void;
}

type PooledPlayer = {
  readonly handle: SoundPlayerHandle;
  playedOnce: boolean;
};

/**
 * Bounded-pool audio cue service. Creates at most one player per cue, guards all native calls
 * against failure, and releases every player cleanly on `dispose()`.
 */
export function createSoundService<TSource>(deps: SoundServiceDeps<TSource>): SoundService {
  const players = new Map<SoundCue, PooledPlayer>();
  let enabled = true;
  let disposed = false;
  let modeConfigured = false;

  function ensureAudioMode(): void {
    if (modeConfigured || !deps.configureAudioMode) {
      return;
    }
    modeConfigured = true;
    try {
      void deps.configureAudioMode().catch(() => {
        modeConfigured = false;
      });
    } catch {
      modeConfigured = false;
    }
  }

  function getOrCreatePlayer(cue: SoundCue): PooledPlayer | null {
    const existing = players.get(cue);
    if (existing) {
      return existing;
    }
    try {
      const handle = deps.createPlayer(deps.sources[cue]);
      const entry: PooledPlayer = { handle, playedOnce: false };
      players.set(cue, entry);
      return entry;
    } catch {
      return null;
    }
  }

  return {
    setEnabled(nextEnabled: boolean): void {
      enabled = nextEnabled;
      if (!nextEnabled) {
        for (const entry of players.values()) {
          try {
            entry.handle.pause();
          } catch {
            // Audio failures are non-fatal.
          }
        }
      }
    },

    isEnabled(): boolean {
      return enabled;
    },

    setActive(active: boolean): void {
      if (disposed || !deps.setAudioActive) {
        return;
      }
      try {
        void deps.setAudioActive(active).catch(() => undefined);
      } catch {
        // Audio failures are non-fatal.
      }
    },

    playCue(cue: SoundCue): void {
      if (!enabled || disposed) {
        return;
      }

      ensureAudioMode();
      const entry = getOrCreatePlayer(cue);
      if (!entry) {
        return;
      }

      try {
        if (!entry.playedOnce) {
          entry.playedOnce = true;
          entry.handle.play();
          return;
        }

        void entry.handle
          .seekTo(0)
          .then(() => {
            if (enabled && !disposed) {
              entry.handle.play();
            }
          })
          .catch(() => undefined);
      } catch {
        // Audio failures are non-fatal.
      }
    },

    getPlayerCount(): number {
      return players.size;
    },

    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      for (const entry of players.values()) {
        try {
          entry.handle.remove();
        } catch {
          // Ignore teardown errors.
        }
      }
      players.clear();
    },
  };
}
