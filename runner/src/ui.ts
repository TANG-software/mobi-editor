/**
 * DOM plumbing for the runner page itself: the output panel, the status chip
 * and the preview stage (an iframe for html/css, a div for React).
 *
 * The page is meant to be displayed directly in a WebView, so this is also the
 * "own console output area" the user sees.
 */
import type { OutputKind } from './protocol';

export type StageMode = 'none' | 'frame' | 'react';

const MAX_DOM_LINES = 5000;

function el<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function clearOutput(): void {
  const out = el<HTMLDivElement>('console-out');
  if (out) out.textContent = '';
  setStatus('', '');
}

export function appendLine(kind: OutputKind, text: string): void {
  const out = el<HTMLDivElement>('console-out');
  if (!out) return;
  const line = document.createElement('div');
  line.className = `line line-${kind}`;
  // textContent — never innerHTML: user output must not become markup.
  line.textContent = text.length > 0 ? text : ' ';
  out.appendChild(line);
  while (out.childNodes.length > MAX_DOM_LINES) {
    const first = out.firstChild;
    if (!first) break;
    out.removeChild(first);
  }
  out.scrollTop = out.scrollHeight;
}

export function setStatus(text: string, tone: 'ok' | 'fail' | 'busy' | ''): void {
  const status = el<HTMLSpanElement>('console-status');
  if (!status) return;
  status.textContent = text;
  status.className = tone ? `status status-${tone}` : 'status';
}

/** Show one of the three stages: nothing, the html/css iframe, or the React host. */
export function setStage(mode: StageMode): void {
  const stage = el<HTMLDivElement>('stage');
  const frame = el<HTMLIFrameElement>('frame');
  const host = el<HTMLDivElement>('react-host');
  if (stage) stage.classList.toggle('hidden', mode === 'none');
  if (frame) frame.classList.toggle('hidden', mode !== 'frame');
  if (host) host.classList.toggle('hidden', mode !== 'react');
}

/** Load an html document into the sandboxed preview iframe. */
export function renderFrame(html: string): void {
  const frame = el<HTMLIFrameElement>('frame');
  if (!frame) return;
  frame.setAttribute('sandbox', 'allow-scripts allow-modals allow-forms allow-popups');
  // Assigning srcdoc reloads the iframe with a fresh document.
  frame.srcdoc = html;
}

export function clearFrame(): void {
  const frame = el<HTMLIFrameElement>('frame');
  if (frame) frame.srcdoc = '';
}

/** The container React renders into (also reachable as document.getElementById('root')). */
export function reactRoot(): HTMLElement | null {
  return el<HTMLElement>('root');
}

/** Wipe the React preview between runs. */
export function clearReactRoot(): void {
  const root = reactRoot();
  if (!root) return;
  root.textContent = '';
}
