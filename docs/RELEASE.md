# Mobi Editor 0.2.0 — release notes

Tag: `v0.2.0` · Date: 2026-12-29 · Branch: `main`
Built from the 15-part plan in [PLAN.md](../PLAN.md); the per-part detail is in
[CHANGELOG.md](../CHANGELOG.md).

Mobi Editor 0.2.0 is the first release that turns the editor into a small **offline IDE**:
an in-app terminal, an offline code runner for ten languages, a verified offline bundle and
a GitHub Actions pipeline that produces an installable Android APK.

---

## What shipped

### The editor (from 0.1.0)

- CodeMirror 6 in a WebView, bundled from `editor/` into `src/editor/editorHtml.ts`
  (Lezer grammars for 20+ languages), syntax highlighting, line numbers, folding, bracket
  matching, auto-indent, auto-close brackets, per-file undo/redo, find & replace.
- File explorer (folders, create / rename / delete), multi-tab editing with unsaved-change
  tracking, save and auto-save to device storage.
- On-screen key bar, command palette (quick open files, commands, snippets), settings
  (font size, tab size, word wrap, theme, auto-save) persisted on device.

### Terminal — new in 0.2.0

- `src/app/terminal.tsx` (screen) → `src/components/TerminalView.tsx` (scrollback, prompt,
  input, key row, history) → `src/lib/terminal/` (pure TypeScript shell).
- Builtins: `pwd`, `cd`, `ls` (`-a`, `-l`), `cat`, `echo` (with `>` / `>>`), `touch`,
  `mkdir` (`-p`), `rm` (`-r`, `-f`), `mv`, `cp` (`-r`), `tree`, `wc`, `head`, `tail`, `open`,
  `run`, `python`, `node`, `date`, `whoami`, `uname`, `version`, `history`, `clear`, `help`.
- Pipelines (`cat a.txt | wc -l`), quoted arguments, `.` / `..` path handling, Tab completion,
  key row (Esc, Tab, Ctrl, arrows, insert), command history.
- `run <file>`, `python <file>` and `node <file>` hand the file to the runner and stream its
  output back into the terminal.
- No native module and no wasm shell — it still runs in Expo Go.

### Runner — new in 0.2.0

- `src/app/run.tsx` (run sheet) → `src/components/RunPanel.tsx`, over `src/state/runner.ts`
  and the bundled WebView payload `src/runner/runnerHtml.ts` (built from `runner/`).
- JavaScript and TypeScript: sucrase transpile, executed in a Web Worker with console capture
  and a 10 s kill timeout.
- React (JSX / TSX): rendered with the bundled React 19 + react-dom.
- HTML and CSS: live preview in a sandboxed iframe inside the runner WebView.
- Python: Skulpt (Python 3 mode), stdlib inlined, 8 s exec limit.
- SQL: sql.js (SQLite compiled to wasm, wasm binary inlined as base64), fresh in-memory
  database per run, results printed as text tables.
- Protocol: `window.__runner.cmd({ type: 'run', id, language, code, fileName })` in;
  `ready` / `line` / `done` out through `postMessage`.

### Ten first-class languages — new in 0.2.0

Python, JavaScript, TypeScript, React, HTML, CSS, SQL, JSON, Markdown and Shell
(`src/lib/languages.ts`), each with snippets (`src/lib/snippets.ts`), a starter template
(`src/lib/templates.ts`) and an entry in the new-file language picker
(`src/app/index.tsx`, `src/components/PromptModal.tsx`, `src/components/CommandPalette.tsx`).

### Offline guarantee — new in 0.2.0

- The editor engine, the runner, Skulpt's stdlib and the sql.js wasm are all inlined into the
  two generated bundle modules (`src/editor/editorHtml.ts`, `src/runner/runnerHtml.ts`).
  Nothing is fetched at runtime — no CDN, no web font, no network API in `src/`.
- `npm run check:offline` (`scripts/check-offline.mjs`) fails the build on any network API or
  non-allowlisted URL in `src/`. Audit write-up: [docs/OFFLINE.md](OFFLINE.md).

