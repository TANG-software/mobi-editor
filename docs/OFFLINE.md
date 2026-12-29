# Offline audit — Mobi Editor

Mobi Editor is designed to work with **no network at runtime**. Every third-party runtime the
app executes (the code editor engine, the code runner, the SQLite wasm, the Python stdlib) is
bundled into the repository and loaded from an in-memory HTML string. Nothing is downloaded at
run time.

This document lists what is bundled, how it is loaded, and the proof.

---

## 1. What is bundled

| Runtime | Source | Bundled into | Loaded by |
| --- | --- | --- | --- |
| **Editor engine** — CodeMirror 6 + Lezer grammars (JS/TS, Python, C++, Java, HTML, CSS, SQL, JSON, Markdown, XML, YAML, Go, Rust, PHP), one-dark theme | `editor/` (`@codemirror/*` ^6.x, `@lezer/highlight`) | `src/editor/editorHtml.ts` (generated, ~1.09 MB, exports `EDITOR_HTML`) | `src/components/CodeEditor.tsx` — `<WebView source={{ html: EDITOR_HTML }} />` |
| **Runner engine** — JS/TS/JSX/TSX via sucrase 3.35.1, React 19.3.1 + react-dom 19.3.1, HTML/CSS preview in a sandboxed iframe | `runner/` | `src/runner/runnerHtml.ts` (generated, ~2.39 MB, exports `RUNNER_HTML`) | `src/components/RunPanel.tsx`, `src/components/TerminalView.tsx` — `<WebView source={{ html: RUNNER_HTML }} />` |
| **Python** — Skulpt 1.2.0 + its Python stdlib (inlined as strings inside the runner bundle) | `runner/` (`skulpt` ^1.2.0) | `src/runner/runnerHtml.ts` | same runner WebView |
| **SQL** — sql.js 1.17.0 (SQLite compiled to WebAssembly) | `runner/` (`sql.js` ^1.12.0) | `src/runner/runnerHtml.ts` | same runner WebView |
| **SQLite wasm binary** — `sql-wasm-browser.wasm` | `runner/node_modules/sql.js/dist/` | inlined into `src/runner/runnerHtml.ts` as base64 via esbuild's `binary` loader (~917 KB of base64, wasm magic `AGFzbQ`) | passed to `initSqlJs({ wasmBinary })` — never fetched |
| **App icons / splash / favicon** | `assets/*.png` (icon, splash-icon, adaptive icon layers, favicon) | committed in the repo, referenced from `app.json` | Expo asset pipeline (local) |
| **UI icon glyphs** — `@expo/vector-icons` ^15.1.1 | npm dependency | bundled by Metro from `node_modules` at build time | local font files in the app bundle |

Fonts: the WebViews use the system font stack (`-apple-system, "Segoe UI", Roboto, sans-serif`
and `ui-monospace, …`). There is **no web font download** — no `fonts.googleapis.com`,
`fonts.gstatic.com` or `@font-face` with a URL anywhere in the bundles (the single `@font-face`
string in `editorHtml.ts` is a CSS grammar keyword in `@codemirror/lang-css`, not a rule).

---

## 2. How the bundles are built and loaded

Both engines are built with esbuild into a single self-contained HTML document and written as a
TypeScript string module:

- `editor/build.mjs` → `src/editor/editorHtml.ts` (`export const EDITOR_HTML = \`…\``)
- `runner/build.mjs` → `src/runner/runnerHtml.ts` (`export const RUNNER_HTML = \`…\``)

Key points:

- **Inlined wasm.** `runner/build.mjs` sets `loader: { '.wasm': 'binary' }` and
  `runner/src/sqlRunner.ts` imports `sql-wasm-browser.wasm` and passes it as
  `initSqlJs({ wasmBinary })`. sql.js therefore never resolves a wasm URL.
- **No external tags.** The generated HTML has no `<script src>`, no `<link>`, no
  `url(http…)` in CSS, and no remote `<img>`.
- **Inline WebView source.** Every WebView uses `source={{ html: … }}` with no `baseUrl` and no
  remote `uri`, so the document is loaded from memory (about:blank origin), not over HTTP.
- **No app-level network calls.** No `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`,
  `sendBeacon`, `importScripts` or `axios` anywhere in hand-written `src/` (see §3).
- No `expo-updates`, no remote config, no analytics SDK in `package.json`.

Rebuild (only needed if you change `editor/` or `runner/` source):

```bash
npm run build:editor          # editor/build.mjs  -> src/editor/editorHtml.ts
npm --prefix runner run build # runner/build.mjs  -> src/runner/runnerHtml.ts
```

---

## 3. Proof

### 3.1 The check script

`scripts/check-offline.mjs` scans every file in `src/` and fails (exit 1) when:

1. an http(s) URL appears that is not on the documented allowlist below;
2. a hand-written source file (anything in `src/` except the two generated bundles) uses
   `fetch(`, `XMLHttpRequest`, `importScripts(`, `WebSocket`, `EventSource`, `sendBeacon` or
   `axios`;
3. a generated bundle contains `<script src=`, `<link>`, `url(http…)`, `@import url(http…)` or
   a remote `<img src>`;
