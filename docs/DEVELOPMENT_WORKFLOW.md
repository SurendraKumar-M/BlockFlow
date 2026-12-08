# Development Workflow

BlockFlow is built by humans and AI agents working from one shared rulebook. This document explains
who does what, how work moves between them, and how a change is proven complete.

The binding rules live in [`../AGENTS.md`](../AGENTS.md). This document describes the process that
applies them.

## 1. Roles

| Actor                  | Primary responsibility                                                                                                                                           | Must not                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **ChatGPT**            | Requirements, architecture decisions, phase planning, prompts, acceptance criteria, trade-off analysis                                                           | Edit application code directly in the repository                                     |
| **Expo skills**        | Authoritative Expo/React Native implementation guidance: project structure, routing, UI, animation, builds, updates                                              | Override BlockFlow architecture rules or invent project requirements                 |
| **A2UI skills**        | UI conventions for agent-generated interfaces: catalogs, data-driven layout, trusted components, accessibility                                                   | Be treated as a React Native component library; touch the gameplay hot path          |
| **OpenCode**           | Primary implementation agent: repository inspection, code, configuration, tests, documentation updates, validation                                               | Start a new phase, add unapproved features, or commit without instruction            |
| **Google Antigravity** | Alternative implementation agent: visual development, UI iteration, and independent verification; follows the same brief, phase, ownership, and validation rules | Work on a feature another agent owns, or bypass `AGENTS.md` with tool-specific rules |
| **GitHub Copilot**     | Targeted implementation assistance and independent code review: focused fixes, consistency checks, test suggestions                                              | Rewrite an owner's work in parallel or bypass the review handoff                     |

Humans own product decisions and final approval. Agents do not approve their own scope changes.

### Instruction surfaces

