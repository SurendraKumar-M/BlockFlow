# BlockFlow Architecture

This document describes the intended architecture of BlockFlow and clearly marks what exists
today versus what is planned. Anything not marked **Implemented** is a design intention, not a
claim about the current code.

- **Implemented** — present in the repository and validated in the current phase.
- **Planned** — agreed direction, to be built in the named phase.
- **Open** — not decided yet; requires a decision before implementation.

## 1. Goals and constraints

BlockFlow is a portrait, offline-first Android block puzzle game. The architecture prioritizes:

1. **A pure, deterministic game engine.** Rules must be testable without React Native.
2. **A single source of truth.** UI renders state; it never owns game rules or persists data.
3. **Offline-first behavior.** The core loop works with no network and no account.
4. **Replaceable edges.** Persistence, audio, and ads are adapters behind app-owned interfaces, so
   they can be swapped or disabled without touching game rules.
5. **Small scope.** No abstraction without a current-phase requirement.

Non-goals for the initial release: multiplayer, cloud sync, accounts, live events, leaderboards,
and any feature that requires connectivity to play.

## 2. Layers

| Layer             | Location                                                  | Responsibility                                                                  | Status                                                   |
| ----------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Presentation      | `src/app/`, `src/components/`, `src/hooks/`, `src/theme/` | Routes, screens, reusable UI, visual tokens                                     | Implemented, Phase 2                                     |
| State management  | `src/game/state/`                                         | Store, actions, selectors, session orchestration                                | Implemented, Phase 1                                     |
| Game engine       | `src/game/engine/`                                        | Pure rules: board, placement, clears, scoring, pieces, game over                | Implemented, Phase 1                                     |
| Persistence       | `src/storage/`                                            | SQLite connection, migrations, validator, repositories, persistence coordinator | Implemented, Phase 3                                     |
| External services | `src/audio/`, `src/haptics/`, `src/ads/`                  | Sound and haptics adapters (Phase 4); rewarded ads (Phase 5)                    | Audio/haptics implemented, Phase 4; ads planned, Phase 5 |
| Shared utilities  | `src/utils/`                                              | Framework-free coordinate mapper, drag lifecycle, line-clear transitions      | Implemented, Phase 4C                                    |

### Dependency direction

```text
┌──────────────────────────────────────────────────────────────┐
│ Presentation: src/app, src/components, src/theme, src/hooks  │
└───────────────┬──────────────────────────────────────────────┘
                │ selectors / actions
┌───────────────▼──────────────────────────────────────────────┐
│ State: src/game/state                                        │
└───────┬───────────────────────────────────┬──────────────────┘
        │ pure calls                        │ adapter calls
┌───────▼─────────────────┐       ┌─────────▼──────────────────┐
│ Engine: src/game/engine │       │ src/storage, src/audio,    │
│ (pure TypeScript)       │       │ src/ads                    │
└─────────────────────────┘       └─────────┬──────────────────┘
                                            │ native / Expo modules
                                  ┌─────────▼──────────────────┐
                                  │ Platform                   │
                                  └────────────────────────────┘
```

Rules:

- Imports point **downward only**. The engine never imports React, React Native, Expo, storage,
  ads, or audio.
- Presentation never imports `src/storage`, `src/ads`, or native modules directly.
- Adapters expose app-owned TypeScript interfaces; native types do not leak into game or UI code.
- Cross-layer communication uses plain data types.

## 3. Game engine (implemented, Phase 1)

The engine is a pure TypeScript module under `src/game/engine/`. It has no I/O, no React, no Expo,
and no unseeded randomness. Callers inject the seed; the serializable RNG state travels with the
session.

### Implemented responsibilities

| Concern          | Module                       | Behaviour                                                       |
| ---------------- | ---------------------------- | --------------------------------------------------------------- |
| Board model      | `board.ts`                   | 10×10 grid derived from constants, immutable cell updates       |
| Placement        | `placement.ts`               | Tray lookup, bounds check, overlap check, typed results         |
| Line clearing    | `line-clear.ts`              | Detect all completed rows/columns first, clear once, no gravity |
| Scoring          | `scoring.ts`                 | 1 point per placed cell, 10 points per cleared line, no combos  |
| Shapes           | `shapes.ts`                  | Exactly 15 normalized templates with semantic color IDs         |
| Piece generation | `piece-generator.ts`         | Three-piece tray from a seeded mulberry32 RNG                   |
| Game over        | `game-engine.ts`             | At least one remaining tray piece must fit somewhere            |
| Session state    | `types.ts`, `game-engine.ts` | Board, tray, score, RNG state, next piece ID, status            |

