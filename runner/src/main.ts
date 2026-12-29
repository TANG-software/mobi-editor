/**
 * Mobi Editor — runner engine.
 *
 * One self-contained HTML page, loaded into a WebView with `source={{ html }}`.
 * It executes user code entirely offline: JavaScript/TypeScript in a worker
 * (so loops can be killed), JSX/TSX with the bundled React, HTML/CSS in a
 * sandboxed iframe, Python with Skulpt, SQL with sql.js (wasm inlined).
 *
 * In : window.__runner.cmd({ type: 'run', id, language, code, fileName })
 * Out: { type: 'ready' } | { type: 'line', id, kind, text } | { type: 'done', id, ok, durationMs }
 */
import { makeConsole } from './console';
import type { Emit } from './console';
import { runCss, runHtml } from './htmlRunner';
import { alreadyReported, formatError } from './inspect';
import { cancelCurrentRun, runScript } from './jsRunner';
import { post } from './protocol';
import type { OutputKind, RunCommand, RunnerLanguage } from './protocol';
import { runPython } from './pythonRunner';
import { resetPreview, runJsx } from './reactRunner';
import { runSql } from './sqlRunner';
import {
  appendLine,
  clearFrame,
  clearOutput,
  setStage,
  setStatus,
} from './ui';

/** Hard cap on output lines per run (protects the WebView from a print loop). */
const MAX_LINES = 5000;

const SUPPORTED: RunnerLanguage[] = [
  'javascript',
  'typescript',
  'jsx',
  'tsx',
  'html',
  'css',
  'python',
  'sql',
];

let generation = 0;
let liveId: string | null = null;
let lineCount = 0;
let truncated = false;

/**
 * One console shim for the whole page. `sink` points at the active run's
 * emitter, and stays there after the run ends so late output (an async
 * rejection, a React render error) still reaches the output panel — it is then
 * shown in the page but not posted, because that run is already `done`.
 */
let sink: ((kind: OutputKind, text: string) => void) | null = null;
const consoleShim = makeConsole((kind, text) => {
  if (sink) sink(kind, text);
});

try {
  Object.defineProperty(globalThis, 'console', {
    value: consoleShim,
    writable: true,
    configurable: true,
    enumerable: false,
  });
} catch {
  /* a frozen global: user code keeps the native console */
}

// Last-resort safety net: an async throw from user code (a timer, an event
// handler, a React root the user created themselves) still reaches the output
// panel instead of disappearing into the WebView console.
/** Last stderr line shown, so the same error is not printed twice. */
let lastStderrLine = '';
let lastStderrAt = 0;

function firstLine(text: string): string {
  const index = text.indexOf('\n');
  return index < 0 ? text : text.slice(0, index);
}

window.addEventListener('error', (event) => {
  const detail = (event as ErrorEvent).error;
  if (detail === undefined && !(event as ErrorEvent).message) return;
  if (alreadyReported(detail)) return; // already shown by the React boundary
  const text = formatError(detail ?? (event as ErrorEvent).message);
  // React re-reports boundary errors; do not print the same one twice.
  if (firstLine(text) === lastStderrLine && Date.now() - lastStderrAt < 1000) return;
  if (sink) sink('stderr', text);
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = (event as PromiseRejectionEvent).reason;
  if (sink) sink('stderr', `Unhandled promise rejection: ${formatError(reason)}`);
});

/** Emitter for one run: splits multi-line text, caps the total, posts lines. */
function emitFor(gen: number): Emit {
  return (kind: OutputKind, text: string) => {
    if (gen !== generation) return; // superseded by a newer run
    const segments = String(text).split('\n');
    for (let i = 0; i < segments.length; i++) {
      const line = (segments[i] ?? '').replace(/\r$/, '');
      if (lineCount >= MAX_LINES) {
        truncated = true;
        continue;
      }
      lineCount++;
      if (kind === 'stderr' && i === 0) {
        lastStderrLine = line;
        lastStderrAt = Date.now();
      }
      appendLine(kind, line);
      if (liveId !== null) post({ type: 'line', id: liveId, kind, text: line });
    }
  };
}

async function handleRun(command: RunCommand): Promise<void> {
  const gen = ++generation;

  // A new run supersedes the previous one: close it out, then stop it.
  if (liveId !== null) post({ type: 'done', id: liveId, ok: false, durationMs: 0 });
  cancelCurrentRun();

  const started = performance.now();
  const id = typeof command.id === 'string' ? command.id : String(command.id ?? '');
  liveId = id;
  lineCount = 0;
  truncated = false;

  const language = command.language;
  const code = typeof command.code === 'string' ? command.code : '';

  clearOutput();
  if (language !== 'html' && language !== 'css') clearFrame();
  resetPreview();
  setStage('none');
  setStatus('running…', 'busy');

  const emit = emitFor(gen);
  sink = emit;

  let ok = false;
  try {
    switch (language) {
      case 'javascript':
      case 'typescript':
        ok = await runScript(code, language, command.fileName, emit);
        break;
      case 'jsx':
      case 'tsx':
        ok = await runJsx(code, language, command.fileName, emit);
        break;
      case 'html':
        ok = runHtml(code, emit);
        break;
      case 'css':
        ok = runCss(code, emit);
        break;
      case 'python':
        ok = await runPython(code, emit);
        break;
      case 'sql':
        ok = await runSql(code, emit);
        break;
      default:
        emit(
          'stderr',
          `Unsupported language: ${String(language)}. Supported: ${SUPPORTED.join(', ')}.`,
        );
        ok = false;
    }
  } catch (err) {
    emit('stderr', formatError(err));
    ok = false;
  }

  if (gen !== generation) return; // a newer run took over

  if (truncated) emit('system', `Output truncated at ${MAX_LINES} lines.`);

  const durationMs = Math.max(0, Math.round(performance.now() - started));
  liveId = null;
  setStatus(
    ok ? `done in ${durationMs} ms` : `failed in ${durationMs} ms`,
    ok ? 'ok' : 'fail',
  );
  post({ type: 'done', id, ok, durationMs });
}

/** The entry point the app calls through injectJavaScript. */
const runner = {
  cmd(command: RunCommand): Promise<void> {
    if (!command || (command as { type?: string }).type !== 'run') {
      return Promise.resolve();
    }
    return handleRun(command);
  },
  supported: SUPPORTED.slice(),
};

declare global {
  interface Window {
    __runner: typeof runner;
  }
}

window.__runner = runner;

// The page is parsed (this script is at the end of <body>), so we are ready.
post({ type: 'ready' });
