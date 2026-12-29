/**
 * JavaScript / TypeScript execution.
 *
 * The user's code is transpiled with sucrase (types stripped, ESM rewritten to
 * `require`, optional), wrapped in an async IIFE so top-level `await` works, and
 * then executed in a Web Worker when the WebView allows it — that gives real
 * infinite-loop protection, because a worker can simply be terminated. If a
 * worker cannot be created (some WebViews refuse blob: workers) we fall back to
 * the main thread, where a runaway loop can only be stopped by the user.
 */
import { transform } from 'sucrase';
import type { Transform } from 'sucrase';
import { formatError } from './inspect';
import { makeRequire } from './console';
import type { Emit } from './console';
import type { OutputKind } from './protocol';
import { WORKER_SOURCE } from './workerSource';

/** How long a worker run may take before it is terminated. */
export const EXEC_TIMEOUT_MS = 10_000;

export type JsLanguage = 'javascript' | 'typescript' | 'jsx' | 'tsx';

export interface TranspileResult {
  code: string;
  /** Set when sucrase could not parse the source (plain JS only — see below). */
  error?: string;
}

/**
 * Transpile TypeScript / JSX with sucrase. For plain `javascript` a sucrase
 * parse failure is not fatal: we hand the source to the engine untouched so the
 * browser's own SyntaxError is what the user sees (sucrase lags behind on the
 * newest syntax; the WebView does not).
 */
export function transpile(source: string, language: JsLanguage, fileName?: string): TranspileResult {
  const transforms: Transform[] = [];
  if (language === 'typescript' || language === 'tsx') transforms.push('typescript');
  if (language === 'jsx' || language === 'tsx') transforms.push('jsx');
  transforms.push('imports');

  try {
    const out = transform(source, {
      transforms,
      filePath: fileName,
      jsxRuntime: 'automatic',
      production: true,
      disableESTransforms: true,
    });
    return { code: out.code };
  } catch (err) {
    if (language === 'javascript') return { code: source };
    return { code: source, error: formatError(err) };
  }
}

/**
 * Wrap user code so it behaves like a module body: top-level await works, and
 * `return` at the top level is allowed. `tail` is appended in the same scope.
 */
export function wrapUserCode(code: string, tail = ''): string {
  return (
    'return (async () => {\n' +
    code +
    '\n' +
    tail +
    '\n})();\n//# sourceURL=mobi-user-code.js\n'
  );
}

/* ------------------------------------------------------------ worker path */

interface WorkerOutcome {
  ok: boolean;
}

/** Canceller for the worker run in flight (if any), used when a new run starts. */
let cancelCurrent: (() => void) | null = null;

/** Stop the worker run in flight, if there is one. */
export function cancelCurrentRun(): void {
  const cancel = cancelCurrent;
  cancelCurrent = null;
  if (cancel) {
    try {
      cancel();
    } catch {
      /* ignore */
    }
  }
}

/**
 * Try to run `wrapped` inside a Blob worker.
 * Resolves to `null` when a worker cannot be started (caller falls back to the
 * main thread), otherwise to whether the script succeeded.
 */