### Public boundary

```text
createGame(seed) -> GameState
validatePlacement(state, pieceId, origin) -> PlacementValidation
canPlacePiece(state, pieceId, origin) -> boolean
placePiece(state, pieceId, origin) -> PlacementResult   // pure, returns new state
hasAnyValidPlacement(board, tray) -> boolean
hasMove(state), isGameOver(state) -> boolean
clearCompletedLines(board), calculatePlacementScore(...) -> pure results
generateTray(rng, nextPieceId) -> { tray, rng, nextPieceId }
```

- Types are `readonly`; functions return new values and never mutate their inputs.
- Invalid player actions return a typed rejection instead of throwing.
- A valid placement fills cells, removes the piece, clears completed lines, scores, refills the
  tray after all three pieces are consumed, then evaluates game over.
- The engine never knows about React components, SQLite rows, ad SDKs, or navigation.

### Deterministic generation

- `rng.ts` implements mulberry32 and exposes `RngState { seed, state }` as plain serializable data.
- The same seed and state always produce the same shape sequence; no engine code calls
  `Math.random()` or `Date.now()`.
- `nextPieceId` keeps instance IDs unique across tray refills.

### Why this matters

The engine is exhaustively unit-tested in Node with no emulator, which keeps rule and balance
changes safe and makes the gameplay UI a presentation concern in Phase 2.

## 4. State management (implemented, Phase 1; React binding in Phase 2)

- A vanilla Zustand 5 store owns the active session and exposes **actions** and **selectors** in
  `src/game/state/game-store.ts`.
- `createGameStore(seed)` returns an isolated store; it does not import React or Expo, so tests can
  create deterministic sessions and the UI binds it with Zustand's React adapter.
- State is `{ game, lastPlacement }`. Actions are `newGame(seed)`, `restoreGame(game)`, and
  `placePieceAt(pieceId, origin)`. Selectors expose the game, board, tray, score, status, and last
  placement result.
- Screens dispatch actions such as `placePieceAt` and `startNewGame`; they never mutate state or
  call the engine or SQLite directly.
- `src/game/state/game-store-instance.ts` wires `gameStore` to `createPersistenceService` from
  `src/storage/`, coordinating startup hydration, serialized saves, game-over completion recording,
  and `AppState` background flushing.

### Zustand React integration (implemented, Phase 2–3)

```text
src/game/state/game-store.ts           createGameStore(seed) — no React or SQLite import
src/game/state/game-store-instance.ts  shared session + persistence coordinator
src/hooks/use-game-store.ts            useStore(gameStore, selector)
src/hooks/use-persistence.ts           useSyncExternalStore for hydration status and player stats
src/app/_layout.tsx                    initializes persistence on launch and flushes on background
src/app/index.tsx                      reads hydration status, stats, and recovery notice
src/app/game.tsx                       useGameStore(selectBoard | selectTray | selectScore | selectStatus)
```

- The app creates exactly one session instance at module load and shares it across routes, so
  navigating home → game does not start a new game.
- `startNewGame()` and `placePieceAt()` are thin helpers around the store actions. The seed is
  chosen at the application boundary with `Date.now()`; the engine and store still receive an
  explicit seed and remain deterministic for tests.
- Components subscribe through `useGameStore` with precise selectors. There is no full-store
  subscription and no store creation during render.
- UI-only state — selected piece, pause visibility, transient messages — stays in React state on
  the game screen. It is never written into engine or store state. Pause is presentation state, not
  a game status.
- The board component receives the board and a stable callback; individual cells are memoized so a
  placement rerenders only the cells whose color changed.

### Data flow for a move (implemented)

```text
User selects a tray piece, then taps a board cell
      │
      ▼
UI calls store action placePieceAt(pieceId, origin)
      │
      ▼
Store calls engine placePiece, which validates and returns a pure result
      │
      ▼
New GameState or typed rejection (input never mutated)
      │
      ├── UI re-renders from selectors
      ├── Audio adapter plays cue (Phase 4)
      └── Storage action saves snapshot (Phase 3, asynchronous, non-blocking)
```

