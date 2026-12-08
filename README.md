# BlockFlow

BlockFlow is an **offline-first block puzzle game for Android**, built with
[Expo](https://expo.dev) and [React Native](https://reactnative.dev). The player places
polyomino pieces on a grid, clears full rows and columns, and keeps the board alive for as long
as possible. The complete core game runs without a network connection.

|               |                                                      |
| ------------- | ---------------------------------------------------- |
| Platform      | Android first, portrait orientation                  |
| Framework     | Expo SDK 58, React Native 0.88, Expo Router 58       |
| Language      | TypeScript (strict)                                  |
| Package ID    | `com.blockflow.game` (provisional)                   |
| Monetization  | Rewarded advertisements, planned for Phase 5         |
| Current phase | **Phase 4C — Drag-and-drop gameplay & visual refinement** (in validation; Phase 5–6 on hold) |

## Game concept

BlockFlow is a calm, session-based puzzle game. Each turn offers a small tray of block pieces.
There is no timer and no pressure to spend money: the challenge is spatial planning and keeping
enough space open for the pieces that come next.

### Core gameplay rules

These rules are implemented by the Phase 1 engine and covered by automated tests.

1. The board is a 10×10 grid of empty cells.
2. A tray holds exactly three pieces. Pieces are polyominoes of one to four cells drawn from a
   catalog of 15 predefined shapes.
3. The player drags any piece from the tray over the 10×10 board with a live floating preview
   and valid/invalid footprint indicator (with tap-to-select and tap-to-place kept as an accessible
   fallback). The resolved placement origin is the top-left corner of the block's bounding box.
   Rotation is not part of the game.
4. A placement is valid only when every occupied cell of the piece lands on an in-bounds, empty
   cell. Pieces cannot overlap or hang off the board, the piece must still be in the tray, and the
   game must be in the playing state.
5. Pieces cannot be rotated, flipped, or pulled down by gravity in the initial release.
6. After a valid placement, every fully occupied row and column is cleared. A simultaneous row and
   column counts as two lines, and intersections are cleared once.
7. The player scores 1 point per placed cell and 10 points per cleared row or column. There are no
   combo multipliers or streak bonuses in the initial release.
8. When all three tray pieces have been consumed, the next deterministic tray is generated.
9. The game ends when none of the remaining tray pieces fits anywhere on the board. A fresh tray
   is generated before game over is checked.
10. The game is fully playable offline. No login, cloud save, or network request is required.

## Technology stack

- **Expo SDK 58** with **React Native 0.88** and the New Architecture.
- **TypeScript 6** in strict mode.
- **Expo Router 58** for file-based navigation under `src/app/`.
- **npm** with a committed `package-lock.json`.
- **ESLint + Prettier** via `eslint-config-expo`, `eslint-config-prettier`, and `prettier` (`3.10.2`,
  configured in `.prettierrc.json`).
- **Zustand 5** for the vanilla application store, bound to React with the official `useStore`
  adapter and precise selectors.
- **Node's test runner** through `tsx`, so engine and store tests need no simulator or native
  transform.
- **Expo SQLite** (`expo-sqlite` ~58.0.18) for offline-first local session persistence, schema
  migrations, and completion statistics.
- **Expo Audio** (`expo-audio` ~58.0.12, with peer `expo-asset` ~58.0.21) and **Expo Haptics**
  (`expo-haptics` ~58.0.8) for optional offline sound effects and tactile feedback.
- **React Native Reanimated** (`4.7.1`), **React Native Worklets** (`0.13.0`), and **React Native
  Gesture Handler** (`~3.3.0`, v3 hooks + `GestureHandlerRootView`) for UI-thread drag-and-drop,
  floating previews, placement/invalid feedback, and synchronized line-clear dissolve transitions
  with reduced-motion support.
- Planned: a rewarded-ad SDK (Phase 5).

The project uses Continuous Native Generation (CNG): `android/` and `ios/` are generated on
demand and are not committed. Native configuration lives in `app.json`.

## Installation

Requirements:

- Node.js 22 LTS (tested with Node 22.22.0) and npm 10+
- For Android: Android Studio with an emulator, **or** a physical Android device with USB
  debugging enabled
- Java 17 for local Android builds

```bash
git clone <repository-url>
cd BlockFlow
npm install
```

## Development commands

| Command                | Purpose                                                                 |
| ---------------------- | ----------------------------------------------------------------------- |
| `npm run start`        | Start the Metro development server                                      |
| `npm run android`      | Build and launch a local Android development build (`expo run:android`) |
| `npm run android:go`   | Open the project in Expo Go (temporary fallback)                        |
| `npm run ios`          | Build and launch on iOS (not a Phase 0 target)                          |
| `npm run web`          | Start the web build                                                     |
| `npm run lint`         | Run ESLint through Expo                                                 |
| `npm run format`       | Format project files with Prettier                                      |
| `npm run format:check` | Verify Prettier formatting without modifying files                      |
| `npm test`             | Run the engine and store tests with Node and `tsx`                      |
| `npm run typecheck`    | Run `tsc --noEmit`                                                      |
| `npm run doctor`       | Run `expo-doctor`                                                       |
| `npm run config`       | Print the resolved Expo configuration                                   |

## Android development

### Development build (preferred)

```bash
# Start an emulator or connect a device, then:
adb devices
npm run android
```

The first run generates the native Android project, compiles it with Gradle, installs the app, and
starts Metro. Subsequent JavaScript changes hot reload. Re-run after changing `app.json`, adding a
config plugin, or adding native code.

### Expo Go (temporary fallback)

```bash
npm run android:go
```

Expo Go only works while the project has no custom native modules. BlockFlow is currently
Expo Go compatible, but the project standard is a development build. Do not add a native
dependency just to prove a build works.

### Verification checklist

```bash
npm run format:check
npm run typecheck
npm test
npm run lint
npm run doctor
npm run config
npm run android
```

Record whether the app was tested on an emulator or a physical device. These are not equivalent.

### UI automation (optional)

Maestro flows live in `.maestro/` and target the development build on a connected emulator:

```bash
maestro test .maestro/home.yaml
maestro test .maestro/gameplay.yaml
maestro test .maestro/navigation.yaml
maestro test .maestro/persistence.yaml
maestro test .maestro/settings-and-feedback.yaml
maestro test .maestro/drag-and-drop.yaml
```

Maestro is a developer tool, not an app dependency. The flows use stable `testID` values and do
not require network access.

## Project structure

Implemented through Phase 4:

```text
src/
  app/
    _layout.tsx          Root stack layout, startup hydration, audio lifecycle, background flush
    index.tsx            Home route: Continue Game, New Game, Best Score, Settings, How to Play
    game.tsx             Gameplay route: board, tray, score, pause and game-over overlays
  audio/                 Bounded Expo Audio cue adapter, local source map, and unit tests
  components/            Shared UI: board, cells, tray, header, buttons, settings toggles, modals
  game/
    engine/              Pure rules: board, shapes, placement, clears, scoring, RNG, game over
    state/               Zustand vanilla store, selectors, and coordinated session actions
  haptics/               Expo Haptics adapter and unit tests
  hooks/
    use-game-store.ts    Typed React subscription to the shared session
    use-persistence.ts   Typed React subscription to hydration state, stats, and settings
  storage/               SQLite connection, v1–v2 migrations, validator, repositories, persistence
  theme/                 Colors, 3D tile tones, shadows, spacing, radii, and typography tokens
  utils/                 Framework-free coordinate mapper, drag lifecycle, line-clear presentation helpers
.maestro/                UI automation flows for the development build
assets/
  audio/                 Six bundled local WAV sound effects
  images/                App icon, adaptive icon, splash screen, favicon
docs/
  ARCHITECTURE.md        Layer boundaries, presentation decisions, offline and ads design
  ROADMAP.md             Phase plan and acceptance criteria
  DEVELOPMENT_WORKFLOW.md  How humans and agents collaborate
AGENTS.md                Authoritative instructions for all agents
app.json                 Expo configuration
```

Planned additions, introduced only when their phase begins:

```text
src/ads/                 Rewarded-ad adapter
tests/                   Shared test fixtures
```

`src/app/` contains routes only. Game logic, state, storage, and UI components live outside it.

## Documentation

- [`AGENTS.md`](AGENTS.md) — rules that OpenCode, Google Antigravity, GitHub Copilot, and every
  other agent must follow.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — layers, data flow, offline-first design, future ads.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — phases 0–6 with scope, deliverables, and acceptance criteria.
- [`docs/DEVELOPMENT_WORKFLOW.md`](docs/DEVELOPMENT_WORKFLOW.md) — how planning, implementation,
  review, and validation are divided between ChatGPT, OpenCode, Google Antigravity, GitHub Copilot,
  Expo skills, and A2UI skills.

## Roadmap

| Phase | Scope                                              | Status       |
| ----- | -------------------------------------------------- | ------------ |
| 0     | Project foundation and agent setup                 | **Complete** |
| 1     | Pure TypeScript game engine, store, and unit tests | **Complete** |
| 2     | Gameplay UI and interactions                       | **Complete** |
| 3     | SQLite persistence and resume                      | **Complete** |
| 4     | Polish: sound, haptics, animation, accessibility   | **Complete**   |
| 4C    | Drag-and-drop gameplay & visual refinement         | **In progress** |
| 5     | Rewarded advertisements                            | **On hold**    |
| 6     | QA and Android release                             | **On hold**    |

See [`docs/ROADMAP.md`](docs/ROADMAP.md) for full acceptance criteria.

## Current implementation status

**Phase 4 is complete.** The repository contains:

- An Expo SDK 58 TypeScript project using Expo Router, running from `src/app/`.
- Strict TypeScript, ESLint (`eslint-config-expo` + `eslint-config-prettier`), and project-wide
  Prettier (`3.10.2`, `.prettierrc.json`, `.prettierignore`, `npm run format` / `format:check`).
- Portrait orientation, the `BlockFlow` display name, and the provisional Android package
  `com.blockflow.game`.
- A pure TypeScript engine in `src/game/engine/` with a 10×10 board, 15 normalized shapes, a
  three-piece tray, seeded mulberry32 generation, placement validation, row/column clearing,
  simple scoring, and game-over detection.
- A Zustand vanilla store in `src/game/state/` with actions (`newGame`, `restoreGame`,
  `placePieceAt`), read-only selectors, and a module-level session coordinated with `src/storage/`,
  `src/audio/`, and `src/haptics/`.
- Offline-first SQLite persistence in `src/storage/` using `expo-sqlite` (`~58.0.18`), WAL mode,
  `PRAGMA user_version = 2` migrations (`player_stats`, `saved_game`, `completed_games`,
  `player_settings`), strict runtime validation, serialized write ordering, `AppState` background
  flushing, idempotent game-over completion tracking, and corruption recovery.
- Lightweight UI-thread animations (`react-native-reanimated` `4.7.1`) for tray selection, placed
  cells, non-delaying line-clear flash overlays, and invalid-placement micro-shake, all respecting
  `useReducedMotion()`.
- Local bundled WAV sound effects (`assets/audio/*.wav`) played via a bounded 6-player `expo-audio`
  pool (`src/audio/`) with silent-mode respect and `AppState` lifecycle disposal, plus optional
  tactile feedback (`src/haptics/` via `expo-haptics` `AndroidHaptics` / cross-platform fallbacks).
- Persisted `Sound` and `Haptics` toggles (defaulting to ON) accessible on both the Home screen and
  the Pause overlay.
- App icons and the splash screen still use the Expo template artwork; final BlockFlow branding
  belongs to Phase 6 release polish.
- Five Maestro flows under `.maestro/` (`home.yaml`, `gameplay.yaml`, `navigation.yaml`,
  `persistence.yaml`, `settings-and-feedback.yaml`) verified with Maestro 2.13.0.
- 89 Node tests (64 Phase 1 engine/store tests + 19 storage/settings/validator tests + 6
  audio/haptics adapter tests) pass with `npm test`. `npm run format:check`, `npm run typecheck`,
  `npm run lint`, and `npm run doctor` pass.
- No ads, authentication, or backend code.

Phase 4 was exercised on an **Android 16 emulator (`Pixel_9`)** with a rebuilt local development
build including `expo-audio`, `expo-asset`, `expo-haptics`, and `react-native-reanimated`: all
five Maestro
2.13.0 flows passed, and automated Android checks verified line-clear feedback, invalid feedback,
game over and restart, SQLite v2 `player_settings` persistence, minimal permissions (no
`RECORD_AUDIO`), and compact `720×1280` (`320 dpi`) layout fit. No physical-device testing or frame
profiling was performed.

Phase 5 adds optional rewarded advertisements behind an isolated `src/ads/` adapter.
