# BlockFlow Roadmap

Each phase has a single owner, a fixed scope, and explicit acceptance criteria. A phase is not
complete until every criterion is **PASS** or honestly marked **NOT VERIFIED** with a blocker and
the exact command needed to finish. Do not start the next phase automatically.

Legend: **Complete** · **Not started** · **In progress** · **Blocked**

---

## Phase 0 — Foundation and agent setup

**Status: Complete.**

### Scope

Create a clean Expo TypeScript foundation for an Android-first game and establish shared rules so
every agent works the same way. No gameplay.

### Deliverables

- Expo SDK 58 project with TypeScript strict mode and Expo Router under `src/app/`.
- Portrait orientation, display name `BlockFlow`, provisional package `com.blockflow.game`,
  version `0.1.0`, Android version code `1`.
- Expo Go-compatible dependency set (no gameplay, state, persistence, audio, haptics, or ads
  dependencies).
- A minimal placeholder route and root stack, replacing the starter demo screens.
- ESLint and typecheck scripts.
- `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`,
  `docs/DEVELOPMENT_WORKFLOW.md`, and `.github/copilot-instructions.md`.
- Documented development-build and Expo Go Android workflow.

### Acceptance criteria

| #   | Criterion                                                              | Status                                                        |
| --- | ---------------------------------------------------------------------- | ------------------------------------------------------------- |
| 1   | Expo SDK 58 with an officially compatible React Native version         | PASS                                                          |
| 2   | Expo Router configured and the app renders a route                     | PASS                                                          |
| 3   | TypeScript strict mode enabled                                         | PASS                                                          |
| 4   | App display name is `BlockFlow`                                        | PASS                                                          |
| 5   | Android package is `com.blockflow.game` and version code is set        | PASS                                                          |
| 6   | Orientation is locked to portrait                                      | PASS                                                          |
| 7   | No gameplay, persistence, audio, haptics, or ad dependencies installed | PASS                                                          |
| 8   | `npm run typecheck` passes with no errors                              | PASS                                                          |
| 9   | `npm run lint` passes                                                  | PASS                                                          |
| 10  | `npm run doctor` reports no issues                                     | PASS                                                          |
| 11  | `npm run config` resolves the expected app configuration               | PASS                                                          |
| 12  | Metro starts and serves the app                                        | PASS                                                          |
| 13  | App launches on an Android emulator or physical device                 | PASS — Android 16 emulator (Pixel_9), local development build |
| 14  | Documentation is consistent with the code                              | PASS                                                          |
| 15  | No changes outside the project; no commits without instruction         | PASS                                                          |

### Exit criteria

Phase 1 may start only after the Phase 0 report is accepted and any `NOT VERIFIED` Android item
is resolved or explicitly waived.

---

## Phase 1 — Game engine

**Status: Complete.**

### Scope

Build the complete, deterministic, pure TypeScript game engine and its tests. No UI work beyond
what is needed to run tests. No persistence, audio, or ads.

### Deliverables

- Board model for a 10×10 grid with immutable cell updates.
- Fifteen normalized shape templates and seeded piece generation (tray of three).
- `validatePlacement`, `canPlacePiece`, and `placePiece` with bounds, overlap, tray, and status
  validation.
- Full-row and full-column detection and clearing, with intersections cleared once and no gravity.
- Scoring: 1 point per placed cell and 10 points per cleared row or column, with no combos or
  streaks.
- Game-over detection when no tray piece fits, evaluated after any tray refill.
- Session state types covering board, tray, score, RNG state, next piece ID, and status.
- A Zustand vanilla store with actions/selectors around the engine, recorded in ADR-006.
- Node-only unit tests for placement, clearing, scoring, generation determinism, game over, and the
  store.
- `npm test` wired through `tsx` and `node:test`.

### Acceptance criteria

| #   | Criterion                                                                           | Status |
| --- | ----------------------------------------------------------------------------------- | ------ |
| 1   | `src/game/engine/` has no React, React Native, Expo, storage, audio, or ads imports | PASS   |
| 2   | All engine functions are pure; RNG is injected as serializable state                | PASS   |
| 3   | A piece can only be placed on in-bounds empty cells while in the playing state      | PASS   |
| 4   | Completed rows and columns clear and score correctly                                | PASS   |
| 5   | Scoring is fixed at 1 per cell and 10 per line, with no combos or streaks           | PASS   |
| 6   | Tray refill is deterministic for a given seed and RNG state                         | PASS   |
| 7   | Game over is detected exactly when no tray piece fits, after refill                 | PASS   |
| 8   | Unit tests cover every rule above and pass with `npm test` (64 tests)               | PASS   |
| 9   | `npm run typecheck`, `npm run lint`, and `npm run doctor` pass                      | PASS   |
| 10  | No UI, persistence, audio, or ads code was added                                    | PASS   |

