# Roadmap

Where Mobi Editor stands after the 15-part build in [PLAN.md](PLAN.md), and what comes next.
Detailed prompts for the remaining work are in [AGENT_PROMPTS.md](AGENT_PROMPTS.md); what has
already shipped is in [CHANGELOG.md](CHANGELOG.md).

Current version: **0.2.0** — released and tagged `v0.2.0` (Parts 1–15 done).

## Done — the 0.2.0 build (PLAN.md parts 1–13)

| # | Part | Where | State |
| --- | --- | --- | --- |
| 1 | Runner engine — JS/TS/JSX/TSX, HTML/CSS preview, Python (Skulpt), SQL (sql.js) | `runner/` → `src/runner/runnerHtml.ts` | Done |
| 2 | Terminal shell — parser, path handling, builtins over `ShellFs` | `src/lib/terminal/` | Done |
| 3 | Terminal screen — input, key row, history, Tab completion | `src/app/terminal.tsx`, `src/components/TerminalView.tsx` | Done |
| 4 | Language registry, snippets, templates — the 10 first-class languages | `src/lib/languages.ts`, `snippets.ts`, `templates.ts` | Done |
| 5 | APK pipeline — `eas.json`, Android workflow, build docs | `.github/workflows/android.yml`, `docs/BUILD.md` | Done |
| 6 | Wire the terminal shell into the terminal screen; mount the route | `src/app/terminal.tsx`, `src/app/_layout.tsx` | Done |
| 7 | Run sheet — runner WebView, Run button, output panel | `src/app/run.tsx`, `src/components/RunPanel.tsx`, `src/state/runner.ts` | Done |
| 8 | Terminal `run` / `python` / `node` call the runner | `src/lib/terminal/builtins.ts` | Done |
| 9 | Templates and snippets in the new-file flow and language picker | `src/app/index.tsx` | Done |
| 10 | Offline audit — no network at runtime, assets bundled | `docs/OFFLINE.md`, `scripts/check-offline.mjs` | Done |
| 11 | CI — typecheck, offline check, bundle builds | `.github/workflows/ci.yml` | Done |
| 12 | Typecheck fixes across the repo | — | Done |
| 13 | Polish — icon, splash, name, safe areas, empty states | `app.json`, `assets/`, screens | Done |
| 14 | Docs — README feature table, CHANGELOG, ROADMAP | `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `AGENT_PROMPTS.md` | Done |
| 15 | Release 0.2.0 — final review, version bump, release notes, tag | `app.json`, `package.json`, `docs/RELEASE.md` | Done |

### Part 15 — done

- Final review of the 0.2.0 diff: `npx tsc --noEmit` passes, the terminal screen, run sheet,
  runner engine, templates/snippets, offline check, CI workflow and APK workflow are all in
  place and wired.
- Version bump: `app.json` and `package.json` now read `0.2.0`; the settings About row shows
  `0.2.0` (the shell's `version` builtin already reported `0.2.0`).
- Release notes in [docs/RELEASE.md](docs/RELEASE.md); tag `v0.2.0`.

## Remaining — next releases

These are the parts of [AGENT_PROMPTS.md](AGENT_PROMPTS.md) that have not been built. Each
screen exists as a placeholder (`src/components/PlaceholderScreen.tsx`) so the route is
already wired.

| Feature | State | Scope |
| --- | --- | --- |
| **Git and source control** — clone, stage, commit, branch, push, diff viewer, credentials in the OS keychain | Not started — `src/app/git.tsx` is a placeholder | AGENT_PROMPTS.md, Part 4 |
| **Extension system** — manifest, sandboxed JS runtime, host API, install flow, first-party extensions | Not started — `src/app/extensions.tsx` is a placeholder | AGENT_PROMPTS.md, Part 5 |
| **Language intelligence (LSP)** — diagnostics, completions, hover, go-to-definition, symbol outline | Not started | AGENT_PROMPTS.md, Part 6 |
| **AI assistant** — inline edits with a diff preview, explain/fix, ghost text, provider abstraction | Not started | AGENT_PROMPTS.md, Part 7 |

Also still open from AGENT_PROMPTS.md:

- **Part 2 — workspace power tools** (project-wide search and replace, multi-root workspaces,
  tab reorder and restore, hardware-keyboard shortcuts): not started.
- **Part 8 — polish and release** (crash reporting, tests, store screenshots, licence and
  privacy policy, store checklist): partly done — icon, splash, CI, EAS profiles and the APK
  workflow exist; tests, crash reporting, the licence and the store checklist do not.

## Ground rules for whatever comes next

1. No network at runtime — everything ships inside the app; `npm run check:offline` enforces it.
2. `npx tsc --noEmit` passes before anything is pushed.
3. The runner and terminal contracts in PLAN.md stay as they are; extend the bridges by adding
   commands only, and document any addition in README.md.
4. Still runnable in Expo Go wherever possible — prefer a pure-JS or WebView approach to a
   native module.