## 5. Persistence (implemented, Phase 3)

- `expo-sqlite` (`~58.0.18`) provides the on-device database (`blockflow.db`).
- Only `src/storage/database.ts` imports `expo-sqlite`. Repositories (`game-repository.ts`,
  `stats-repository.ts`) and migrations (`migrations.ts`) target `SqlDatabase` / `SqlExecutor`
  interfaces, allowing Node tests against `node:sqlite` in-memory databases without native mocks.
- Opening the database enables `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL`, and
  `PRAGMA foreign_keys = ON`.
- Schema versioning uses `PRAGMA user_version` (`CURRENT_SCHEMA_VERSION = 2`). Migrations execute
  inside `withExclusiveTransactionAsync` and skip already-applied versions idempotently.

### Schema (version 2)

| Table             | Columns                                                                   | Purpose                                   |
| ----------------- | ------------------------------------------------------------------------- | ----------------------------------------- |
| `player_stats`    | `id` (`CHECK (id = 1)`), `best_score`, `total_games`, `updated_at`        | Single offline player statistics row      |
| `saved_game`      | `id` (`CHECK (id = 1)`), `snapshot_json`, `updated_at`                    | Single active unfinished session snapshot |
| `completed_games` | `game_id` (`PRIMARY KEY`), `final_score`, `completed_at`                  | Idempotent game-over completion log       |
| `player_settings` | `id` (`CHECK (id = 1)`), `sound_enabled`, `haptics_enabled`, `updated_at` | Persisted offline sound & haptics toggles |

### Snapshot serialization and runtime validation

- `PersistedGameSnapshot` stores `{ version: 1, sessionId, game }`, where `game` is the complete
  `GameState` (10×10 `board`, `tray` with `instanceId`/`shapeId`/`color`/`cells`, `score`, `rng`
  `{ seed, state }`, `nextPieceId`, `status`).
- `game-validator.ts` validates every loaded JSON payload at runtime without trusting stored data:
  10×10 board bounds, approved `BlockColor` palette values, non-negative integer scores and
  `nextPieceId`, unsigned 32-bit integer RNG `seed`/`state`, tray length (`1..3`), unique piece
  `instanceId`s, catalog `shapeId` membership with matching `color` and normalized `cells`, and
  recognized `GameStatus`.
- Restoring an unfinished `'playing'` session calls `store.restoreGame(snapshot.game)` without
  regenerating the tray or advancing RNG state.
- If a snapshot is corrupt, `persistence-service.ts` preserves `player_stats`, clears the corrupt
  `saved_game` row, sets a non-blocking `recoveryNotice`, and lets the player start a new game.

### Persistence lifecycle and write ordering

- `src/app/_layout.tsx` calls `initializeSession()` once on mount and registers an `AppState`
  listener to call `flushPersistence()` on `'background'` / `'inactive'`.
- `usePersistence()` exposes `{ hydrationStatus, hasSavedSession, stats, recoveryNotice, persistenceError }`.
  The Home screen disables `Continue Game` and `New Game` while `hydrationStatus` is `'idle'` or
  `'hydrating'`, preventing competing sessions before restoration completes.
- All repository writes flow sequentially through a single serialized `writeChain` in
  `persistence-service.ts`, preventing slower earlier writes from overwriting newer snapshots.
- Invalid placements return immediately without queuing writes.
- Reaching `'gameOver'` atomically deletes `saved_game`, inserts `completed_games` if `game_id` is
  unseen, and updates `player_stats` (`best_score = MAX(...)`, `total_games + 1`) inside a single
  exclusive transaction so re-renders or restarts cannot double-count a completed game.
- Settings (`soundEnabled`, `hapticsEnabled`, defaulting to `true`) load during startup hydration
  and update through the serialized `writeChain` via `SettingsRepository`. Reduced motion is read
  from the OS via Reanimated's `useReducedMotion()`. Ad state remains deferred to Phase 5.

## 6. External services

### Audio (implemented, Phase 4)

