# Roadmap and agent prompts

Part 1 (this repository) is the base: editor engine, file workspace, tabs, settings.
Everything below is deliberately split into parts that one agent session can finish. Each
prompt is self-contained — paste it into a fresh session with the repository attached, and the
agent has everything it needs.

A separate browser-first editor lives in the `vice-editor` repository. If a part is worth doing
on both platforms, build the shared core once and let both shells use it — but do not try to
share the editor engines, they are different (Monaco vs CodeMirror 6).

Order matters: Parts 2 → 3 → 4 are the backbone. Part 6 (language intelligence) is what makes
it feel like a real IDE. Part 7 (AI) is the differentiator on mobile.

---

## Part 2 — Workspace power tools

**Goal:** the file operations a real project needs, plus search across the whole project.

```
You are extending "Mobi Editor", a mobile-first code editor (Expo SDK 58 + React Native +
expo-router, with a CodeMirror 6 editor running in a WebView). Read README.md first — it
documents the architecture and the native↔editor command bridge. Read src/state/workspace.ts,
src/lib/fs.ts and src/components/ to match the existing style: zustand stores, no
class components, StyleSheet styles, colours from src/lib/theme.ts, Ionicons only.

Build the workspace power tools:

1. Project-wide search: a new screen or panel that greps every text file under the workspace
   root for a query, with case/whole-word/regex toggles, results grouped by file with line
   numbers and a matching snippet, and tapping a result opens that file scrolled to the line
   (use the existing `gotoLine` editor command). Cap results and show the count. Keep it fast:
   skip binaries and files over 1 MB, and read files with expo-file-system.
2. Search and replace across files, with a confirmation before writing, and an undo-safe path
   (write to a temp file, then move).
3. Multi-root workspaces: let the user keep several project folders and switch between them
   from the explorer header. Persist the list in config.
4. Tab improvements: reorder tabs by long-press drag, a "close others" / "close saved" action
   in the command palette, and restoring open tabs on app launch.
5. File operations: duplicate, move into a folder, and copy path — all from the existing
   long-press action sheet in the explorer.
6. Hardware keyboard support: on tablets and with a Bluetooth keyboard, wire real shortcuts
   (Cmd/Ctrl+S save, +P palette, +F find, +N new file, +W close tab) through a key handler,
   and hide the on-screen key bar when a hardware keyboard is attached.

Do not change the editor bridge protocol — extend it only by adding new commands, and document
any addition in README.md. Run `npx tsc --noEmit` and make sure it passes. Update README.md's
feature table.
```

---

## Part 3 — Terminal and running code

**Goal:** execute code without leaving the app. This is the single biggest gap between a text
editor and a development environment.

```
You are extending "Mobi Editor", a mobile-first code editor (Expo SDK 58 + React Native +
expo-router). Read README.md first for the architecture, then src/app/terminal.tsx, which is
currently a placeholder screen.

Build a working terminal:

1. Pick the approach and justify it in a short design note at the top of the new module. The
   realistic options are (a) a WebAssembly shell (xterm.js + a wasm bash/zsh) running inside the
   existing WebView, and (b) a native PTY module behind an Expo config plugin, which needs a
   development build instead of Expo Go. Prefer (a) for the base implementation so the app still
   runs in Expo Go, and structure the code behind a small `TerminalBackend` interface so (b) can
   drop in later.
2. Full-screen terminal UI: xterm.js in a WebView, a virtual key row with Ctrl, Esc, Tab, arrows,
   pipe, tilde and slash (copy the visual language of src/components/KeyBar.tsx), and a
   session that survives navigation away and back.
3. Run buttons: the play button in TopBar should run the active file with the right interpreter
   (python main.py, node index.js, and so on), streaming stdout/stderr into the terminal.
4. An output panel variant for "run and show result" without a full shell, for users who just
   want to see their script's output.
5. Saved commands: let the user pin commands like `python main.py` and run them with one tap.

Constraints: no network calls at runtime beyond what the terminal itself needs; keep the
WebView payloads self-contained and bundled like src/editor/editorHtml.ts is. Run
`npx tsc --noEmit` and make sure it passes. Update README.md.
```

