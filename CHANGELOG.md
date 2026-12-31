# Changelog

All notable changes to Mobi Editor are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [0.3.1] — 2026-12-31

### Fixed

- **Edits lost when the app is killed** — auto-save now defaults to on (with a settings v2
  migration for existing installs), open tabs and their unsaved buffers are persisted to
  `config/session.json` and restored on launch, and a pending save is flushed when the app
  goes to the background. Seeding no longer overwrites a file that already exists.

## [0.3.0] — 2026-12-31

### Added

- **Long-tail languages** — 60+ more languages get syntax highlighting through CodeMirror
  legacy stream modes (Ruby, Lua, Swift, Kotlin, Dart, Scala, Groovy, Julia, Clojure, Haskell,
  Elm, Crystal, Erlang, Perl, R, Octave, Fortran, COBOL, Verilog, VHDL, Pascal, VB, Dockerfile,
  Protobuf, Sass, Stylus, Wasm, diff, nginx and more); `.kt` / `.kts` now map to Kotlin.
- **Auto-pair** — typing or using the key bar closes `(`, `[`, `{`, quotes and, in HTML/XML,
  `< >`; a closing bracket already after the cursor is stepped over instead of doubled, and
  JSX/TSX also closes tags.

### Fixed

- **APK build** — `react-native-reanimated` pinned to 4.7.1 and `react-native-worklets` to
  0.13.3 (the Expo SDK 58 versions) so the C++ worklets target compiles; the APK workflow no
  longer deletes `$AGENT_TOOLSDIRECTORY`, which held the JDK that `JAVA_HOME` pointed at.

## [0.2.0] — 2026-12-29 (tag `v0.2.0`)

The release that turns the editor into a small offline IDE: a terminal, a code runner,
ten first-class languages, a verified-offline bundle and an Android APK pipeline.

### Added

- **Terminal** — an in-app shell over the workspace filesystem (`src/lib/terminal/`,
  `src/app/terminal.tsx`, `src/components/TerminalView.tsx`).
  - Builtins: `pwd`, `cd`, `ls` (`-a`, `-l`), `cat`, `echo` (with `>` / `>>` redirection),
    `touch`, `mkdir` (`-p`), `rm` (`-r`, `-f`), `mv`, `cp` (`-r`), `tree`, `wc`, `head`,
    `tail`, `open`, `run`, `python`, `node`, `date`, `whoami`, `uname`, `version`,
    `history`, `clear`, `help`.
  - Pipelines (`cat a.txt | wc -l`), quoted arguments, `.` / `..` path handling,
    Tab completion, a key row (Esc, Tab, Ctrl, arrows, insert) and command history.
  - `run <file>`, `python <file>` and `node <file>` hand the file to the runner and stream
    its output back into the terminal.
  - Pure TypeScript over the same `ShellFs` the explorer uses — no wasm shell and no
    native module, so the app still runs in Expo Go.
- **Runner** — run the active file offline from the play button in the top bar
  (`runner/`, `src/runner/runnerHtml.ts`, `src/app/run.tsx`, `src/components/RunPanel.tsx`).
  - JavaScript and TypeScript: sucrase transpile, executed in a Web Worker with console
    capture and a 10 s kill timeout.
  - React: JSX / TSX rendered with the bundled React 19 and react-dom.
  - HTML and CSS: live preview in a sandboxed iframe.
  - Python: Skulpt (Python 3 mode) with its stdlib inlined; 8 s exec limit.
  - SQL: sql.js (SQLite compiled to WebAssembly, wasm binary inlined), fresh in-memory
    database per run, results printed as text tables.
  - Message protocol (`window.__runner.cmd` in, `ready` / `line` / `done` out) matching the
    editor bridge; output lines rendered natively in `RunPanel`.
- **10 first-class languages** — Python, JavaScript, TypeScript, React, HTML, CSS, SQL,
  JSON, Markdown and Shell (`src/lib/languages.ts`), each with snippets
  (`src/lib/snippets.ts`), a starter template (`src/lib/templates.ts`) and an entry in the
  new-file language picker. The editor engine still highlights 20+ languages.
- **Offline guarantee** — the editor engine, the runner, Skulpt's stdlib and the sql.js
  wasm are all inlined into the two generated bundle modules; no runtime network call.
  `npm run check:offline` (`scripts/check-offline.mjs`) fails on any network API or
  non-allowlisted URL in `src/`. Audit: [docs/OFFLINE.md](docs/OFFLINE.md).
- **APK pipeline** — `.github/workflows/android.yml` runs `expo prebuild` +
  `./gradlew assembleRelease` and uploads the APK artifact; `eas.json` profiles for
  development, preview and production; build notes in [docs/BUILD.md](docs/BUILD.md).
- **CI** — `.github/workflows/ci.yml` runs typecheck, the offline check and both bundle
  builds on every push and pull request.
- **Polish** — app icon, adaptive icon, splash screen, app name, safe areas and empty
  states.

### Changed

- The `terminal` route is now a working shell screen and `run` is a new route; `git` and
  `extensions` are still placeholder screens.
- README feature table, architecture map and build commands now cover the runner,
  the terminal, the language list, the offline check and the APK workflow.
- `ROADMAP.md` added; `AGENT_PROMPTS.md` gained a status table.
- Version bumped to `0.2.0` in `app.json` and `package.json`; the settings About row shows
  `0.2.0`; release notes in [docs/RELEASE.md](docs/RELEASE.md).

### Known gaps

- Git (source control), extensions, language intelligence (LSP) and AI are not started.

## [0.1.0] — Base

The first cut: the editor engine, the file workspace, tabs and settings.

### Added

- CodeMirror 6 editor engine bundled into a WebView (`editor/` → `src/editor/editorHtml.ts`)
  with real Lezer grammars for 20+ languages, syntax highlighting, line numbers, code
  folding and bracket matching.
- Auto-indent, auto-close brackets, per-file undo/redo history, find & replace.
- File explorer with folders and create / rename / delete; multi-tab editing with
  unsaved-change tracking; save and auto-save to device storage.
- On-screen key bar (brackets, symbols, arrows, undo, find) and a command palette.
- Settings screen: font size, tab size, word wrap, theme, auto-save — persisted.
- Native ↔ editor command bridge (`setDoc`, `setLanguage`, `find`, `gotoLine`, …) and
  `postMessage` change / cursor / focus events.
- Expo SDK 58 + React Native 0.88 + React 19 + expo-router + zustand app shell.