- `src/audio/` wraps `expo-audio` behind `createSoundService` (`playCue`, `setEnabled`,
  `setActive`, `dispose`) with six local bundled WAV assets under `assets/audio/` (`select`,
  `place`, `invalid`, `clear`, `gameOver`, `button`). No remote streaming or background music.
- A bounded pool allocates at most one `AudioPlayer` per cue (maximum six players) and rewinds with
  `seekTo(0)` before replay. `app.json` disables microphone permission and background playback
  services (`recordAudioAndroid: false`, `enableBackgroundPlayback: false`).
- `src/app/_layout.tsx` toggles audio active state with `AppState` and calls `dispose()` on
  unmount. All native calls are wrapped in `try/catch` so audio failures are non-fatal.

### Haptics (implemented, Phase 4)

- `src/haptics/` wraps `expo-haptics` behind `createHapticsService` (`triggerCue`, `setEnabled`).
  On Android it uses `performAndroidHapticsAsync(AndroidHaptics.*)` (no `VIBRATE` permission
  required) with standard `selectionAsync`/`impactAsync`/`notificationAsync` fallbacks elsewhere.
- Haptics are optional, triggered from `src/game/state/game-store-instance.ts` at action time, and
  degrade silently on unsupported hardware.

### Rewarded advertisements (planned, Phase 5)

Rewarded ads are optional, supplemental, and never required to play.

Planned flow:

```text
UI offers "Watch ad for reward"
        │
        ▼
Ads adapter requests a rewarded ad and reports the SDK outcome
        │
        ▼
Store action validates the result and applies a reward
        │
        ▼
Engine remains unaware of the ad; it only receives the resulting action
```

Rules:

- The ad SDK is isolated in `src/ads/`. No ad types or SDK calls appear in screens or the engine.
- Only a verified completion result grants a reward. Cancellations, failures, and no-fill are
  no-ops.
- Rewards must be idempotent: a duplicate callback must not grant twice.
- Ads must never be requested during startup, active gameplay, or any offline-critical path.
- The game must remain fully playable with ads disabled or unavailable (offline, no fill).
- No ads are integrated in Phase 1. No ad dependency is installed.

## 7. Offline-first architecture

- The complete core loop — start, place, clear, score, save, resume — must work with no network.
- Persistence is local SQLite; there is no remote source of truth.
- No network request can block startup or input. If a future optional service exists, it must be
  fire-and-forget and failure-tolerant.
- Ads are optional and never a prerequisite for progress.
- Validation: the app must be exercised in airplane mode before Phase 6 is accepted.

## 8. Presentation layer (implemented, Phase 2)

### Routes

- `src/app/_layout.tsx` — root stack, light status bar on the dark palette, header hidden.
- `src/app/index.tsx` — home screen: branding, short description, Play, How to Play.
- `src/app/game.tsx` — gameplay screen and presentation overlays.

Routes stay thin. The screens compose components, read store selectors, dispatch store actions, and
hold UI-only state. They contain no placement, scoring, clearing, generation, or game-over rules.

### Components and theme

- `src/theme/` owns every color, spacing value, radius, and text style. Components and screens read
  tokens; no presentation file defines its own hex value or spacing rhythm.
- `src/components/` contains shared UI primitives and modals: `block-tile`,
  `floating-drag-piece`, `game-board`, `grid-cell`, `piece-tray`, `piece-preview`, `game-header`,
  `primary-button`, `settings-toggles`, `modal-frame`, `pause-modal`, `game-over-modal`, and
  `how-to-play-modal`.
- The board uses layered native React Native views (`100` memoized `Pressable` recessed wells
  hosting tactile `BlockTile` views with highlight/shade bevels inside a fixed 10×10 grid) driven
  by Reanimated 4 worklets and React Native Gesture Handler 3 (`usePanGesture`, `useTapGesture`,
  `useExclusiveGestures`, `GestureDetector` under a root `GestureHandlerRootView`). No Skia or
  JS animation loop is used.
- `BlockTile` provides one cohesive rounded-3D tile visual (semantic fill, top highlight bevel,
  bottom/right shade lip, inner sheen, subtle border, continuous corner curve) reused across
  board-placed tiles, tray previews, the floating drag piece, and valid/invalid ghost previews,
  with surface-only `boxShadow` reserved for the board frame, tray slots, and lifted overlay.
