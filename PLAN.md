# Mobi Editor — build plan (15 parts)

Goal: a **complete, offline** mobile code editor for Android, shipped as an **APK**, with a
**terminal** and **10 languages**: Python, JavaScript, TypeScript, React (JSX/TSX), HTML, CSS,
SQL, JSON, Markdown, Shell.

Repo: `TANG-software/mobi-editor` (branch `main`). Stack: Expo SDK 58, React Native 0.88,
React 19, TypeScript, expo-router, zustand. Editor engine: CodeMirror 6 in a WebView.

## The three layers

| Layer | Where | State |
| --- | --- | --- |
| Editor | `src/components/CodeEditor.tsx` + `editor/` (esbuild bundle) | Done |
| Terminal | `src/lib/terminal/` (shell) + `src/app/terminal.tsx` (UI) | Building |
| Runner | `runner/` (esbuild bundle) + `src/runner/runnerHtml.ts` | Building |

Everything must work with **no network at runtime**. Third-party runtimes are bundled into the
app, never fetched from a CDN.

## Contracts — do not change these signatures

### Runner (native ↔ runner WebView)

```ts
// src/lib/runner/types.ts
export type RunnerLanguage = 'javascript' | 'typescript' | 'jsx' | 'tsx' | 'html' | 'css' | 'python' | 'sql';
export interface OutputLine { kind: 'stdout' | 'stderr' | 'result' | 'system'; text: string }
export interface RunResult { ok: boolean; lines: OutputLine[]; durationMs: number }
```

Commands go **in** through `injectJavaScript`:

```js
window.__runner.cmd({ type: 'run', id, language, code, fileName })
```

Messages come **out** through `postMessage`:

| type | payload |
| --- | --- |
| `ready` | — |
| `line` | `id`, `kind`, `text` |
| `done` | `id`, `ok`, `durationMs` |

For `html` / `css` the runner renders a live preview inside itself (an iframe), so the run
sheet can show output and preview in one WebView.

### Terminal shell (pure TS, no React)

```ts
// src/lib/terminal/types.ts
export interface ShellFs { list, read, write, mkdir, remove, exists, isDir }
export interface ShellContext { fs: ShellFs; cwd: string; runFile(path: string): Promise<RunResult> }
export interface ShellResult { lines: ShellLine[]; cwd?: string; clear?: boolean }
export function runCommand(input: string, ctx: ShellContext): Promise<ShellResult>
```

Paths are POSIX-style and relative to the workspace root, starting with `/` (e.g. `/hello/main.py`).

## The 15 parts

### Spawned now (sub-agents)

| # | Part | Owns (files) |
| --- | --- | --- |
| 1 | **Runner engine** — esbuild bundle with JS/TS/JSX (sucrase), HTML/CSS preview, Python (Skulpt), SQL (sql.js) | `runner/**` → `src/runner/runnerHtml.ts` |
| 2 | **Terminal shell** — parser + builtin commands over `ShellFs` | `src/lib/terminal/**` (except UI) |
| 3 | **Terminal screen** — native terminal view, input, key row, history | `src/app/terminal.tsx`, `src/components/TerminalView.tsx` |
| 4 | **Language registry, snippets, templates** | `src/lib/languages.ts`, `src/lib/snippets.ts`, `src/lib/templates.ts` |
| 5 | **APK pipeline** — eas.json, GitHub Actions workflow, build docs | `eas.json`, `.github/workflows/android.yml`, `docs/BUILD.md` |

### Scheduled (cron, from 17:05 IST)

| # | Time | Part |
| --- | --- | --- |
| 6 | 17:05 | Wire the terminal shell into the terminal screen; mount route |
| 7 | 17:10 | Run sheet: runner WebView, Run button, output panel |
| 8 | 17:15 | Terminal `run` / `python` / `node` commands call the runner |
| 9 | 17:20 | Templates + snippets in the new-file flow and language picker |
| 10 | 17:25 | Offline audit: no network at runtime, assets bundled |
| 11 | 17:30 | CI: typecheck + tests; fix failures |
| 12 | 17:35 | Fix typecheck errors across the whole repo |
| 13 | 17:40 | Polish: icon, splash, name, safe areas, empty states |
| 14 | 17:45 | Docs: README feature table, CHANGELOG, ROADMAP |
| 15 | 17:50 | Final review, merge, release notes, tag v0.2.0 |

## Rules for every part

1. `npx tsc --noEmit` must pass before you push. If you cannot install dependencies, say so
   instead of claiming it passes.
2. Touch only the files your part owns. Need a change elsewhere? Note it, do not make it.
3. No network at runtime. No new dependency unless the part needs it and it bundles.
4. Commit message: `part N: <what changed>`. Push to `main` (or your own branch, then merge).
5. If the work is already done when you start (a later run), report "already done" and stop.