---

## Part 4 — Git and source control

**Goal:** clone, commit, branch, push from the phone.

```
You are extending "Mobi Editor", a mobile-first code editor (Expo SDK 58 + React Native +
expo-router). Read README.md first, then src/app/git.tsx, which is a placeholder.

Build source control:

1. A git backend. Recommended: isomorphic-git (pure JavaScript, no native module, keeps the app
   in Expo Go) operating on the workspace directory through a filesystem adapter backed by
   expo-file-system. Wrap it in a `GitBackend` interface so native git can replace it later.
2. Repository screen: current branch, ahead/behind, changed files with staged/unstaged sections,
   stage and unstage per file and per hunk, commit with a message (and amend), discard changes
   with a confirmation.
3. A diff viewer: side-by-side and unified modes, syntax highlighted by reusing the existing
   editor engine in read-only mode (add a `readOnly` command to the bridge), with the changed
   lines tinted.
4. Branch management: list, create, switch, delete; pull, push and fetch with progress and clear
   error messages for auth and conflict failures.
5. Credentials: never write tokens to a plain file. Use expo-secure-store, and support GitHub /
   GitLab OAuth device flow for sign-in.
6. Conflict handling: show conflicted files, and a simple "keep mine / keep theirs / edit" flow.

Keep every write operation behind an explicit confirmation. Run `npx tsc --noEmit` and make sure
it passes. Update README.md.
```

---

## Part 5 — Extension system

**Goal:** turn the editor into a platform. This is what makes it compete with VS Code rather
than imitate it.

```
You are extending "Mobi Editor", a mobile-first code editor (Expo SDK 58 + React Native +
expo-router) with a CodeMirror 6 editor in a WebView. Read README.md first, especially the
native↔editor command bridge table, then src/app/extensions.tsx (placeholder).

Design and build an extension system:

1. Manifest format: a JSON file declaring id, name, version, author, engines.mobi range,
   contributed commands, languages (extension → language id + a TextMate grammar file),
   keybindings, settings and UI slots. Write the schema down and validate it on install.
2. Runtime: extensions run as sandboxed JavaScript — no direct filesystem or network access.
   All capabilities go through a narrow, versioned API surface (`mobi.workspace.readFile`,
   `mobi.editor.insertText`, `mobi.ui.showMessage`, and so on) that the host mediates, with
   per-extension permission prompts on first use.
3. Host API implementation: bridge extension calls into the existing zustand stores and the
   editor command table, so an extension can read the active document, apply edits, register a
   command in the palette and add a status-bar item.
4. Install flow: install from a local .zip, from a URL, and from a small built-in marketplace
   screen listing first-party extensions. Enable, disable, update, uninstall.
5. Ship two first-party extensions as proof: (a) a formatter that wraps a JS/JSON formatter, and
   (b) a live HTML/CSS preview panel that renders the current file in a WebView.

Security is the whole point here: an extension must not be able to escape the sandbox, read
files it has no permission for, or phone home without the user seeing it. Document the threat
model in a `docs/extensions.md`. Run `npx tsc --noEmit` and make sure it passes.
```

---

## Part 6 — Language intelligence

**Goal:** completions, diagnostics and go-to-definition — the thing that separates an IDE from
a highlighted text area.

```
You are extending "Mobi Editor", a mobile-first code editor (Expo SDK 58 + React Native) with a
CodeMirror 6 engine in a WebView. Read README.md first, especially the bridge protocol and
editor/src/main.ts.

Add language intelligence, starting with Python and JavaScript/TypeScript:

1. Architecture: a language server protocol client that speaks LSP over a WebSocket or a
   postMessage transport to a server that runs either (a) in a worker inside the editor WebView,
   or (b) in a separate WebView dedicated to analysis. Recommend (a) for the base — no native
   module, still runs in Expo Go — and document the trade-offs.
2. Diagnostics: underline errors and warnings, a problems panel listing them with file and line,
   and a count in the status bar. Tapping a problem jumps to it.
3. Completions: feed LSP completion items into the existing CodeMirror autocomplete source
   (currently `activateOnTyping: true` with no source registered — register a real one).
4. Hover, go-to-definition and find-references, exposed as touch gestures: long-press a symbol
   opens a sheet with "Definition", "References", "Hover info".
5. Symbol outline: a sheet listing the file's functions and classes for quick navigation.
6. Keep it optional and lazy: a large file must not block typing. Analysis runs debounced, off
   the main editor thread.

Extend the bridge only by adding commands, and update the command table in README.md. Run
`npx tsc --noEmit` in both the app root and editor/ and make sure both pass.
```

