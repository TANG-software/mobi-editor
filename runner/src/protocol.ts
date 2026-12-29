/**
 * Wire protocol between React Native and the runner WebView.
 *
 * These types mirror `src/lib/runner/types.ts` in the app exactly — the runner
 * is bundled on its own (it must not import app code, so that `runner/` stays a
 * self-contained project). If the contract changes, change both.
 *
 *   in : window.__runner.cmd({ type: 'run', id, language, code, fileName })
 *   out: { type: 'ready' }
 *        { type: 'line', id, kind, text }
 *        { type: 'done', id, ok, durationMs }
 */

export type RunnerLanguage =
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'html'
  | 'css'
  | 'python'
  | 'sql';

export type OutputKind = 'stdout' | 'stderr' | 'result' | 'system';

export interface OutputLine {
  kind: OutputKind;
  text: string;
}

export interface RunResult {
  ok: boolean;
  lines: OutputLine[];
  durationMs: number;
}

export interface RunCommand {
  type: 'run';
  id: string;
  language: RunnerLanguage;
  code: string;
  fileName?: string;
}

export type RunnerMessage =
  | { type: 'ready' }
  | { type: 'line'; id: string; kind: OutputKind; text: string }
  | { type: 'done'; id: string; ok: boolean; durationMs: number };

interface Bridge {
  postMessage(payload: string): void;
}

function bridge(): Bridge | null {
  const w = window as unknown as { ReactNativeWebView?: Bridge };
  return w.ReactNativeWebView ?? null;
}

/** Post one protocol message to the native side (no-op outside a WebView). */
export function post(msg: RunnerMessage): void {
  let payload: string;
  try {
    payload = JSON.stringify(msg);
  } catch {
    payload = JSON.stringify({ type: 'line', id: '', kind: 'stderr', text: 'runner: message was not serializable' });
  }
  const b = bridge();
  if (!b) return;
  try {
    b.postMessage(payload);
  } catch {
    /* the WebView is going away; nothing useful to do */
  }
}

/** True when we are actually hosted in the app (used only for logging). */
export function hasBridge(): boolean {
  return bridge() !== null;
}