### Exit criteria

Engine rules are agreed, tested, and stable. No gameplay screen has been built yet.

---

## Phase 2 — Gameplay UI

**Status: Complete.**

### Scope

Turn the engine into a playable portrait Android experience. UI only; no SQLite, no ads, no audio
or haptics beyond what is explicitly deferred to Phase 4. Interaction is tap-to-select and
tap-to-place; drag and rotation are out of scope (ADR-009).

### Deliverables

- Home screen with BlockFlow branding, a short description, Play, and How to Play.
- Game screen with the 10×10 board, three-piece tray, score, pause control, and contextual
  instructions.
- Tap-to-select and tap-to-place interaction with selected-piece highlight and clear
  valid/invalid feedback.
- Pause overlay (Resume, New Game, Home) that disables input without changing engine state.
- Game-over overlay with the final score, Play Again, and Home.
- Theme tokens under `src/theme/` and reusable components under `src/components/`.
- A shared React-bound session through Zustand's `useStore` adapter and precise selectors.
- Accessibility: labels, roles, state, 44×44 dp targets, and stable `testID`s.
- Maestro flows for home, navigation, placement, pause, restart, and returning home.

### Acceptance criteria

| #   | Criterion                                                                      | Status                                                                                                  |
| --- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| 1   | A complete game can be played from start to game over                          | PASS — two automated Android play-throughs to Game Over (Play Again + Home)                             |
| 2   | Screens contain no engine calculations and call store actions only             | PASS                                                                                                    |
| 3   | All visual values come from theme tokens; no repeated hardcoded colors/spacing | PASS                                                                                                    |
| 4   | Tap selection and placement respond immediately on the emulator                | PASS — automated taps land and update state with zero vertical board shift; frame rate not instrumented |
| 5   | Invalid placements and game over are communicated clearly                      | PASS — error copy, retained selection, game-over overlay with final score                               |
| 6   | Pause can be entered and exited, or reset, without corrupting the session      | PASS — Maestro 2.13.0 + UI hierarchy checks (Resume, New Game, and Pause → Home preserving session)     |
| 7   | Orientation stays portrait and the layout works on common phone sizes          | PASS — verified at 1080×2424 (420 dpi) and 720×1280 (320 dpi)                                           |
| 8   | Accessibility labels, roles, state, and touch targets are present              | PASS — ≥44 dp for controls; board cells 21–33 dp by 10-column geometry (documented)                     |
| 9   | No persistence, audio, haptics, or ads were added early                        | PASS                                                                                                    |
| 10  | `typecheck`, `lint`, `doctor`, and engine tests pass                           | PASS                                                                                                    |
| 11  | An Android play-through is recorded in the phase report                        | PASS — Android 16 emulator (`Pixel_9`), Maestro 2.13.0 + UI-hierarchy verification                      |

### Exit criteria

The core loop is fun enough to validate and is ready to persist.

---

## Phase 3 — SQLite persistence

**Status: Complete.**

### Scope

Persist the session and player statistics locally with `expo-sqlite`. No cloud, account, or network.

### Deliverables

- Versioned SQLite schema (`player_stats`, `saved_game`, `completed_games`) and idempotent `PRAGMA user_version` migrations.
- Repositories and runtime snapshot validator in `src/storage/` with app-owned interfaces.
- Save/load current session, best score, total games, and idempotent completion log.
- Resume flow (`Continue Game`) after backgrounding or cold app termination.
- Corrupt/missing save handling with a non-blocking recovery banner that preserves statistics.
- Node unit tests for validation, migrations/transactions (`node:sqlite`), and persistence orchestration.
- Android development build and Maestro persistence verification.

### Acceptance criteria

