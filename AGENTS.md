# BlockFlow — Agent Instructions

This file is the **authoritative source of truth** for every AI agent working on BlockFlow,
including OpenCode and GitHub Copilot. If another instruction file, prompt, or habit contradicts
this document, this document wins. Update it deliberately; do not bypass it.

`README.md` explains the product. `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, and
`docs/DEVELOPMENT_WORKFLOW.md` provide detail. This file defines the rules.

---

## 1. Project overview

BlockFlow is an **offline-first Android casual block puzzle game** built with Expo and React
Native. The player drags polyomino pieces onto a grid, clears full rows and columns, and keeps
playing until no remaining piece fits. Rewarded advertisements are planned for a later phase and
are never required to play.

Current status: **Phase 4C — Drag-and-drop gameplay, tactile block visuals, and line-clear transitions
implemented (Android verification pending).** The pure engine, Zustand store, drag-and-drop and
accessible tap gameplay UI, tactile `BlockTile` system, pre-clear line-clear animations, SQLite
persistence/settings, Prettier formatting, Expo Audio SFX, and Expo Haptics adapters are
implemented. Phase 5 (Ads) and Phase 6 (Release) remain explicitly ON HOLD.

## 2. Technology stack

| Concern         | Choice                                            | Status      |
| --------------- | ------------------------------------------------- | ----------- |
| Runtime         | Expo SDK 58 (`expo` ~58.1.1)                      | Installed   |
| React Native    | 0.88.1                                            | Installed   |
| Language        | TypeScript 6.0 (strict)                           | Configured  |
| Navigation      | Expo Router 58 (`src/app/`)                       | Configured  |
| UI              | React Native core + Expo modules + Reanimated 4 + Gesture Handler 3 | Implemented |
| State           | Zustand 5 vanilla store (`src/game/state/`)       | Installed   |
| Formatting      | Prettier (`3.10.2`) + `eslint-config-prettier`    | Configured  |
| Testing         | Node `node:test` through `tsx`                    | Configured  |
| Persistence     | `expo-sqlite`                                     | Implemented |
| Audio           | `expo-audio`                                      | Implemented |
| Haptics         | `expo-haptics`                                    | Implemented |
| Ads             | Google AdMob through a React Native AdMob package | Phase 5     |
| Target platform | Android first, portrait orientation               | Configured  |

- Package manager: **npm** (`package-lock.json` is authoritative). Do not switch package managers.
- App display name: **BlockFlow**. Provisional Android package: **`com.blockflow.game`**.
- The project uses Continuous Native Generation (CNG). `android/` and `ios/` are generated and
  git-ignored; never edit them by hand. Configure native behavior in `app.json` or config plugins.

## 3. Repository layout

Implemented today:

```text
src/app/                 Expo Router routes only (_layout.tsx, index.tsx, game.tsx)
src/components/          Reusable UI primitives and modals
src/game/engine/         Pure TypeScript game rules and colocated unit tests
src/game/state/          Zustand store, actions, selectors, and session coordinator
src/storage/             SQLite connection, migrations, validator, repositories, persistence service
src/audio/               Bounded Expo Audio cue adapter and tests
src/haptics/             Expo Haptics adapter and tests
src/hooks/               Reusable React hooks (use-game-store.ts, use-persistence.ts)
src/theme/               Design tokens and theme entry point
src/utils/               Framework-free helpers (board coordinate mapping, drag state, line-clear transitions)
assets/audio/            Bundled local WAV sound effects
assets/images/           App icon, adaptive icon, splash, favicon
docs/                    Architecture, roadmap, development workflow
```

Planned when the relevant phase starts (do not create empty placeholders now):

```text
src/ads/                 Rewarded-ad adapter (Phase 5)
tests/                   Cross-cutting test fixtures if colocated tests need them
```

`src/app/` is routes-only. Components, hooks, helpers, and game code never live there. Prefer the
`@/*` alias (`./src/*`) over long relative paths.

## 4. Architecture rules (non-negotiable)

1. **Game logic is independent of React Native UI.** `src/game/engine/` must not import `react`,
   `react-native`, `expo-*`, or any UI/storage/ads module. It is plain TypeScript.
2. **Screens never access SQLite.** Only repositories in `src/storage/` may import the database
   module. Screens and UI components call store actions or a service layer, never SQL directly.
3. **Game state changes only through approved store actions.** No component mutates engine state,
   store state, or persisted state directly. Selectors read; actions write.
4. **Business logic is testable without rendering components.** Rules take plain input and return
   plain output. Inject randomness and time so tests are deterministic.
5. **Screens contain no game-engine calculations.** No scoring, placement validation, line-clear
   detection, piece generation, or game-over checks inside route or component files.
6. **Offline gameplay never depends on network connectivity.** The full core loop must work in
   airplane mode. No network call may block startup, input, scoring, or saving.
7. **Ads never modify game-engine state directly.** An ad adapter reports an outcome; a store
   action validates and applies any reward. Game rules remain unaware of advertising.
8. **No unnecessary abstractions or dependencies.** Add a layer, package, or wrapper only when a
   current-phase requirement demands it. Duplication is acceptable until the second real use.
9. **Never introduce unapproved features.** Build only what the current phase specifies. No
   speculative hooks, settings, analytics, accounts, backends, or monetization before their phase.
10. **The engine owns truth.** UI reflects engine/store state; it does not keep a second copy of
    authoritative game state.

### Layer boundaries

```text
src/app (routes) and src/components (UI)
        │  read selectors, dispatch actions
        ▼
src/game/state (store, actions, selectors)
        │  calls pure functions              │  calls adapters
        ▼                                    ▼
src/game/engine (pure rules)          src/storage / src/ads / src/audio
                                             │
                                             ▼
                                     platform / native modules
```

- Dependencies point **downward**. An upper layer may import a lower layer; never the reverse.
- `src/game/engine` may depend only on plain TypeScript types and utilities.
- `src/game/state` may depend on the engine and adapters.
- UI may depend on the store, theme, components, and hooks.
- Adapters may depend on native/Expo modules, but must expose a small app-owned interface.

## 5. Coding conventions

- File and folder names: **kebab-case** (`game-board.tsx`, `use-haptics.ts`).
- Route files use `default export` (Expo Router requirement). Reusable components and helpers use
  **named exports**.
- One primary responsibility per file. Colocate a screen's private components with the screen;
  promote to `src/components/` only when reused by a second screen.
- Keep `StyleSheet.create` at the bottom of the component file. No separate style files unless the
  styles are genuinely shared.
- Prefer `function` declarations for named functions and arrow functions for callbacks.
- Use `Platform.select` for small platform differences; use `.ios.tsx` / `.android.tsx` /
  `.web.tsx` files for larger ones. Native Android behavior is the default target.
- Import order: external packages, then `@/` aliases, then relative imports, then styles/types.
- No `console.log` in committed gameplay code. Use a deliberate logger only when a phase requires
  it; remove debug output before completion.
- No commented-out code, dead branches, `TODO` placeholders for future phases, or magic numbers.
  Name constants and keep engine tuning values in `src/game/engine/constants.ts`.
- Accessibility is part of the definition of done: interactive elements need a role, label, and
  pressed/disabled state. Touch targets must be at least 44×44 dp.
- **Formatting (Prettier):** All new and modified code, config, tests, Maestro YAML, and docs must
  follow Prettier (`.prettierrc.json`, pinned `prettier@3.10.2`, integrated with ESLint via
  `eslint-config-prettier`). Run `npm run format:check` before completing a task and `npm run
format` when formatting is needed. Do not manually introduce conflicting formatting styles, and
  do not change `.prettierrc.json` without documenting the decision in `docs/ARCHITECTURE.md`.

## 6. TypeScript standards

- `strict: true` is mandatory. Do not weaken `tsconfig.json` to make an error disappear.
- No `any`, no implicit `any`, no non-null assertions (`!`) used to silence the compiler, and no
  `@ts-ignore` / `@ts-expect-error` without a comment explaining why no typed alternative exists.
- Prefer `type` for object shapes and unions; use `interface` when extension is intended.
- Model game states with discriminated unions rather than boolean flags. Make invalid states
  unrepresentable where practical.
- Engine data is `readonly`; actions return new values instead of mutating inputs.
- Use explicit return types for exported functions and public store actions.
- Validate external input (persisted data, ad results, route params) at the boundary; do not trust
  it. Keep validation pure and testable.
- Run `npm run typecheck` before declaring any task complete.

## 7. Expo and React Native rules

Expo changes quickly. **Do not write Expo or React Native code from memory.**

1. Read the installed SDK version in `package.json`.
2. Read the versioned docs under `https://docs.expo.dev/versions/v58.0.0/` (or use the local docs
   from the Expo agent CLI).
3. Consult `https://docs.expo.dev/llms.txt` for cross-cutting guidance and known LLM corrections.

Operational rules:

- Install packages with `npx expo install <package>` so versions match the SDK. Never use a bare
  `npm install <package>` for Expo/React Native packages.
- Prefer official Expo modules over community packages. Confirm a package supports SDK 58 and the
  New Architecture before adding it.
- Expo Go can only run modules bundled into Expo Go. A library with custom native code requires a
  development build.
- Never add a native dependency purely to prove that a build works.
- Keep `app.json` as the source of native configuration. Do not hand-edit generated `android/`.
- Portrait orientation is a product requirement. Do not introduce landscape layouts.
- Android is the primary target. Test Android first; do not claim iOS or physical-device testing
  unless it actually happened.

Commands (from the repository root):

```bash
npm install                 # install exact locked dependencies
npm run start               # start Metro
npm run android             # local Android development build (prebuild + run)
npm run android:go          # Expo Go fallback
npm run lint                # ESLint via Expo
npm run format              # format supported files with Prettier
npm run format:check        # verify Prettier formatting without writing
npm test                    # Node test runner for engine and store tests
npm run typecheck           # tsc --noEmit
npm run doctor              # expo-doctor
npm run config              # print resolved Expo config
```

## 8. Skill-first development (mandatory)

Before implementing, discover skills instead of assuming they exist.

1. **Identify the task area** (project setup, navigation, UI, animation, persistence, builds,
   updates, etc.).
2. **Discover installed skills.** Use the agent's skill mechanism and/or
   `npx --yes @expo/agent-cli@latest skills:list`. Do not invent skill names.
3. **Read the full instructions** of each relevant skill. A skill's guidance overrides generic
   habits, but this file's architecture rules override a skill when they conflict.
4. **Use the A2UI skills for UI conventions.** A2UI is an agent-generated UI protocol, not a
   general React Native component library. As of Phase 0 there is **no official React Native
   renderer**, so:
   - Do not install `@a2ui/*` packages or add an A2UI runtime without an approved design and an
     ADR in `docs/ARCHITECTURE.md`.
   - Do not use A2UI for the core game board, drag interactions, or any frame-sensitive gameplay
     UI.
   - Follow A2UI's durable principles where relevant: catalog-based component vocabulary, data
     driven layout, trusted host components, no executable code from an agent, semantic tokens,
     and accessibility.
5. **Verify APIs against SDK 58 docs.** Do not copy APIs from older tutorials or from memory.
6. **Record the skills you used** (exact names) and why, in the completion report.

Current skills positively identified in this environment and relevant to BlockFlow:

| Skill                    | Relevance                                                              |
| ------------------------ | ---------------------------------------------------------------------- |
| `expo-overview`          | Entry point; routes Expo work and shared setup rules                   |
| `expo-project-structure` | `src/app` routes-only layout and folder conventions                    |
| `expo-router`            | Navigation, stacks, route structure                                    |
| `expo-design-system`     | Theme tokens and component conventions (Phase 2)                       |
| `expo-native-ui`         | Native Android styling and controls (Phase 2)                          |
| `expo-animation`         | Gestures and motion for block placement (Phase 2/4)                    |
| `expo-ui`                | Native controls where appropriate; not for the game board              |
| `expo-dev-client`        | Development builds (only if native code is added)                      |
| `eas-app-stores`         | Builds and Android release (Phase 6)                                   |
| `a2ui`                   | Agent-generated UI protocol and conventions (not a runtime dependency) |
| `a2ui-migration`         | Only if an A2UI version migration is ever undertaken                   |

This table is a verified snapshot, not a fixed allow-list. Re-discover skills each session.

## 9. Repository inspection (before every change)

1. Read `AGENTS.md`, `README.md`, and the relevant `docs/` files.
2. Run `git status` and inspect recent commits. Preserve uncommitted user work.
3. Read `package.json`, `app.json`, `tsconfig.json`, and the files you intend to touch.
4. Determine whether the project already has the capability you are about to add. Do not duplicate
   or replace existing configuration blindly.
5. Never delete or reset Git history, run `git reset --hard`, force-push, or rewrite unrelated
   files.
6. Never modify directories outside the project. Do not touch generated `android/` or `ios/`.
7. Do not commit unless the user explicitly asks. Do not create tags or push.
8. If instructions conflict or existing work is ambiguous, stop and report instead of guessing.

## 10. Phase-based implementation

The agreed phases are defined in `docs/ROADMAP.md`. Work on **one phase at a time**.

- Implement only the current phase's scope. Do not start the next phase automatically.
- Do not add code, folders, dependencies, or configuration reserved for a later phase.
- Every phase must leave the app building, type-checking, and launching.
- Update `README.md` "Current implementation status" and the roadmap status when a phase ends.
- If a phase reveals that an earlier decision is wrong, stop and document the proposed change
  before implementing it.
- A phase is complete only when all of its acceptance criteria pass or are honestly marked
  `NOT VERIFIED` with a blocker and a concrete completion command.

## 11. Testing requirements

- Game rules must be tested as pure functions: placement validity, row/column clearing, scoring,
  piece generation (with a seeded RNG), and game-over detection.
- Determinism is required: inject RNG and clock; never call `Math.random()` or `Date.now()` inside
  engine rules.
- Colocate unit tests beside the code they test (`scoring.ts` → `scoring.test.ts`), or use
  `tests/` for shared fixtures. Do not put tests in `src/app/`.
- Tests must not require a simulator, emulator, network, or real device.
- Phase 1 uses Node's built-in test runner through `tsx`, wired through `npm test`. Do not add
  `jest-expo` unless a future UI test need justifies it.
- Every bug fix gets a regression test. Do not lower coverage by deleting assertions.
- UI tests are optional and must not become the only proof that game rules work.
- Before completion, run the phase's tests, `npm run format:check`, `npm run typecheck`,
  `npm run lint`, and `npm run doctor`. Report actual results.

## 12. Dependency management

- Add a dependency only when the current phase requires it and an Expo-supported option does not
  already exist.
- Use `npx expo install` for Expo/React Native packages. Use `npm install --save-dev` only for
  tooling.
- Pin with the versions Expo resolves; do not manually upgrade SDK-coupled packages.
- After adding a native package, verify it supports the New Architecture and document whether it
  requires a development build.
- Never add a package for a feature that is not in the current phase.
- If a package is removed, update `app.json` plugins, `package-lock.json`, docs, and imports in the
  same change.
- Run `npx expo install --check` / `npx expo-doctor` after dependency changes.

## 13. Documentation requirements

- Update the relevant document whenever behavior, architecture, commands, dependencies, or phase
  status changes.
- Keep facts in one place: product rules in `README.md`, boundaries and flows in
  `docs/ARCHITECTURE.md`, schedule and acceptance criteria in `docs/ROADMAP.md`, and agent
  collaboration in `docs/DEVELOPMENT_WORKFLOW.md`.
- Documentation must distinguish **implemented** from **planned** work. Never describe planned
  functionality in the present tense.
- Record significant technical decisions as short ADR-style entries in `docs/ARCHITECTURE.md`
  (context, decision, consequence).
- Update the completion report with the exact files changed. Do not claim verification that was
  not performed.

## 14. Agent coordination

### Roles

| Agent                  | Responsibility                                                                                                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ChatGPT**            | Architecture, technical decisions, prompts, and final review. Does not edit application code directly.                                                                                  |
| **OpenCode**           | Primary implementation agent: repository inspection, code, configuration, tests, documentation, and validation.                                                                         |
| **Google Antigravity** | Alternative implementation agent for visual development, UI iteration, and independent verification. Follows the same phase, ownership, architecture, and validation rules as OpenCode. |
| **GitHub Copilot**     | Targeted implementation assistance and independent code review.                                                                                                                         |
| **Expo skills**        | Official Expo/React Native implementation guidance.                                                                                                                                     |
| **A2UI skills**        | UI design and composition guidance; not a React Native component library and not a gameplay runtime.                                                                                    |

Humans own product decisions and final acceptance. No agent approves its own scope change.

### Coordination rules (all agents)

1. **`AGENTS.md` is binding for every agent.** Read it, `README.md`, and the relevant `docs/`
   files before acting. A tool-specific instruction file never overrides this document.
2. **One implementation owner per task.** Two agents must never modify the same feature, file, or
   phase simultaneously.
3. **Inspect the repository before modifying files.** Run `git status`, read recent commits, and
   preserve uncommitted work. If another agent's changes touch the same files, stop and coordinate.
4. **Review independently without editing.** Reviewers inspect and report; they do not modify the
   owner's implementation or push fixes during review. The owner applies feedback or explicitly
   hands ownership over.
5. **Report actual validation results.** Every agent records the exact commands it ran and their
   real output. Anything not run is `NOT VERIFIED`.
6. **Document architectural decisions.** Significant choices are recorded as ADRs in
   `docs/ARCHITECTURE.md` before or with implementation.
7. **Escalate conflicts.** If two agents produce conflicting changes, preserve both, stop, and ask
   the human which direction to take.

### Handoff and continuity

- Before handoff, write a short brief: goal, files in scope, constraints, acceptance criteria, and
  known risks. Do not hand off a half-applied refactor.
- When a different agent continues the work, first re-read `AGENTS.md`, re-run repository
  inspection, and read the last completion report.
- Ownership transfers explicitly: the current owner states "handed off" and names the new owner.
  Silent takeover is not allowed.

### Agent instruction surfaces

- All agents use this `AGENTS.md` as the single shared source of truth.
- **Google Antigravity** natively discovers workspace rules from `AGENTS.md`, `GEMINI.md`, or
  `.agents/rules/*.md` in the repository root or a parent folder. The root `AGENTS.md` is therefore
  loaded automatically; no proprietary Antigravity rules file is required. Antigravity also
  supports custom agents and skills (for example under `.agents/`); if any are added they must not
  contradict this document and must not be committed without a current-phase requirement.
- **GitHub Copilot** reads `.github/copilot-instructions.md`, which points back to this file.
- Other tools must be configured to read this file or the corresponding `docs/` documents. Do not
  create a second, divergent copy of the rules for a tool.

### Tools and skills

- ChatGPT owns requirements, architecture decisions, and prompts. OpenCode is the primary
  implementation agent. Google Antigravity is an alternative implementation and independent
  verification agent. GitHub Copilot provides targeted implementation assistance and review.
- Expo and A2UI skills supply platform/UI guidance; see Section 8. A skill's guidance overrides
  generic habits but never overrides this file.

## 15. Definition of done

A change is done only when all of the following are true:

1. It matches the current phase and the architecture rules above.
2. `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm run doctor` pass (or
   failures are pre-existing and documented).
3. The app starts, and the changed flow is exercised on Android (emulator or physical device).
4. New logic has tests; no behavior is verified only by "it looks right".
5. Documentation and status sections are updated.
6. No unapproved dependency, feature, or placeholder was added, and no generated native folder was
   committed or hand-edited.
7. The completion report is accurate, including `NOT VERIFIED` items.

## 16. Completion report format

Every agent task ends with this report:

```markdown
### Implementation summary

What was created, changed, or removed, and why.

### Files created or modified

- `path` — one-line purpose

### Skills discovered and used

- `skill-name` — why it was used

### Dependencies

- Added/removed: name@version — reason
- Explicitly not added: name — deferred to Phase N

### Validation results

- TypeScript: <command> → <actual result>
- Lint: <command> → <actual result>
- Expo Doctor: <command> → <actual result>
- Expo config: <command> → <actual result>
- Expo startup: <command> → <actual result>
- Android launch: <command/device> → <actual result, emulator or physical>

### Issues and blockers

Unresolved problems, with the exact command needed to finish verification.

### Architecture decisions

Deviations from the proposed architecture and their rationale.

### Git status

Changed files and commits. State clearly that nothing was committed unless asked.

### Phase acceptance checklist

| Requirement | Status                     |
| ----------- | -------------------------- |
| ...         | PASS / FAIL / NOT VERIFIED |

### Next phase recommendation

What must be completed before starting the next phase.
```