---

## Part 7 — AI assistant

**Goal:** the feature that makes a phone editor worth using. Inline edits, not a chat sidebar
bolted on.

```
You are extending "Mobi Editor", a mobile-first code editor (Expo SDK 58 + React Native) with a
CodeMirror 6 engine in a WebView. Read README.md first for the bridge protocol.

Build an AI coding assistant that is native to touch:

1. Inline edit: select code (or place the cursor in a function), tap the sparkle button in the
   key bar, type an instruction, and get a diff preview with Accept / Reject — never a silent
   overwrite. Reuse the diff viewer built in Part 4 if it exists.
2. Explain and fix: from the same sheet, "Explain this", "Find the bug", "Add error handling",
   "Write tests" — each produces a diff or a short answer sheet.
3. Ghost text: single-line inline suggestion after a pause in typing, accepted with a tap on a
   floating chip. Debounced, cancellable, and never sends the whole file — send the visible
   window plus context.
4. A provider abstraction: one interface, several backends (a hosted API key the user pastes in
   settings, plus a local model option later). Keys go in expo-secure-store, never in a config
   file, and the UI must state clearly what is sent off-device before the first request.
5. Offline and privacy: a master switch that disables all AI features, and a per-request
   indicator showing exactly what context left the device.

Run `npx tsc --noEmit` and make sure it passes. Update README.md and the settings screen.
```

---

## Part 8 — Polish and release

**Goal:** get it on the Play Store and the App Store.

```
You are preparing "Mobi Editor", a mobile-first code editor (Expo SDK 58 + React Native +
expo-router), for release. Read README.md first.

1. App identity: real icon and adaptive icon, splash screen, app name, and store-ready
   screenshots at the required sizes. Generate the assets from a single source image.
2. Stability: a global error boundary, crash reporting (Sentry or equivalent), and a friendly
   recovery screen instead of a white screen. Persist open tabs and unsaved buffers so a crash
   never loses text.
3. Performance pass: measure cold start and time-to-editable on a low-end Android device,
   lazy-load the editor WebView payload, and make sure a 5,000-line file scrolls smoothly.
   Document the numbers you measure.
4. Accessibility: screen-reader labels on every icon button, minimum 44pt touch targets, and
   dynamic type support that does not break the key bar.
5. Tests: unit tests for the workspace store and the fs layer, plus a smoke test that mounts the
   editor screen. Add a GitHub Actions workflow running typecheck and tests on every push.
6. EAS: build profiles for development, preview and production; document how to run
   `eas build` for Android and iOS in README.md.
7. Legal: pick a licence (MIT or Apache-2.0), add a privacy policy covering local-only storage
   and any AI/telemetry features, and a CONTRIBUTING.md.

Deliver a checklist in `docs/release.md` with every store requirement and its status.
```

---

## Smaller tasks that fit anywhere

- **Themes:** a proper theme system — several dark and light themes, syntax colours from a
  palette file, and a preview in settings.
- **Snippets:** user-defined snippets with tab triggers, expanded through the editor.
- **Minimap and overview ruler:** a compact minimap for long files, and a scroll ruler showing
  search hits and diagnostics.
- **Multi-cursor and column selection:** expose them through the key bar; CodeMirror already
  supports the primitives.
- **Zen mode:** hide everything but the text, for reading on a small screen.
- **Split view on tablets:** two editors side by side, each with its own tab.
- **Remote workspaces:** connect to a server over SSH or an HTTP filesystem and edit files that
  live elsewhere.