| #   | Criterion                                              | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Only `src/storage/` imports the SQLite module          | PASS — only `src/storage/database.ts` imports `expo-sqlite`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2   | Screens and components issue no SQL                    | PASS                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 3   | A session survives a cold app restart                  | PASS — verified on `Pixel_9` after `am force-stop` + Maestro `persistence.yaml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 4   | Migrations are versioned and safe to run repeatedly    | PASS — `PRAGMA user_version = 1` tested in `repositories.test.ts` and Android DB                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 5   | Corrupt saves fall back to a new game without crashing | PASS — verified in unit tests and on `Pixel_9` against corrupted `blockflow.db`                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 6   | Saving never blocks input or the render loop           | PASS — serialized async write queue with `AppState` background flush                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 7   | Airplane mode has no effect on saving or loading       | PASS — **Architecture:** 100% local SQLite with zero network dependencies. **Runtime (`Pixel_9`):** verified under Android airplane mode (`airplane_mode_on = 1`, `Active default network: none`): SQLite reads/writes, 5 placements, Home → Continue Game, `am force-stop` + relaunch restoration of board/score/tray, and `best_score`/`total_games` persistence all succeeded offline (debug APK loaded its unbundled JS via USB `adb reverse` `localhost:8081`; embedded-bundle offline launch is verified on the release build in Phase 6) |
| 8   | `typecheck`, `lint`, `doctor`, and tests pass          | PASS — `80/80` tests, `typecheck`, `lint`, and `doctor` pass                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

### Exit criteria

Progress is durable on-device with no network dependency.

---

## Phase 4 — Gameplay polish

**Status: Complete.**

### Scope

Make the game feel finished: sound, haptics, animation, and final accessibility behavior.

### Deliverables

- Sound effects for selection, placement, invalid placement, clear, game over, and UI buttons via
  a bounded `expo-audio` pool and local WAV assets (`assets/audio/`), with a persisted mute setting.
- Haptic feedback for selection, placement, clears, invalid moves, game over, and UI buttons via
  `expo-haptics`, with a persisted settings toggle.
- Animated placement, non-delaying line-clear highlight, invalid-move micro-shake, and tray
  selection transitions via Reanimated 4 (`transform`/`opacity` on the UI thread).
- Reduced-motion behavior via `useReducedMotion()` that removes scale/shake motion while keeping
  gentler opacity cues.
- SQLite schema v2 (`player_settings`) migration and repository/service persistence for toggles.
- Prettier (`3.10.2`) and `eslint-config-prettier` tooling across the repository.

### Acceptance criteria

| #   | Criterion                                                           | Status                                                                                                                               |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Audio and haptics are behind adapters; the engine imports neither   | PASS — isolated in `src/audio/` and `src/haptics/`                                                                                   |
| 2   | Sound and haptics can each be disabled and the setting persists     | PASS — verified in Node (`89/89`), Maestro `settings-and-feedback.yaml`, and Android SQLite v2 `player_settings`                     |
| 3   | Animations do not drop frames on the target device                  | PASS (functional/UI-thread design) — UI-thread `transform`/`opacity` transitions verified smooth on `Pixel_9`; FPS not instrumented  |
| 4   | Reduced motion is respected                                         | PASS — `useReducedMotion()` verified by inspection in `grid-cell.tsx`, `game-board.tsx`, and `piece-tray.tsx` (OS toggle not tested) |
| 5   | A full game remains playable with sound/haptics disabled or failing | PASS — verified in Node mock failure tests and Maestro/Android play-throughs with toggles OFF and ON                                 |
| 6   | No ad code was added early                                          | PASS                                                                                                                                 |
| 7   | `typecheck`, `lint`, `doctor`, and tests pass                       | PASS — `format:check`, `typecheck`, `lint`, `doctor`, and `89/89` tests pass                                                         |

### Exit criteria

The game feels polished and is ready for Phase 4C drag-and-drop and visual refinement.

---

## Phase 4C — Drag-and-Drop & Visual Refinement

**Status: In progress** *(Android rebuild, swipe verification, and screenshot review next)*.

### Scope

Replace tap-only placement with responsive UI-thread drag-and-drop as the primary interaction (keeping
accessible tap-to-place fallback), upgrade block/board/tray presentation with tactile 3D layered
native Views, and add a synchronized ~300–450 ms pre-clear line-clear glow/dissolve animation without
delaying engine updates or SQLite persistence. Phase 5 and Phase 6 remain explicitly ON HOLD.

### Deliverables

- `GestureHandlerRootView` root setup plus RNGH v3 `usePanGesture` / `useTapGesture` /
  `useExclusiveGestures` drag-and-drop on every tray piece with accessible tap fallback.
- Pure framework-free coordinate mapping, drag lifecycle state machine, and deduplicated line-clear
  presentation helpers in `src/utils/` (`board-coordinates.ts`, `drag-state.ts`,
  `line-clear-transition.ts`) with Node unit tests.
