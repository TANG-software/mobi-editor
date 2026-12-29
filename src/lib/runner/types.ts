/**
 * Contract between React Native and the runner WebView (src/runner/runnerHtml.ts).
 * The runner is a self-contained HTML page built by `runner/build.mjs`, exactly
 * like the editor engine in editor/.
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

/** Command sent from native into the runner WebView via injectJavaScript. */
export interface RunnerCommand {
  type: 'run';
  id: string;
  language: RunnerLanguage;
  code: string;
  fileName?: string;
}

/** Messages the runner posts back. */
export type RunnerMessage =
  | { type: 'ready' }
  | { type: 'line'; id: string; kind: OutputKind; text: string }
  | { type: 'done'; id: string; ok: boolean; durationMs: number };
