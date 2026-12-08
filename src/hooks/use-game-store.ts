import { useStore } from 'zustand';
import { gameStore } from '@/game/state/game-store-instance';
import type { GameStoreState } from '@/game/state/game-store';

/**
 * Subscribes a component to one slice of the shared game session.
 * Every caller passes a precise selector so unrelated state changes do not rerender it.
 */
export function useGameStore<T>(selector: (state: GameStoreState) => T): T {
  return useStore(gameStore, selector);
}
