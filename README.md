# Mobi Editor

A mobile-first code editor for Android and iOS, built to be genuinely usable on a phone or
tablet — not a toy text box. Version **0.2.0** ships the editor engine, the file workspace, tabs
and settings, an in-app **terminal**, an **offline code runner** for **10 languages**, and an
**Android APK** build pipeline. Git, extensions, language intelligence (LSP) and AI are still
scoped in [AGENT_PROMPTS.md](AGENT_PROMPTS.md) and tracked in [ROADMAP.md](ROADMAP.md); what has
shipped so far is listed in [CHANGELOG.md](CHANGELOG.md).

> Why mobile? There are very few serious code editors for phones and tablets. Almost every
> "code editor" app on the stores is a text area with a monospace font. The goal here is the
> VS Code feature set, rebuilt around a touch screen.

A separate, browser-first editor lives in the `vice-editor` repository. It is a different
product on a different stack (Monaco + Vite); this repository is the mobile track.

## What works today

| Area | Status |
| --- | --- |
| CodeMirror 6 editor engine (real Lezer grammars, 20+ languages) | Done |
| Syntax highlighting, line numbers, code folding, bracket matching | Done |
| Auto-indent, auto-close brackets, undo/redo history per file | Done |
| Find & replace inside a file | Done |
| File explorer with folders, create / rename / delete | Done |
| Multi-tab editing with unsaved-change tracking | Done |
| Save / auto-save to device storage | Done |
| On-screen key bar (brackets, symbols, arrows, undo, find) | Done |
| Command palette (quick open files, run commands) | Done |
| Settings: font size, tab size, word wrap, theme, auto-save | Done, persisted |
| **Terminal** — in-app shell over the workspace: `ls`, `cd`, `cat`, `echo` (with `>` / `>>`), `touch`, `mkdir`, `rm`, `mv`, `cp`, `tree`, `wc`, `head`, `tail`, `open`, `run`, `python`, `node`, `date`, `whoami`, `uname`, `version`, `history`, `clear`, `help`; pipelines (`cat a.txt | wc -l`) and `>` / `>>` redirection; Tab completion; key row (Esc, Tab, Ctrl, arrows); command history | Done |
| **Runner** — run the active file with no network: JavaScript and TypeScript in a Web Worker, React (JSX / TSX) rendered live, HTML and CSS previewed in a sandboxed iframe, Python via Skulpt, SQL via sql.js (SQLite wasm) | Done |
| **10 first-class languages** — Python, JavaScript, TypeScript, React, HTML, CSS, SQL, JSON, Markdown, Shell: snippets, a starter template and a language-picker entry for each | Done |
| **Offline** — no network at runtime; the editor engine, the runner, Skulpt and the sql.js wasm are all bundled into the app, and `npm run check:offline` proves it | Done |
| **APK** — GitHub Actions builds a release APK on every push to `main`; EAS profiles for development / preview / production | Done |
| Git, extensions, language intelligence (LSP), AI | Not started — placeholder screens, scoped in [AGENT_PROMPTS.md](AGENT_PROMPTS.md) and [ROADMAP.md](ROADMAP.md) |

### Run code

The play button in the top bar opens the run sheet (`src/app/run.tsx`) for the active file. The
runner is a second self-contained WebView payload — `src/runner/runnerHtml.ts`, generated from
`runner/` — with the same message protocol as the editor: commands in through
`window.__runner.cmd({ type: 'run', id, language, code, fileName })`, lines and a `done` message
out through `postMessage`. Output is drawn natively in `RunPanel.tsx`; HTML, CSS and React files
also get a live preview stage. Runs are capped at 10 s (JavaScript, in a terminated worker) and
8 s (Python, Skulpt `execLimit`), so a runaway loop cannot hang the app.

### Terminal

The terminal (`src/app/terminal.tsx` → `src/components/TerminalView.tsx`) is a pure TypeScript
shell (`src/lib/terminal/`) over the same workspace filesystem the explorer uses — no wasm shell,
no native module, so it still runs in Expo Go. `run <file>`, `python <file>` and `node <file>`
hand the file to the runner and stream its output back into the terminal.

### Languages

`src/lib/languages.ts` maps a file name to an editor language and defines the ten first-class
languages above. Each has snippets (`src/lib/snippets.ts`), a starter template
(`src/lib/templates.ts`) and an entry in the new-file language picker. The editor engine itself
registers grammars for 20+ languages, so other files still get highlighting.

### Offline

Nothing is fetched at runtime: the editor engine, the runner, Skulpt's Python stdlib and the
sql.js WebAssembly binary are inlined into the two generated bundle modules. The full audit — what
is bundled, how it is loaded, and the grep proof — is in [docs/OFFLINE.md](docs/OFFLINE.md);
`npm run check:offline` fails the build if a network call or a remote URL sneaks into `src/`.

## Run it

```bash
npm install
npx expo start          # scan the QR with Expo Go, or press a / i
```

The app runs in **Expo Go** — every native module used (WebView, file system, document picker)
is bundled in Expo Go, so no development build is needed to try it.

Typecheck, and rebuild the two engine bundles after changing them:

```bash
npm run typecheck                       # app
npm run check:offline                   # no network at runtime
npm run build:editor                    # editor/ → src/editor/editorHtml.ts
npm run build:runner                    # runner/ → src/runner/runnerHtml.ts
npm run build:bundles                   # both
```

## Architecture

