# Mobi Editor

A mobile-first code editor for Android and iOS, built to be genuinely usable on a phone or
tablet — not a toy text box. This is the **base (Part 1)**: the editor engine, the file
workspace, tabs and settings. Terminal, Git, extensions and language intelligence are scoped in
[AGENT_PROMPTS.md](AGENT_PROMPTS.md).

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
| Terminal, Git, extensions | Placeholder screens, scoped for Parts 3–5 |

## Run it

```bash
npm install
npx expo start          # scan the QR with Expo Go, or press a / i
```

The app runs in **Expo Go** — every native module used (WebView, file system, document picker)
is bundled in Expo Go, so no development build is needed to try it.

Typecheck, and rebuild the editor engine after changing it:

```bash
npm run typecheck                       # app
cd editor && npm install
npm run typecheck && npm run build      # engine → ../src/editor/editorHtml.ts
```

## Architecture

```
src/app/                  routes: index (workspace), settings, terminal, git, extensions
src/components/           TopBar, TabStrip, CodeEditor, KeyBar, StatusBar,
                          ExplorerDrawer, FileTree, CommandPalette, PromptModal
src/state/                zustand stores: workspace.ts (tree + tabs + buffers), settings.ts
src/lib/                  fs.ts (Expo File/Directory), languages.ts, theme.ts, storage.ts
src/editor/editorHtml.ts  GENERATED — the whole editor as one HTML string

editor/                   CodeMirror 6 engine, bundled separately
  src/main.ts             the engine: extensions, themes, command API, message bridge
  build.mjs               esbuild → single-file HTML → ../src/editor/editorHtml.ts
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