### Build and release pipeline — new in 0.2.0

- `.github/workflows/ci.yml` — typecheck (`npx tsc --noEmit`), offline check and both bundle
  builds on every push and pull request.
- `.github/workflows/android.yml` — `expo prebuild --platform android` then
  `./gradlew assembleRelease`, uploads the APK artifact (30-day retention).
- `eas.json` — development, preview (APK) and production (AAB) profiles.
- Build notes: [docs/BUILD.md](BUILD.md).
- Polish: app icon, adaptive icon, splash screen, app name, safe areas, empty states.

### Version bump — in this release

`app.json` and `package.json` now read `0.2.0`; the settings About row shows `0.2.0`; the
terminal's `version` builtin reports `0.2.0` (`APP_VERSION` in
`src/lib/terminal/builtins.ts`).

---

## Known limitations

These are real gaps in 0.2.0 — none of them block the APK.

- **Git / source control** is not implemented; `src/app/git.tsx` is a placeholder screen.
- **Extensions** are not implemented; `src/app/extensions.tsx` is a placeholder screen.
- **Language intelligence (LSP)** — diagnostics, completions, hover, go-to-definition — not
  started.
- **AI assistant** — not started.
- **Workspace power tools** — project-wide search and replace, multi-root workspaces, tab
  reorder/restore, hardware-keyboard shortcuts — not started.
- **Tests** — there is no automated test suite; CI runs the typecheck, the offline check and
  the two bundle builds only. The runner and terminal engine were verified by typecheck and
  by the offline audit, not by unit tests.
- **Runner limits** — JavaScript/TypeScript runs are killed after 10 s, Python after 8 s.
  Python is Skulpt (a Python 3 subset): no native modules, no `input()`, no file I/O.
  The terminal is a shell over the app's workspace filesystem, not a POSIX shell on the
  device: no real processes, no pipes to native binaries, no `chmod`, no globbing.
- **SQL** runs against a fresh in-memory database per run — nothing persists between runs.
- **React preview** renders JSX/TSX from the file's default export only; there is no bundler,
  so `import` of other files in the workspace is not resolved.
- **Android only for the APK** — the workflow builds Android. iOS builds are configured in
  `app.json` / `eas.json` but no iOS CI workflow exists and no iOS build was produced.
- **No store release** — no crash reporting, no store listing, no licence/privacy policy,
  no signed release keystore configured (the Gradle release build is unsigned unless you
  add your own keystore).
- **Typecheck only on the app** — `npx tsc --noEmit` covers `src/`; `editor/` and `runner/`
  have their own `tsconfig.json` and `check:editor` / `check:runner` scripts, which CI does
  not run (CI rebuilds both bundles instead).

---

## How to build the APK

Full detail is in [docs/BUILD.md](BUILD.md). The short version:

### GitHub Actions (no local toolchain)

Push to `main` (or run the **Android APK** workflow by hand from the Actions tab). The
workflow runs:

```bash
npm ci
npx expo prebuild --platform android --clean --no-install
chmod +x android/gradlew
cd android && ./gradlew assembleRelease --no-daemon
```

and uploads the APK as the artifact `mobi-editor-apk-<run number>` (retained 30 days). The
APK path is printed in the run summary.

### Locally with Gradle

Requirements: Node 22+, JDK 17 (Temurin), Android SDK with `ANDROID_HOME` set and platform
36 + build-tools installed.

```bash
npm ci
npx expo prebuild --platform android --clean --no-install
cd android
./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
adb install -r app/build/outputs/apk/release/app-release.apk
```

### EAS Build (Expo account)

```bash
npx eas build --platform android --profile preview     # APK
npx eas build --platform android --profile production  # AAB
```

### Before you build

```bash
npx tsc --noEmit        # typecheck the app
npm run check:offline   # offline audit
npm run build:editor    # rebuild src/editor/editorHtml.ts from editor/
npm run build:runner    # rebuild src/runner/runnerHtml.ts from runner/
```

The two generated bundle modules are committed, so a plain `npm ci` + prebuild is enough
unless you changed `editor/` or `runner/`.