4. the bundled runtimes are missing or truncated, or the sql.js wasm is no longer inlined (no
   base64 wasm magic `AGFzbQ` in `runnerHtml.ts`).

Run it:

```bash
node scripts/check-offline.mjs
# offline check OK — 38 source file(s), 36 URL literal(s), all allowlisted; no network APIs;
# editor and runner bundles are self-contained (sql.js wasm inlined).
```

It exits 1 on a planted violation, e.g. a file containing
`fetch('https://cdn.jsdelivr.net/x.js')` reports both the forbidden CDN host and the `fetch()`
call.

### 3.2 Manual grep

```bash
# every URL literal in src/
grep -rhoE 'https?://[A-Za-z0-9._/~%:@?=&+(),;-]+' src/ | sort -u

# network APIs in hand-written source (excluding the generated bundles)
grep -rnE '\bfetch\b|XMLHttpRequest|importScripts|WebSocket|EventSource|sendBeacon|axios' \
  src/ --include='*.ts' --include='*.tsx' | grep -v 'editorHtml.ts\|runnerHtml.ts'
# -> no matches

# external loaders in the generated bundles
grep -c '<script src' src/editor/editorHtml.ts src/runner/runnerHtml.ts   # -> 0, 0
grep -c '<link'      src/editor/editorHtml.ts src/runner/runnerHtml.ts   # -> 0, 0
```

### 3.3 The only URLs in `src/` — all inert literals

All 36 URL literals (19 unique) fall into these groups; none is ever requested by the app:

| URL(s) | Where | Why it is inert |
| --- | --- | --- |
| `http://www.w3.org/2000/svg`, `…/1999/xlink`, `…/XML/1998/namespace`, `…/1998/Math/MathML`, `http://www.w3.org/TR/NOTE-datetime` | CodeMirror / Skulpt bundles | XML namespace identifiers and a format note in a docstring |
| `http://www.zope.org/…`, `http://dir.yahoo.com/…`, `http://webexhibits.org/…`, `http://www.twinsun.com/…`, `http://www.phys.uu.nl/…`, `http://www.cl.cam.ac.uk/…` | Skulpt Python stdlib (`datetime` docstrings) | Documentation text inside bundled Python source |
| `https://xkcd.com/353/` | Skulpt `antigravity.py` | Literal source of the stdlib easter-egg module, only runs if user code imports it |
| `https://react.dev/errors/` | React bundle | Prefix of React error message strings |
| `https://github.com/sql-js/sql.js/pull/647` | sql.js bundle | Comment in the upstream source |
| `http://get.webgl.org` | Skulpt WebGL shim | `<a href>` text inside an error message string |
| `http://foo.com`, `http://foo.com/` | Bundled URL parser | Placeholder host used to parse relative URLs; never opened |
| `http://localhost:8080/320x` | Skulpt `imageProxy` default | Default value, only used if Python code draws an image |
| `https://example.com` | `src/lib/snippets.ts` | Markdown link example inserted into a new file as text |

### 3.4 sql.js wasm is inlined

```bash
grep -c 'AGFzbQ' src/runner/runnerHtml.ts      # -> 1  (base64 of "\0asm", the wasm magic)
```

`runner/src/sqlRunner.ts` imports the `.wasm` file and passes the bytes directly:
`initSqlJs({ wasmBinary })`. esbuild's `binary` loader embeds it, so sql.js's internal
`fetch`/`XMLHttpRequest` code path for locating the wasm is never taken.

### 3.5 Assets

```bash
ls assets
# android-icon-background.png  android-icon-foreground.png  android-icon-monochrome.png
# favicon.png  icon.png  splash-icon.png
```

All referenced from `app.json` by relative path and committed to the repo. No remote image URLs
in `app.json` or in any component.

---

## 4. Honest notes (things that are not app-initiated fetches)

- **User code can still reach the network.** A user's own HTML/CSS/Python snippet may contain a
  URL (e.g. `<img src="https://…">` in the preview iframe, or `urllib.request.urlopen(...)` in
  Python — Skulpt's stdlib includes an XHR-based `urlopen`). That is the user's code, not the
  app, and is the same as opening a web page. The app itself never initiates a request.
- **WebView flags.** The three WebViews set `originWhitelist={['*']}` and
  `allowUniversalAccessFromFileURLs` / `allowFileAccess`. These *permit* network access from the
  inline document; they do not cause any. They could be tightened (e.g. a restrictive
  `originWhitelist` and `blockNetwork`-style props) as a later hardening step; no runtime URL
  exists today for them to allow.
- **Android INTERNET permission.** Expo's default manifest includes `android.permission.INTERNET`
  (needed for the dev server). No app code uses it; it could be removed in `app.json` via a
  build-properties plugin if a fully sandboxed release is wanted.
- **The `fetch` / `XMLHttpRequest` occurrences inside `src/runner/runnerHtml.ts`** belong to
  bundled third-party code: sql.js's fallback wasm loader (unused, see §3.4) and Skulpt's
  `urllib.request` (only reachable from user Python code, see above). The check script therefore
  allows them in the generated bundle but rejects any network API in hand-written source.