- UI-thread floating drag piece overlay (`floating-drag-piece.tsx`) with upward finger clearance,
  proportional grab offsets, return-to-tray spring animation, and live valid/invalid ghost previews.
- Tactile layered `BlockTile` primitive (`block-tile.tsx`), recessed board wells, framed tray slot
  polish, and two-stage pre-clear line-clear highlight/dissolve transitions (`grid-cell.tsx`,
  `game-board.tsx`, `game-header.tsx`).
- Drag-specific Maestro flow (`.maestro/drag-and-drop.yaml`), automated Android swipe verification,
  and visual screenshot review across `Pixel_9` and compact `720×1280` @ `320 dpi`.

### Acceptance criteria

| #   | Criterion                                                                  | Status      |
| --- | -------------------------------------------------------------------------- | ----------- |
| 1   | Primary drag-and-drop placement with live preview and valid/invalid states | In progress |
| 2   | Coordinate mapping preserves grab offsets and avoids silent clamping       | PASS (unit) |
| 3   | Tactile 3D `BlockTile` reused across board, tray, floating, ghost previews | In progress |
| 4   | Synchronized line-clear dissolve preserves intersections once without delay | In progress |
| 5   | Existing persistence, audio, haptics, and engine rules preserved           | In progress |
| 6   | Android gesture + compact layout + screenshot verification                 | Pending     |
| 7   | `format:check`, `typecheck`, `test`, `lint`, and `doctor` pass             | Pending     |

---

## Phase 5 — Rewarded advertisements

**Status: Not started (ON HOLD).**

### Scope

Add optional rewarded ads through an isolated adapter. Never required for gameplay.

### Deliverables

- `src/ads/` adapter around the chosen Google AdMob React Native package.
- One clearly labeled rewarded placement (for example, an optional extra life or bonus).
- Verified-completion reward flow through a store action.
- Idempotent reward handling and failure/no-fill/cancel paths.
- Offline behavior: no ad requests block play; ads simply unavailable.
- Privacy/consent handling required by the chosen SDK and target regions.
- Development/test ad unit configuration separated from production.

### Acceptance criteria

| #   | Criterion                                                     |
| --- | ------------------------------------------------------------- |
| 1   | The engine has no ad imports or ad concepts                   |
| 2   | Ads are opt-in and the full game works with ads unavailable   |
| 3   | Rewards are granted only on verified completion, exactly once |
| 4   | Ad failures, no-fill, and cancellation degrade to a no-op     |
| 5   | No ad call blocks startup, input, saving, or gameplay         |
| 6   | Test ad units are used outside production builds              |
| 7   | Required consent/privacy flow is implemented                  |
| 8   | `typecheck`, `lint`, `doctor`, and tests pass                 |

### Exit criteria

Monetization is optional, isolated, and safe offline.

---

## Phase 6 — QA and Android release

**Status: Not started (ON HOLD).**

### Scope

Harden, verify, and ship the first Android release.

### Deliverables

- Test plan covering engine, UI, persistence, offline mode, and ads.
- Fixes for all release-blocking defects with regression tests.
- Release configuration: version bump, Android version code, icons, splash, permissions.
- EAS build/submit configuration and a signed Android App Bundle.
- Internal test track rollout and a production readiness checklist.
- Release notes and a final architecture/status update.

### Acceptance criteria

| #   | Criterion                                                                 |
| --- | ------------------------------------------------------------------------- |
| 1   | Full play-through passes on at least one emulator and one physical device |
| 2   | Airplane-mode play, save, and resume pass                                 |
| 3   | No crashes or blocking errors in the test plan                            |
| 4   | Release build installs and launches from a signed AAB/APK                 |
| 5   | Permissions are minimal and justified                                     |
| 6   | Ads and consent behave correctly when offline and when no-fill            |
| 7   | Version name/code are final and store metadata is complete                |
| 8   | Documentation reflects the shipped state                                  |
| 9   | `typecheck`, `lint`, `doctor`, and all tests pass                         |

### Exit criteria

The release is approved for the Play Store, with a rollback plan and known-issues list.

---

## Cross-phase rules

- Only one phase is active at a time.
- No phase may add dependencies reserved for a later phase.
- Every phase ends with a completion report in the format defined in `AGENTS.md`.
- Any architecture change is recorded as an ADR in `docs/ARCHITECTURE.md` before implementation.
- The README status table and this roadmap are updated at the end of each phase.
