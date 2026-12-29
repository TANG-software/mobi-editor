# Mobi Editor — runner engine

The offline code runner that the app loads into a WebView with
`source={{ html }}`. It is a **single self-contained HTML page**: no file://
loading, no CDN, no network. `build.mjs` bundles everything with esbuild and
writes it to `../src/runner/runnerHtml.ts` as `RUNNER_HTML`, exactly like
`editor/` does for the CodeMirror engine.

```
cd runner
npm install
npm run build        # node build.mjs  -> ../src/runner/runnerHtml.ts
npm run typecheck    # tsc --noEmit
```

## Contract

In (from React Native, via `injectJavaScript`):

```js
window.__runner.cmd({ type: 'run', id, language, code, fileName })
```

Out (via `window.ReactNativeWebView.postMessage(JSON.stringify(...))`):

| message | payload |
| --- | --- |
| `ready` | — (posted once, on load) |
| `line` | `id`, `kind` (`stdout` / `stderr` / `result` / `system`), `text` |
| `done` | `id`, `ok`, `durationMs` |

Types live in `src/protocol.ts` and mirror `src/lib/runner/types.ts` in the app.

## Languages

| language | how |
| --- | --- |
| `javascript` | sucrase (imports) → wrapped in an async IIFE → **Web Worker**, console captured |
| `typescript` | sucrase (types + imports) → same path |
| `jsx` / `tsx` | sucrase (jsx + types, automatic runtime) → bundled React 19 + react-dom, rendered into `#root` |
| `html` | `srcdoc` into a sandboxed iframe (own document, `allow-scripts`, no same-origin) |
| `css` | same iframe, against a sample page (header, card, list, form, table) |
| `python` | Skulpt (Python 3 mode), stdlib served from the bundled `Sk.builtinFiles`, stdout captured |
| `sql` | sql.js (SQLite/wasm, binary inlined), fresh in-memory DB per run, results printed as text tables |

The page also renders its own output panel and preview stage, so the WebView
can be displayed as-is.

## Files

| file | role |
| --- | --- |
| `src/main.ts` | `window.__runner.cmd`, run lifecycle, output cap, console shim |
| `src/protocol.ts` | wire types + `post()` |
| `src/ui.ts` | output panel, status, preview stage |
| `src/inspect.ts` | value formatting, error formatting, stack trimming |
| `src/console.ts` | console shim + `require` shim |
| `src/jsRunner.ts` | sucrase transpile, worker execution, main-thread fallback |
| `src/workerSource.ts` | the worker script (as a string, Blob URL) |
| `src/reactRunner.ts` | JSX/TSX rendering, error boundary |
| `src/htmlRunner.ts` | HTML and CSS previews |
| `src/pythonRunner.ts` | Skulpt |
| `src/sqlRunner.ts` | sql.js |
| `src/shims.d.ts` | typings for the untyped `skulpt` / sql.js / `.wasm` imports |

## Limits worth knowing

- **Infinite loops.** JavaScript/TypeScript run in a worker that is terminated
  after 10 s (`EXEC_TIMEOUT_MS`); Python is stopped by Skulpt's `execLimit`
  (8 s). Both post an error line and `done ok:false`. If a WebView refuses
  blob workers, the runner falls back to the main thread, and there a runaway
  loop can only be stopped by killing the WebView.
- **No DOM in plain JavaScript.** The worker has no `document`/`window`; the
  runner says so in a `system` line when code trips over it. JSX/TSX runs on the
  main thread and does have the DOM.
- **No module loader.** `import`/`require` work only for the modules the preview
  exposes (`react`, `react-dom`, `react-dom/client`, `react/jsx-runtime`);
  anything else throws a readable error. There is no network.
- **Async output after `done`.** An error thrown by a timer or an unhandled
  rejection after the run finished is shown in the runner's own panel but is not
  posted to the app (the run is already closed). Errors during the run are
  posted normally.
- **Output cap.** 5000 lines per run; beyond that the run prints one
  "Output truncated" system line.
- **SQL** runs in a fresh in-memory database each time (no persistence), and
  tables are capped at 200 rows in the printed output.
- **Python** is Skulpt's Python 3 subset: `input()` is unavailable (no terminal),
  and a few stdlib modules Skulpt does not implement raise `NotImplementedError`.