`AGENTS.md` at the repository root is the single shared authority. Google Antigravity natively
discovers workspace rules from `AGENTS.md`, `GEMINI.md`, or `.agents/rules/*.md` in the repository
root or a parent folder (see <https://antigravity.google/docs/rules>). Because `AGENTS.md` is at the
root, Antigravity loads it automatically; no separate Antigravity-specific rules file is
maintained. GitHub Copilot reads `.github/copilot-instructions.md`, which points back to the same
document. No agent may create a second, divergent rule set for its tool.

## 2. Skill-first preparation

Every task starts with discovery, not assumptions.

1. **Classify the goal** (foundation, navigation, UI, animation, persistence, ads, release, etc.).
2. **Discover installed skills.** Use the agent's skill mechanism and
   `npx --yes @expo/agent-cli@latest skills:list`. Record the exact names found.
3. **Read the relevant skill instructions in full** before writing code. Do not invent skill names
   or copy APIs from memory.
4. **Check the SDK.** Read the `expo` version in `package.json` and use the matching versioned docs
   (`https://docs.expo.dev/versions/v58.0.0/`) or the Expo agent CLI's local docs.
5. **Read A2UI guidance** when a task concerns UI conventions. A2UI is a protocol for
   agent-generated UI, not a general component library; no A2UI runtime is approved for BlockFlow
   and there is no official React Native renderer.
6. **Read project instructions**: `AGENTS.md`, `README.md`, and the relevant `docs/` files.

A task that skips discovery is not ready to implement.

## 3. Standard workflow

```text
Plan ──► Brief ──► Implement ──► Validate ──► Review ──► Complete
  ▲                                                  │
  └──────────── feedback / new phase ────────────────┘
```

### Step 1 — Plan (ChatGPT + human)

ChatGPT turns the goal into a phase-sized plan:

- Problem statement and user value.
- In-scope and out-of-scope items.
- Architecture impact and layer boundaries.
- Dependencies and whether they are allowed in this phase.
- Acceptance criteria and validation commands.
- Risks, open questions, and the exact handoff brief.

The human approves the plan. No implementation starts before approval.

### Step 2 — Brief (handoff)

The handoff brief is written, not implied. It includes:

```markdown
Goal:
Current phase:
Files in scope:
Files explicitly out of scope:
Architecture constraints:
Dependencies allowed / forbidden:
Acceptance criteria:
Validation commands:
Known risks:
Owner:
```

The brief is the contract between agents. If reality differs from the brief, the owner stops and
reports instead of improvising scope.

### Step 3 — Implement (OpenCode primary, Antigravity alternative, Copilot targeted)

OpenCode is the default owner for a feature:

1. Inspect the repository: `git status`, recent commits, `package.json`, `app.json`,
   `tsconfig.json`, and the files in scope.
2. Preserve uncommitted user work. Never reset history or delete unrelated files.
3. Implement only the brief's scope, following `AGENTS.md` and the relevant skills.
4. Keep the engine pure, the store authoritative, and adapters isolated.
5. Add or update tests for new logic.
6. Update documentation and status in the same change.
7. Run validation locally and fix self-caused failures before handing off.

Google Antigravity is an **alternative implementation owner** when a task benefits from visual
development, rapid UI iteration, or an independent second implementation. Because it reads the
root `AGENTS.md` as workspace rules, it inherits the same architecture, phase, and validation
requirements. It must follow the same brief and completion report, and it must not work in
parallel with OpenCode on the same feature.

Copilot may take a **separate, non-overlapping** task (for example, a focused test or a review
comment) only after the owner hands it over. Copilot must not open the same files and edit them in
parallel.

### Step 4 — Validate

The owner runs the phase's gates and records actual output:

```bash
npm run format:check     # Prettier check (run `npm run format` to apply)
npm run typecheck
npm run lint
npm run doctor
npm run config
npm test                 # engine and store tests
npm run android          # Android build and launch
```

Plus phase-specific checks:

- **Phase 1:** pure engine and store tests, deterministic seeds, no React or Expo imports in
  `src/game/engine/` or `src/game/state/`.
- **Phase 2:** manual play-through, portrait layout, accessibility labels, no engine math in UI.
- **Phase 3:** cold-restart resume, corrupt-save fallback, airplane mode.
- **Phase 4:** Prettier (`npm run format:check`), sound/haptics toggles persisted in SQLite,
  reduced motion (`useReducedMotion()`), bounded audio pool, non-fatal haptic/audio adapters.
- **Phase 4C:** RNGH v3 drag-and-drop gestures, worklet coordinate mapping without silent clamping,
  tactile `BlockTile` design, pre-clear line-clear snapshot animation (`~380 ms` / `140 ms` reduced),
  Android swipe & screenshot verification across `Pixel_9` and `720×1280` @ `320 dpi`.
- **Phase 5:** *(ON HOLD)* ad cancel/no-fill/offline paths, single reward grant, consent.
- **Phase 6:** *(ON HOLD)* signed build install, physical-device pass, store checklist.

"Works on my machine" is not validation. Record the command, the device or emulator, and the
result. Anything not run is `NOT VERIFIED`.

### Step 5 — Review (Copilot, Antigravity, and human)

Review is performed by an agent or human who did not implement the change, such as GitHub Copilot,
Google Antigravity, or the human owner. The reviewer checks, in order:

1. Scope: only the current phase; no unapproved features or dependencies.
2. Architecture: engine purity, layer direction, store-owned mutations, no SQL in screens, ads
   isolated.
3. TypeScript: strictness, no `any`/suppressions, typed boundaries, immutable engine data.
4. Behavior: acceptance criteria, edge cases, offline behavior, accessibility.
5. Tests: meaningful coverage of rules and regressions, not just snapshots.
6. Documentation: accurate implemented/planned distinction, status updated.
7. Hygiene: no debug output, dead code, TODOs, or unrelated diffs.

Review comments are advisory until the owner applies them or ownership is explicitly transferred.

### Step 6 — Complete

The owner writes the completion report defined in `AGENTS.md`:

- Implementation summary.
- Files created or modified.
- Skills discovered and used (exact names).
- Dependencies added/removed, with reasons.
- Validation results with actual command output.
- Issues and blockers, including `NOT VERIFIED` items and the exact finishing command.
- Architecture decisions and any deviations.
- Git status; no commit unless requested.
- Phase acceptance checklist (`PASS` / `FAIL` / `NOT VERIFIED`).
- Next phase recommendation.

The human accepts the report. Only then may the next phase be planned.

## 4. Ownership and concurrency rules

- **One feature, one owner at a time.** Ownership covers the affected files and the current phase
  deliverable. This applies to every implementation agent, including OpenCode, Google Antigravity,
  and GitHub Copilot.
- A feature under active implementation is **locked**. Another agent may read it, comment on it, or
  work on a clearly disjoint file, but must not edit the same feature.
- Before an agent starts, it checks the latest brief, completion report, and `git status`. If
  another agent's uncommitted changes touch the same files, it stops and coordinates.
- Ownership transfers explicitly: the current owner states "handed off" and names the new owner in
  the brief or report. Silent takeover is not allowed.
- Reviewers do not push fixes during review. They describe the defect; the owner fixes it.
- If two agents produce conflicting changes, preserve both, stop, and ask the human to choose. Do
  not "merge by guessing".

## 5. Phase discipline

- Exactly one phase is active. The current phase is stated in `docs/ROADMAP.md` and the README.
- No agent starts the next phase automatically, even if the current work finished early.
- If a requirement belongs to a later phase, record it as a note for that phase. Do not install
  the dependency, create the folder, or write a placeholder.
- If a phase cannot be completed, the report says so with a blocker and the exact command needed.
- Phase completion requires human acceptance of the report, not just passing commands.

## 6. Prompts and handoffs

A good prompt is a brief, not a wish. Include:

- The phase and the user-visible outcome.
- Exact files or areas in scope.
- Architecture constraints and forbidden changes.
- Dependencies that may and may not be added.
- Acceptance criteria and validation commands.
- What "done" looks like, including the report format.

Avoid prompts that combine phases, request "best practices" without scope, or ask an agent to
"fix everything". Small, verifiable units keep agents aligned and reviews cheap.

## 7. Tooling references

- Agent rules: [`AGENTS.md`](../AGENTS.md)
- Architecture: [`ARCHITECTURE.md`](ARCHITECTURE.md)
- Phases: [`ROADMAP.md`](ROADMAP.md)
- Expo docs for SDK 58: `https://docs.expo.dev/versions/v58.0.0/`
- Expo docs index and LLM corrections: `https://docs.expo.dev/llms.txt`
- Expo agent CLI (status, docs, skills, device): `npx --yes @expo/agent-cli@latest --help`
- A2UI protocol and docs: `https://a2ui.org/llms.txt`
- Google Antigravity workspace rules (confirms `AGENTS.md` is discovered automatically):
  `https://antigravity.google/docs/rules`