- The screen derives one square board size from the window width, available height, and a
  vertical chrome allowance, and reserves a fixed two-line instruction height so the board never
  shifts on selection and the tray never overflows on compact portrait phones. The board is capped
  and centered.
- Pieces render from their real normalized shape cells, so previews cannot drift from the engine
  catalog.

### Interaction, drag-and-drop, and presentation state (implemented, Phase 4C)

- **Gesture architecture:** `src/app/_layout.tsx` mounts `GestureHandlerRootView`. Each tray piece
  attaches an exclusive RNGH v3 gesture (`useExclusiveGestures(panGesture, tapGesture)` with
  `minDistance: 8` and `maxPointers: 1`). Touching any occupied or padded slot area starts a drag
  once movement exceeds the threshold, lifting the piece above the finger (`liftOffsetY = 1.45 ×
  boardCellSize`) at full board scale while dimming the source tray preview. Quick taps below the
  threshold retain accessible tap-to-select + tap-to-place behavior.
- **Coordinate mapping (`src/utils/board-coordinates.ts`):** Worklet functions (`'worklet'`) read
  UI-thread `measure(animatedRef)` bounds for the tray piece, board, and overlay container. Grab
  position within the tray piece is proportionally mapped (`scaleGrabOffset`) to the board-scaled
  floating piece so dragging from any cell or empty bounding-box edge aligns consistently,
  including shapes whose `(0, 0)` corner is empty (`tetromino-s`, `tetromino-l-mirrored`).
  `mapPieceOriginToBoard` converts `(floatingTopLeft - gridOrigin) / (cellSize + gap)` via
  `Math.round`—transitioning at the exact gap midpoint—without silently clamping out-of-bounds
  coordinates into the grid.
- **Live placement preview & state machine (`src/utils/drag-state.ts`):** Drag progression tracks
  explicit presentation states (`idle`, `drag-starting`, `dragging-outside-board`,
  `dragging-valid`, `dragging-invalid`, `dropping`, `returning-to-tray`, `placement-completed`,
  `drag-cancelled`). Worklets invoke React via `scheduleOnRN` only when `(row, column, overBoard)`
  changes, avoiding per-frame React renders. Over-board candidates delegate validation exclusively
  to the engine's `validatePlacement` and highlight only in-bounds occupied cells (`previewValid`
  teal or `previewInvalid` coral/red); bounding-box gaps are never highlighted.
- **Drop & cancellation behavior:** Releasing over the tray/outside the board cancels cleanly and
  springs the floating piece back to its measured tray slot (`animateReturnToTray`) with no
  mutation or error buzz. Releasing over the board commits `placePieceAt` at most once (guarded by
  `dropCommitted` on both UI worklet and JS state); valid drops snap cleanly into the board and
  trigger persistence/SFX/haptics, while invalid drops keep the board/score/tray untouched, shake
  the board, play error feedback, and spring the floating piece back. Pause, game over, and
  `AppState` backgrounding immediately cancel active drags.
- **Line-clear transitions (`src/utils/line-clear-transition.ts`):** When `placePieceAt` clears
  rows or columns, Zustand and SQLite update immediately while UI constructs a temporary
  presentation snapshot (`buildPreClearBoardSnapshot`) plus deduplicated affected cells
  (`computeAffectedLineCells` so intersections animate once). Over `380 ms` (`140 ms` under
  `useReducedMotion()`), affected cells pulse with a warm glow and shrink/fade to reveal empty
  recessed wells while score and feedback copy pop in sync. New placements are blocked while the
  brief transition runs, and pause, game over, or backgrounding cancels it cleanly.

### Accessibility and performance

- Interactive elements have roles, labels, and disabled/selected state; trays use hints; buttons and
  tray slots are at least 44×44 dp; the game board exposes row/column/filled labels.
- The 10×10 board is the one deliberate exception to the 44 dp cell target: ten 44 dp columns plus
  gaps cannot fit a portrait phone width (~360–412 dp). Cells are drawn at roughly 21–33 dp
  depending on screen size and the board remains the primary visual target; all surrounding controls
  meet the 44 dp minimum. This is recorded here rather than silently claimed as compliant.
