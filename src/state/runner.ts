/**
 * Shared runner store.
 *
 * One hidden runner WebView (mounted by the terminal screen) is registered
 * here; anything can call `run()` to push a program into it and await the
 * `RunResult`. Runs are serialised — the runner handles one command at a time.
 *
 * Contract: src/lib/runner/types.ts
 *   in : window.__runner.cmd({ type: 'run', id, language, code, fileName })
 *   out: { type: 'ready' } | { type: 'line', id, kind, text } | { type: 'done', id, ok, durationMs }
 */
import { create } from 'zustand';
import type {
  OutputLine,
  RunResult,
  RunnerCommand,
  RunnerLanguage,
  RunnerMessage,
} from '../lib/runner/types';

/** What the host WebView hands the store. */
export interface RunnerHostHandle {
  injectJavaScript: (script: string) => void;
  reload: () => void;
}

interface RunnerStoreState {
  /** True once the runner page has posted `{ type: 'ready' }`. */
  ready: boolean;
  /** True while a run is in flight. */
  busy: boolean;
  setReady: (ready: boolean) => void;
  setBusy: (busy: boolean) => void;
}

export const useRunnerStore = create<RunnerStoreState>((set) => ({
  ready: false,
  busy: false,
  setReady: (ready) => set({ ready }),
  setBusy: (busy) => set({ busy }),
}));

/** How long a single run may take before it is abandoned. */
const RUN_TIMEOUT_MS = 60_000;

interface PendingRun {
  id: string;
  command: RunnerCommand;
  lines: OutputLine[];
  resolve: (result: RunResult) => void;
  timer: ReturnType<typeof setTimeout>;
}

let host: RunnerHostHandle | null = null;
let activeId: string | null = null;
let seq = 0;
const pending = new Map<string, PendingRun>();
const queue: string[] = [];

/* ------------------------------------------------------------------ */
/* File extension → runner language                                    */
/* ------------------------------------------------------------------ */

const EXTENSION_LANGUAGE: Record<string, RunnerLanguage> = {
  py: 'python',
  pyw: 'python',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  jsx: 'jsx',
  tsx: 'tsx',
  html: 'html',
  htm: 'html',
  css: 'css',
  sql: 'sql',
};

/** Runner language for a file path, or null when the file cannot run. */
export function runnerLanguageForFile(path: string): RunnerLanguage | null {
  const name = (path ?? '').split('/').pop() ?? '';
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return null;
  const extension = name.slice(dot + 1).toLowerCase();
  return EXTENSION_LANGUAGE[extension] ?? null;
}

/* ------------------------------------------------------------------ */
/* Host registration                                                   */
/* ------------------------------------------------------------------ */

/**
 * Registers the hidden runner WebView. Returns an unregister function that
 * only clears this registration (a newer host stays in place).
 */
export function registerRunnerHost(next: RunnerHostHandle): () => void {
  host = next;
  useRunnerStore.getState().setReady(false);
  return () => {
    if (host !== next) return;
    host = null;
    useRunnerStore.getState().setReady(false);
    useRunnerStore.getState().setBusy(false);
    if (activeId) {
      const entry = pending.get(activeId);
      activeId = null;
      if (entry) {
        finish(entry, {
          ok: false,
          lines: [{ kind: 'system', text: 'runner closed' }],
          durationMs: 0,
        });
      }
    }
  };
}

/** The runner page loaded and posted `ready`. */
export function markRunnerReady(): void {
  useRunnerStore.getState().setReady(true);
  pump();
}

/* ------------------------------------------------------------------ */
/* Queue                                                               */
/* ------------------------------------------------------------------ */

function finish(entry: PendingRun, result: RunResult): void {
  if (!pending.has(entry.id)) return;
  pending.delete(entry.id);
  clearTimeout(entry.timer);
  const wasActive = activeId === entry.id;
  if (wasActive) {
    activeId = null;
    useRunnerStore.getState().setBusy(false);
  }
  entry.resolve(result);
  if (wasActive) pump();
}

function pump(): void {
  if (activeId) return;
  while (queue.length > 0) {
    const id = queue.shift() as string;
    const entry = pending.get(id);
    if (!entry) continue; // timed out while queued
    if (!host || !useRunnerStore.getState().ready) {
      queue.unshift(id);
      return; // wait for the host to load
    }
    activeId = id;
    useRunnerStore.getState().setBusy(true);
    try {
      host.injectJavaScript(
        `try{window.__runner&&window.__runner.cmd(${JSON.stringify(entry.command)});}catch(e){};true;`
      );
    } catch {
      finish(entry, {
        ok: false,
        lines: [{ kind: 'system', text: 'runner unavailable' }],
        durationMs: 0,
      });
    }
    return;
  }
}

/**
 * Runs `code` in the shared runner and resolves with its output. Never
 * rejects: failures (no host, timeout, bad language) come back as `ok: false`
 * with a system line.
 */
export function run(
  language: RunnerLanguage,
  code: string,
  fileName?: string
): Promise<RunResult> {
  return new Promise<RunResult>((resolve) => {
    seq += 1;
    const id = `term-${Date.now()}-${seq}`;
    const entry: PendingRun = {
      id,
      command: { type: 'run', id, language, code, fileName },
      lines: [],
      resolve,
      timer: setTimeout(() => {
        if (!pending.has(id)) return;
        const index = queue.indexOf(id);
        if (index >= 0) queue.splice(index, 1);
        finish(entry, {
          ok: false,
          lines: [{ kind: 'system', text: 'runner timed out' }],
          durationMs: RUN_TIMEOUT_MS,
        });
      }, RUN_TIMEOUT_MS),
    };
    pending.set(id, entry);
    queue.push(id);
    pump();
  });
}

/** Feeds one raw message from the runner WebView (`event.nativeEvent.data`). */
export function handleRunnerMessage(raw: string): void {
  let message: RunnerMessage;
  try {
    message = JSON.parse(raw) as RunnerMessage;
  } catch {
    return;
  }

  switch (message.type) {
    case 'ready':
      markRunnerReady();
      break;
    case 'line': {
      const entry = pending.get(message.id);
      if (entry) entry.lines.push({ kind: message.kind, text: message.text });
      break;
    }
    case 'done': {
      const entry = pending.get(message.id);
      if (!entry) break;
      finish(entry, {
        ok: message.ok,
        lines: entry.lines.slice(),
        durationMs: message.durationMs,
      });
      break;
    }
    default:
      break;
  }
}
