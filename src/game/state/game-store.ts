import { createStore, type StoreApi } from 'zustand/vanilla';
import { createGame, placePiece } from '@/game/engine';
import type { Cell, GameState, PlacementResult } from '@/game/engine';

/**
 * Application store state. The engine owns the rules; this store only holds the active session
 * and exposes user actions. It intentionally contains no React, Expo, storage, or ad imports.
 */
export type GameStoreState = {
  readonly game: GameState;
  readonly lastPlacement: PlacementResult | null;
  readonly newGame: (seed: number) => void;
  readonly restoreGame: (game: GameState) => void;
  readonly placePieceAt: (pieceId: string, origin: Cell) => PlacementResult;
};

export type GameStoreApi = StoreApi<GameStoreState>;

/**
 * Creates an isolated vanilla Zustand store for one game session.
 * A factory is used instead of a module-level singleton so tests and future screens can own
 * independent sessions and inject a deterministic seed.
 */
export function createGameStore(seed: number): GameStoreApi {
  return createStore<GameStoreState>()((set, get) => ({
    game: createGame(seed),
    lastPlacement: null,
    newGame: (nextSeed: number) => {
      set({ game: createGame(nextSeed), lastPlacement: null });
    },
    restoreGame: (game: GameState) => {
      set({ game, lastPlacement: null });
    },
    placePieceAt: (pieceId: string, origin: Cell) => {
      const result = placePiece(get().game, pieceId, origin);
      set({
        game: result.ok ? result.game : get().game,
        lastPlacement: result,
      });
      return result;
    },
  }));
}

export const selectGame = (state: GameStoreState): GameState => state.game;
export const selectBoard = (state: GameStoreState): GameState['board'] => state.game.board;
export const selectTray = (state: GameStoreState): GameState['tray'] => state.game.tray;
export const selectScore = (state: GameStoreState): number => state.game.score;
export const selectStatus = (state: GameStoreState): GameState['status'] => state.game.status;
export const selectLastPlacement = (state: GameStoreState): PlacementResult | null =>
  state.lastPlacement;