- Board cells are memoized and tray pieces have stable keys. Rerenders are limited to the cells
  whose color changed and the tray/header values that actually changed.
- Stable `testID`s support the Maestro flows and future automated checks.
- **Animations (implemented, Phase 4B–4C):** UI-thread `react-native-reanimated` transitions
  handle floating drag transforms (`translateX`, `translateY`, `scale`, `opacity`), spring return to
  tray (`240 ms`), newly placed cell pop (`130 ms`), two-stage line-clear highlight pulse and
  shrink/fade dissolve (`380 ms` over a temporary pre-clear snapshot while engine/SQLite update
  immediately), header score/message pop, and invalid-placement board micro-shake (`~152 ms`). All
  animations respect `useReducedMotion()`, dropping motion/shake to gentler opacity fades
  (`110–140 ms`) and zero scale/shake.

### A2UI conventions

A2UI is an open protocol for agent-generated UI. It is **not** a React Native component library
and, as of Phase 1, there is no official React Native renderer. Therefore:

- No A2UI runtime or `@a2ui/*` package is installed.
- A2UI is not used for the game board, HUD, drag interactions, or any frame-sensitive gameplay UI.
- If a future non-gameplay, agent-generated surface is proposed, it requires an ADR covering the
  renderer, trust boundary, catalog, and fallback UI before any dependency is added.
- The durable A2UI principles still guide UI conventions: a catalog of approved components,
  data-driven layout, trusted host-rendered components, no executable agent code, semantic
  design tokens, and accessible labels.

## 9. Cross-cutting conventions

- **Platform:** Android first. Use `Platform.select` or platform files for differences. iOS and
  web must not break the Android build but are not verification targets for the Android-first
  release.
- **Configuration:** `app.json` owns display name, slug, version, orientation, Android package,
  version code, icons, splash, and config plugins. `android/` and `ios/` are generated and
  git-ignored.
- **Errors:** expected game mistakes are typed results, not exceptions. Adapter errors are caught
  at the boundary, logged without sensitive data, and degrade gracefully.
- **Performance:** no per-frame React renders or JS animation loops during drag movement (shared values
  drive the floating overlay on the UI thread, and React only updates candidate cells when the
  grid anchor changes); `BlockTile` uses pure layered native `View` bevels without per-cell
  gradients or per-cell shadows; engine work remains proportional to the 10×10 board.
- **Security:** no secrets in the client. No user accounts in the initial release. Ad SDK keys, if
  any, are configured per build environment.

## 10. Architecture decision records

### ADR-001 — Expo SDK 58 with Expo Router and CNG (Phase 0)

**Context:** Need a current, maintainable Android-first foundation and file-based routing.
**Decision:** Use the Expo SDK 58 template with Expo Router under `src/app/`, TypeScript strict,
portrait orientation, and CNG (no committed native folders).
**Consequence:** Native changes happen through `app.json`/config plugins; a development build is
required only when a native module is added.

### ADR-002 — npm as the single package manager (Phase 0)

**Context:** The repository ships a `package-lock.json`; mixing managers causes drift.
**Decision:** npm only. Expo-compatible packages are installed with `npx expo install`.
**Consequence:** Contributors must not introduce `yarn.lock`, `pnpm-lock.yaml`, or `bun.lock`.

### ADR-003 — Remove out-of-scope dependencies from the scaffold (Phase 0)

**Context:** The starter workspace had uncommitted additions of `expo-sqlite` and `zustand`, plus
demo-only packages and screens, none of which Phase 0 requires.
**Decision:** Remove SQLite, Zustand, the template demo screens/components, and unused demo
packages. Keep only Expo Router essentials, splash, status bar, safe area, screens, and web peers.
**Consequence:** State management returned in Phase 1 as a deliberate decision (ADR-006); persistence
still waits for Phase 3, keeping each phase honest and reducing native surface area.

### ADR-004 — No A2UI runtime in the initial architecture (Phase 0)

**Context:** A2UI is relevant for agent-generated UI but has no official React Native renderer.
**Decision:** Adopt A2UI principles for UI conventions, but no A2UI dependency or runtime.
**Consequence:** Any future adoption needs an ADR and must not touch the gameplay hot path.

### ADR-005 — State store decision deferred to Phase 1 (Phase 0, resolved by ADR-006)