export function runInWorker(
  wrapped: string,
  emit: Emit,
  timeoutMs: number = EXEC_TIMEOUT_MS,
): Promise<WorkerOutcome | null> {
  let url = '';
  let worker: Worker;
  try {
    const blob = new Blob([WORKER_SOURCE], { type: 'text/javascript' });
    url = URL.createObjectURL(blob);
    worker = new Worker(url);
  } catch {
    return Promise.resolve(null);
  }

  return new Promise<WorkerOutcome | null>((resolve) => {
    let settled = false;
    let ponged = false;
    let pingTimer: number | undefined;
    let execTimer: number | undefined;
    let cancel: (() => void) | null = null;

    const finish = (result: WorkerOutcome | null) => {
      if (settled) return;
      settled = true;
      if (cancel && cancelCurrent === cancel) cancelCurrent = null;
      if (pingTimer !== undefined) clearTimeout(pingTimer);
      if (execTimer !== undefined) clearTimeout(execTimer);
      if (result === null) {
        // The worker never started: clean up right away.
        try {
          worker.terminate();
        } catch {
          /* already gone */
        }
        try {
          URL.revokeObjectURL(url);
        } catch {
          /* ignore */
        }
        resolve(null);
        return;
      }
      // Give the worker a short grace period so an async throw (a timer, an
      // unhandled rejection) still reaches the output, then shut it down.
      window.setTimeout(() => {
        try {
          worker.terminate();
        } catch {
          /* already gone */
        }
        try {
          URL.revokeObjectURL(url);
        } catch {
          /* ignore */
        }
      }, 300);
      resolve(result);
    };

    // A worker that never answers the ping is not usable here.
    pingTimer = window.setTimeout(() => {
      if (!ponged) finish(null);
    }, 2000);

    cancel = () => finish({ ok: false });
    cancelCurrent = cancel;

    worker.onmessage = (ev: MessageEvent) => {
      const data = ev.data as { type?: string; kind?: OutputKind; text?: string; ok?: boolean };
      if (!data || typeof data !== 'object') return;
      // After `done`, only late output is still interesting.
      if (settled) {
        if (data.type === 'line') emit(data.kind ?? 'stdout', data.text ?? '');
        return;
      }

      if (data.type === 'pong') {
        if (ponged) return;
        ponged = true;
        if (pingTimer !== undefined) clearTimeout(pingTimer);
        worker.postMessage({ type: 'exec', code: wrapped });
        execTimer = window.setTimeout(() => {
          emit(
            'stderr',
            `Execution stopped after ${Math.round(timeoutMs / 1000)}s — possible infinite loop.`,
          );
          finish({ ok: false });
        }, timeoutMs);
        return;
      }
      if (data.type === 'line') {
        emit(data.kind ?? 'stdout', data.text ?? '');
        return;
      }
      if (data.type === 'done') finish({ ok: data.ok === true });
    };

    worker.onerror = (ev: ErrorEvent) => {
      const message = ev && ev.message ? ev.message : 'worker error';
      if (!ponged) {
        // Could not start the worker at all → main-thread fallback.
        finish(null);
        return;
      }
      if (settled) {
        // A late uncaught throw from a timer inside the worker.
        emit('stderr', message);
        return;
      }
      emit('stderr', `Runner worker error: ${message}`);
      finish({ ok: false });
    };

    try {
      worker.postMessage({ type: 'ping' });
    } catch {
      finish(null);
    }
  });
}

/* -------------------------------------------------------- main-thread path */

type Global = Record<string, unknown>;
const G = globalThis as unknown as Global;

/**
 * Run `wrapped` on the main thread with the given globals installed for the
 * duration of the run (and restored afterwards, so React/DOM runs do not leak
 * state into the next one).
 */
export async function runOnMainThread(
  wrapped: string,
  emit: Emit,
  shims: Record<string, unknown>,
): Promise<boolean> {
  const saved: Array<[string, PropertyDescriptor | undefined]> = [];

  for (const key of Object.keys(shims)) {
    saved.push([key, Object.getOwnPropertyDescriptor(G, key)]);
    try {
      Object.defineProperty(G, key, {
        value: shims[key],
        writable: true,
        configurable: true,
        enumerable: false,
      });
    } catch {
      try {
        G[key] = shims[key];
      } catch {
        /* frozen global: skip */
      }
    }
  }

  try {
    const fn = new Function(wrapped) as () => unknown;
    await Promise.resolve(fn());
    return true;
  } catch (err) {
    emit('stderr', formatError(err));
    return false;
  } finally {
    for (let i = saved.length - 1; i >= 0; i--) {
      const entry = saved[i];
      if (!entry) continue;
      const [key, descriptor] = entry;
      try {
        if (descriptor) Object.defineProperty(G, key, descriptor);
        else delete G[key];
      } catch {
        /* ignore */
      }
    }
  }
}

/* ---------------------------------------------------------------- the run */

/**
 * Shims for a plain script: a `require` that explains itself, and a CommonJS
 * `module`/`exports` pair so sucrase's rewritten `export` statements work.
 * `console` is not here — the page installs one persistent console shim for the
 * whole session (see main.ts) so late async errors still reach the output area.
 */
export function scriptShims(): Record<string, unknown> {
  const moduleObject: { exports: Record<string, unknown> } = { exports: {} };
  return {
    require: makeRequire({}),
    module: moduleObject,
    exports: moduleObject.exports,
    global: globalThis,
  };
}

/** Run javascript / typescript. Returns whether the script succeeded. */
export async function runScript(
  source: string,
  language: 'javascript' | 'typescript',
  fileName: string | undefined,
  emit: Emit,
): Promise<boolean> {
  const transpiled = transpile(source, language, fileName);
  if (transpiled.error) {
    emit('stderr', transpiled.error);
    return false;
  }
  const wrapped = wrapUserCode(transpiled.code);

  // Worker first: it can be terminated, so a runaway loop is survivable.
  const workerOutcome = await runInWorker(wrapped, emit);
  if (workerOutcome !== null) return workerOutcome.ok;

  // No worker available in this WebView → run on the main thread.
  return runOnMainThread(wrapped, emit, scriptShims());
}
