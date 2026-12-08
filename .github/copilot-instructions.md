# GitHub Copilot instructions

The authoritative instructions for this repository are in [`../AGENTS.md`](../AGENTS.md). Read it
before proposing or generating code. If anything below conflicts with `AGENTS.md`, `AGENTS.md`
wins.

Non-negotiables:

- Work on **one phase only** (see [`../docs/ROADMAP.md`](../docs/ROADMAP.md)); never start the next
  phase or add speculative features.
- Game logic lives in `src/game/engine/` and must stay pure TypeScript: no React, React Native,
  Expo, storage, audio, or ads imports.
- Screens never access SQLite. Game state changes only through approved store actions.
- Screens contain no engine calculations. Business logic must be testable without rendering.
- Offline gameplay never depends on the network. Ads never modify engine state directly.
- No `any`, no `@ts-ignore`, no non-null assertions used to silence TypeScript. Strict mode stays on.
- Use `npx expo install` for Expo/React Native packages and only when the current phase requires
  them. Do not add dependencies for later phases.
- Do not edit generated `android/` or `ios/`; configure native behavior in `app.json`.
- Run `npm run format:check`, `npm run typecheck`, `npm run lint`, and `npm run doctor` before
  declaring work complete. Use `npm run format` to format supported files with Prettier.
- Do not commit, push, reset history, or modify unrelated directories unless explicitly asked.
- Prefer review comments over editing another agent's in-progress feature.

Project docs: `README.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`,
`docs/DEVELOPMENT_WORKFLOW.md`.