**Context:** The previous scaffold included Zustand, but Phase 0 must not install state or
persistence libraries.
**Decision:** Do not install a store in Phase 0. Phase 1 selects and records the store.
**Consequence:** Resolved in Phase 1 by ADR-006; no UI code may bypass store actions.

### ADR-006 — Zustand vanilla store for application state (Phase 1)

**Context:** The engine needs an app-owned store that works in Node tests and can later back a
React UI without duplicating game state. The dependency was previously removed in Phase 0.
**Decision:** Use `zustand` 5 with `createStore` from `zustand/vanilla` in `src/game/state/`.
`createGameStore(seed)` returns an isolated store with `newGame` and `placePieceAt` actions and
read-only selectors. The engine remains the only owner of rules.
**Consequence:** The store has no React import, tests can create deterministic sessions, and the
Phase 2 UI can subscribe with Zustand's React adapter. Replacing the store later requires changing
only the state layer, not the engine.

### ADR-007 — Node test runner with `tsx` instead of `jest-expo` (Phase 1)

**Context:** Phase 1 rules are pure TypeScript and must run without a simulator, emulator, or React
Native transform. `jest-expo` would add native-oriented setup for no rule-testing benefit.
**Decision:** Use Node's built-in `node:test` runner through `tsx`, wired as `npm test`
(`tsx --test "src/**/*.test.ts"`). Colocate tests beside engine and store modules.
**Consequence:** Tests run quickly in Node with real TypeScript types. UI tests, if ever needed,
remain optional and may require a separate tool then.

### ADR-008 — Phase 1 rules supersede the earlier 8×8/combo plan (Phase 1)

**Context:** Phase 0 planning notes described an 8×8 board and a combo multiplier. The approved
Phase 1 brief fixes a 10×10 board, 15 predefined shapes, a three-piece tray, and simple scoring
without combos or streaks.
**Decision:** Implement the Phase 1 brief: 10×10 board, 15 normalized shapes, one point per placed
cell, ten points per cleared row or column, and no combo system. All later documentation and UI
plans use these rules.
**Consequence:** `BOARD_SIZE`, `TRAY_SIZE`, and the point values live in
`src/game/engine/constants.ts`. Reintroducing combos would require a new product decision and ADR.

### ADR-009 — Tap-to-place interaction for Phase 2 (Phase 2)

**Context:** The Phase 2 brief requires a playable, polished, deterministic interaction without
adding gesture, animation, or native dependencies. Earlier roadmap notes mentioned drag placement.
**Decision:** Phase 2 ships tap-to-select, tap-to-place. The tapped cell is the top-left anchor of
the piece. Rotation, flipping, and drag placement are not implemented.
**Consequence:** No gesture library is installed, touch handling is deterministic, and each
placement maps directly to one store action. Drag and rotation would require a new product decision
and likely the Phase 4 animation/gesture work.

### ADR-010 — Zustand React binding with one shared session (Phase 2)

**Context:** The Phase 1 store is a React-free vanilla factory. The UI needs a React subscription
that survives route changes without duplicating engine state or rebuilding the store per render.
**Decision:** Create one module-level store instance in
`src/game/state/game-store-instance.ts`, bind it through `useStore` in
`src/hooks/use-game-store.ts`, and subscribe with precise selectors. Seed selection and `startNewGame`
stay at the app boundary. Selected-piece, pause, and transient-message state stay in React state on
the game screen.
**Consequence:** Navigation preserves the active session, components rerender only for the slices
they read, and the engine/store remain deterministic and testable. Pause cannot leak into engine
state. Additional sessions (for tests) still use `createGameStore(seed)` directly.

### ADR-011 — Native grid and modal overlays instead of canvas or routes (Phase 2)

**Context:** The board is only 100 cells, and pause/game-over/how-to-play must not reset or unmount
the active game. A canvas/Skia approach or extra navigation routes would add cost and complexity.
**Decision:** Render the board with memoized React Native `Pressable` cells. Use the native `Modal`
component for pause, game over, and how-to-play, with `onRequestClose` handling Android back.
**Consequence:** Touch behavior is predictable, no rendering dependency is added, and the game screen
stays mounted under overlays. If animation or very large grids are introduced later, the rendering
approach can be revisited in a new ADR.