```
src/app/                  routes: index (workspace), settings, terminal, run, git, extensions
src/components/           TopBar, TabStrip, CodeEditor, KeyBar, StatusBar,
                          ExplorerDrawer, FileTree, CommandPalette, PromptModal,
                          TerminalView, RunPanel
src/state/                zustand stores: workspace.ts (tree + tabs + buffers), settings.ts,
                          runner.ts
src/lib/                  fs.ts (Expo File/Directory), languages.ts, snippets.ts, templates.ts,
                          theme.ts, storage.ts
src/lib/terminal/         the shell: parser, path, builtins, shell, fs-adapter, types
src/lib/runner/types.ts   the runner protocol types shared with the app
src/editor/editorHtml.ts  GENERATED — the whole editor as one HTML string
src/runner/runnerHtml.ts  GENERATED — the whole code runner as one HTML string

editor/                   CodeMirror 6 engine, bundled separately
  src/main.ts             the engine: extensions, themes, command API, message bridge
  build.mjs               esbuild → single-file HTML → ../src/editor/editorHtml.ts

runner/                   the offline code runner, bundled separately
  src/main.ts             window.__runner.cmd, run lifecycle, output cap
  src/jsRunner.ts         sucrase + Web Worker (JS / TS); reactRunner.ts for JSX / TSX
  src/htmlRunner.ts       HTML / CSS preview iframe
  src/pythonRunner.ts     Skulpt (Python 3)
  src/sqlRunner.ts        sql.js (SQLite wasm, inlined)
  build.mjs               esbuild → single-file HTML → ../src/runner/runnerHtml.ts
```

### Why a WebView for the editor

Text editing at VS Code quality — incremental parsing, folds, multi-cursor, search, IME
handling — is years of work. CodeMirror 6 already solved it, and it is the same family of
technology VS Code itself uses (Monaco). So the editor core runs in a WebView, and everything
around it (explorer, tabs, settings, later the terminal and Git) is native React Native. The
WebView is mounted once and never remounted, so undo history and folds survive tab switches.

### The native ↔ editor bridge

Native → editor is a single command entry point:

```ts
editorRef.current?.send({ type: 'setDoc', text, language: 'python', docId: uri });
```

| Command | Payload | Effect |
| --- | --- | --- |
| `setDoc` | `text`, `language?`, `docId?` | Replace the whole document |
| `flush` | — | Immediately report any debounced change |
| `getDoc` | — | Returns the current text |
| `insert` | `text` | Insert at the cursor |
| `setLanguage` | `language` | Swap the grammar |
| `setTheme` | `mode` | `dark` / `light` |
| `setFontSize` | `px` | Editor font size |
| `setTabSize` | `size` | Indent unit |
| `setWrap` | `on` | Word wrap |
| `undo`, `redo` | — | History |
| `find` | — | Open the search panel |
| `arrow` | `dir` | `left` / `right` / `up` / `down` / `lineStart` / `lineEnd` |
| `indentMore`, `indentLess` | — | Indent the selection |
| `duplicateLine`, `deleteLine`, `toggleComment` | — | Edit helpers |
| `gotoLine` | `line` | Move the cursor |
| `focus`, `blur`, `selectAll` | — | Focus and selection |

Editor → native arrives through `postMessage` as JSON. Every message carries the `docId` of the
document it describes, so a message that lands after you switched tabs is routed to the right
buffer instead of the visible one:

| Message | Payload |
| --- | --- |
| `ready` | — (engine mounted) |
| `change` | `docId`, `text`, `length` (debounced 220 ms) |
| `cursor` | `docId`, `line`, `col`, `lines`, `selected` |
| `focus`, `blur` | — |

Add a command by editing `editor/src/main.ts` (the `run()` switch), rebuilding with
`cd editor && npm run build`, and calling it from a component through `editorRef`.

## Storage layout

Everything lives under the app's documents directory, so no storage permission is needed:

```
<documents>/workspace/           your projects (seeded with a `hello` demo project)
<documents>/config/settings.json editor settings
```

On iOS, file sharing is enabled, so the workspace also shows up in the Files app.

## Design principles

1. **Touch first.** A phone keyboard has no brackets, no arrows, no Tab. The key bar is not a
   nice-to-have, it is the reason the editor is usable at all.
2. **Never lose work.** Tabs hold unsaved buffers; leaving a tab keeps its content and history.
3. **Editor engine stays swappable.** All editor behaviour goes through one command table, so the
   engine can be extended (LSP, AI, collab) without touching the app shell.
4. **No storage permissions, no accounts.** Local files, local settings.

## Licence

Not chosen yet — decide before the first public release.

## Build the APK

The Android build is a plain `expo prebuild` + Gradle build. **No Expo account is needed** —
the CI workflow runs on GitHub's runners with `npm ci` and `./gradlew assembleRelease`.

### From GitHub Actions (easiest)

1. Push to `main`, or open **Actions → Android APK → Run workflow**.
2. Open the finished run → **Summary**, then download the `mobi-editor-apk-<run number>` artifact.
3. Unzip it and sideload `app-release.apk` on your device (allow "install unknown apps").

The workflow is in [.github/workflows/android.yml](.github/workflows/android.yml) and keeps
artifacts for 30 days.

### Locally

```bash
npm ci
npx expo prebuild --platform android --clean --no-install
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

Requires Node 22+, JDK 17 and the Android SDK (`ANDROID_HOME`).

### With EAS (needs an Expo account)

```bash
npx eas-cli@latest build -p android --profile preview     # internal APK
```

Profiles live in `eas.json`: `development` (dev client, internal), `preview` (internal APK),
`production` (store AAB, `autoIncrement`).

> **Expo Go cannot install a custom APK.** Expo Go only runs the JS bundle for `npx expo start`;
> the APK is a standalone app (`com.mobieditor.app`). Sideload it with `adb install` or by
> opening the file on the device.

Full instructions, signing notes and troubleshooting: [docs/BUILD.md](docs/BUILD.md).
