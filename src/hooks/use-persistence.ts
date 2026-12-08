import { useSyncExternalStore } from 'react';
import { getPersistenceState, subscribePersistence } from '@/game/state/game-store-instance';
import type { PersistenceState } from '@/storage/types';

/** Subscribes a screen to the app-level persistence hydration and player stats state. */
export function usePersistence(): PersistenceState {
  return useSyncExternalStore(subscribePersistence, getPersistenceState, getPersistenceState);
}