### ADR-012 — SQLite persistence with serialized writes and runtime validation (Phase 3)

**Context:** Phase 3 requires offline session recovery across app kills, idempotent completion
statistics, and corruption safety without coupling `src/game/engine/` to SQLite or adding heavy
schema-validation dependencies.
**Decision:** Use `expo-sqlite` behind `SqlDatabase`/`SqlExecutor` interfaces in `src/storage/`
with `PRAGMA user_version` migrations (`player_stats`, `saved_game`, `completed_games`), pure
TypeScript runtime guards in `game-validator.ts`, a `restoreGame` action in `game-store.ts`, and
a serialized `writeChain` coordinator (`persistence-service.ts`) flushed on `AppState` backgrounding.
**Consequence:** Repositories and migrations are verified against real SQLite (`node:sqlite` in Node
tests and `expo-sqlite` on Android), concurrent writes cannot reorder snapshots, corrupt JSON
recovers without losing `player_stats`, and the game engine stays pure TypeScript.

### ADR-013 — Prettier 3.10.2 with `eslint-config-prettier` (Phase 4A)

**Context:** Multi-agent edits across TypeScript, JSON, Markdown, and Maestro YAML require one
deterministic formatter that never fights ESLint.
**Decision:** Pin `prettier@3.10.2` and `eslint-config-prettier@10.2.0` as `devDependencies`, define
rules in `.prettierrc.json`, exclude generated/binary/lock files in `.prettierignore`, append
`eslint-config-prettier/flat` to `eslint.config.js`, and expose `npm run format` /
`npm run format:check` without `eslint-plugin-prettier` or Git-hook wrappers.
**Consequence:** Formatting and linting stay decoupled, every agent validates style with
`npm run format:check`, and `.prettierrc.json` changes require documenting here.

### ADR-014 — Reanimated UI-thread feedback, bounded Expo Audio pool, and Expo Haptics (Phase 4B)

**Context:** Phase 4 requires tactile placement, line-clear, invalid-move, and selection feedback
plus persisted Sound/Haptics toggles without dropping frames, delaying scoring, or adding audio/video
permissions.
**Decision:** Use `react-native-reanimated` (`transform`/`opacity` + `useReducedMotion()`) for
non-blocking UI-thread transitions, a bounded 6-player `expo-audio` cue pool (with required peer
dependency `expo-asset`, `createSoundService` over bundled `assets/audio/*.wav`,
`recordAudioAndroid: false`, and `enableBackgroundPlayback: false`), `expo-haptics` (`AndroidHaptics`
on Android) behind `createHapticsService`, and SQLite schema v2 (`player_settings`) for persisted
Sound/Haptics toggles.
**Consequence:** Engine rules and scoring stay immediate and pure, audio allocations stay capped at
6 players and are released on unmount, no microphone or foreground-service permissions are added, and
adapters remain testable in Node via injected doubles.

### ADR-015 — RNGH v3 UI-thread drag-and-drop, tactile BlockTile, and pre-clear snapshots (Phase 4C)

**Context:** Phase 2's tap-to-place interaction (ADR-009) felt indirect, flat cells lacked tactile
depth, and instant board clears hid the visual payoff of completed rows/columns.
**Decision:** Supersede ADR-009's tap-only interaction with primary UI-thread drag-and-drop via
`react-native-gesture-handler` v3 hooks (`usePanGesture`, `useTapGesture`, `useExclusiveGestures`)
under `GestureHandlerRootView`, while preserving tap-to-place as an accessible fallback. Extract
pure coordinate mapping (`board-coordinates.ts`), drag state transitions (`drag-state.ts`), and
deduplicated line-clear snapshot presentation (`line-clear-transition.ts`) into `src/utils/`, reuse
layered native-View 3D `BlockTile` primitives across tray/floating/board/preview tiles, and render
a temporary presentation snapshot during the ~380 ms line-clear dissolve without delaying engine
state, scoring, or SQLite persistence.
**Consequence:** Drag motion and floating placement stay at UI-thread frame rate without React
re-renders per pixel, coordinate/lifecycle/clear-deduplication math runs deterministically in Node
tests, engine placement rules remain unmodified in `src/game/engine/`, and Phase 5–6 remain on hold.
