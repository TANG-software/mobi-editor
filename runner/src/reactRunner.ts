/**
 * JSX / TSX preview: transpile with sucrase, then render with the React +
 * react-dom that are bundled into this page (no CDN, no network).
 *
 * The user's code runs on the main thread — it needs the DOM. A component named
 * `App` (or `Main`, or the module's default export) is rendered automatically
 * into the preview container; code that calls `createRoot()` itself works too.
 */
import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import * as jsxRuntime from 'react/jsx-runtime';
import type { Root } from 'react-dom/client';
import type { Emit } from './console';
import { makeRequire } from './console';
import { formatError, markReported } from './inspect';
import { transpile, wrapUserCode, runOnMainThread } from './jsRunner';
import { clearReactRoot, reactRoot, setStage } from './ui';

/** Containers the user's own `createRoot()` calls have claimed. */
let userRooted = new WeakSet<Element>();
let currentRoot: Root | null = null;

/** Tear down the previous React tree so a new run starts from a clean page. */
export function resetPreview(): void {
  if (currentRoot) {
    try {
      currentRoot.unmount();
    } catch {
      /* already unmounted */
    }
    currentRoot = null;
  }
  userRooted = new WeakSet<Element>();
  clearReactRoot();
}

/** Where React's own error callbacks send their output (set for each run). */
let activeEmit: Emit | null = null;

function reportReactError(error: unknown): void {
  markReported(error);
  if (activeEmit) activeEmit('stderr', formatError(error));
}

/**
 * `createRoot` for both the auto-render and the user's own code. React 19 logs
 * caught/uncaught errors to console.error by default; we route them into the
 * output panel instead (and the error boundary reports caught ones itself).
 */
function trackedCreateRoot(container: Element | DocumentFragment, options?: unknown): Root {
  userRooted.add(container as Element);
  const merged = Object.assign({}, (options ?? {}) as Record<string, unknown>, {
    onCaughtError: () => {
      /* PreviewBoundary already reported it */
    },
    onUncaughtError: reportReactError,
    onRecoverableError: reportReactError,
  });
  const root = ReactDOMClient.createRoot(container as Element, merged as never);
  currentRoot = root;
  return root;
}

function isReactElement(value: unknown): boolean {
  return (
    !!value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { $$typeof?: unknown }).$$typeof === 'symbol'
  );
}

/** `require('react')`-style interop: default import gets the namespace itself. */
function interop(mod: unknown): unknown {
  const base = (mod ?? {}) as Record<string, unknown>;
  return Object.assign({ __esModule: true, default: mod }, base);
}

interface PreviewState {
  rendered: boolean;
  failed: boolean;
}

interface BoundaryProps {
  onError: (error: unknown) => void;
  children?: React.ReactNode;
}

interface BoundaryState {
  failed: boolean;
}

/**
 * Catches render errors from the user's components. Without this, React 19
 * rethrows them as an uncaught page error and the run would look successful.
 */
class PreviewBoundary extends React.Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    this.props.onError(error);
  }

  render(): React.ReactNode {
    return this.state.failed ? null : (this.props.children ?? null);
  }
}

/** A human-readable label for whatever the user rendered. */
function candidateName(candidate: unknown): string {
  if (typeof candidate === 'function') {
    return (candidate as { name?: string }).name || 'Component';
  }
  if (isReactElement(candidate)) {
    const type = (candidate as { type?: unknown }).type;
    if (typeof type === 'function') {
      return (type as { name?: string }).name || 'Component';
    }
    if (typeof type === 'string') return type;
  }
  return 'element';
}

function renderInto(candidates: unknown[], emit: Emit, state: PreviewState): void {
  const container = reactRoot();
  if (!container) {
    emit('stderr', 'Preview container is missing — cannot render.');
    return;
  }
  // The user's own createRoot()/render() already owns this container.
  if (userRooted.has(container) || container.childNodes.length > 0) return;

  let candidate: unknown;
  for (const c of candidates) {
    if (typeof c === 'function' || isReactElement(c)) {
      candidate = c;
      break;
    }
  }
  if (candidate === undefined) return;

  const element = isReactElement(candidate)
    ? (candidate as React.ReactElement)
    : React.createElement(candidate as React.ComponentType);

  try {
    const root = trackedCreateRoot(container);
    root.render(
      React.createElement(PreviewBoundary, {
        onError: (error: unknown) => {
          state.failed = true;
          markReported(error); // the window-error handler would repeat it
          emit('stderr', formatError(error));
        },
      }, element),
    );
    state.rendered = true;
    emit('system', `Rendered <${candidateName(candidate)} /> into the preview`);
  } catch (err) {
    state.failed = true;
    emit('stderr', formatError(err));
  }
}

/**
 * Code appended inside the user's scope: it can see their `App`/`Main`
 * declarations, so it can hand the component to the renderer.
 */
const AUTO_RENDER_TAIL = `
try {
  __mobiAutoRender(
    typeof App !== 'undefined' ? App : undefined,
    typeof Main !== 'undefined' ? Main : undefined,
    typeof module !== 'undefined' && module && module.exports
      ? (module.exports.default || module.exports.App || undefined)
      : undefined
  );
} catch (e) {
  console.error(e);
}
`;

export async function runJsx(
  source: string,
  language: 'jsx' | 'tsx',
  fileName: string | undefined,
  emit: Emit,
): Promise<boolean> {
  const transpiled = transpile(source, language, fileName);
  if (transpiled.error) {
    emit('stderr', transpiled.error);
    return false;
  }

  resetPreview();
  setStage('react');

  const state: PreviewState = { rendered: false, failed: false };
  activeEmit = emit;
  const autoRender = (a: unknown, b: unknown, c: unknown): void => {
    renderInto([a, b, c], emit, state);
  };

  const modules: Record<string, unknown> = {
    react: interop(React),
    'react-dom': interop(ReactDOMClient),
    'react-dom/client': interop(Object.assign({}, ReactDOMClient, { createRoot: trackedCreateRoot })),
    'react/jsx-runtime': jsxRuntime,
    'react/jsx-dev-runtime': jsxRuntime,
  };

  const moduleObject: { exports: Record<string, unknown> } = { exports: {} };
  const shims: Record<string, unknown> = {
    require: makeRequire(modules),
    module: moduleObject,
    exports: moduleObject.exports,
    React,
    ReactDOM: Object.assign({}, ReactDOMClient, { createRoot: trackedCreateRoot }),
    ReactDOMClient: Object.assign({}, ReactDOMClient, { createRoot: trackedCreateRoot }),
    createRoot: trackedCreateRoot,
    render: (node: unknown) => renderInto([node], emit, state),
    __mobiAutoRender: autoRender,
  };

  const ok = await runOnMainThread(
    wrapUserCode(transpiled.code, AUTO_RENDER_TAIL),
    emit,
    shims,
  );

  // React flushes a root render asynchronously: give it a moment so a render
  // error reaches the error boundary (and therefore the output) before we
  // report the run as finished.
  if (state.rendered && !state.failed) {
    await new Promise<void>((resolve) => setTimeout(resolve, 60));
  }

  const container = reactRoot();
  const didRender = state.rendered || (container !== null && userRooted.has(container));
  if (ok && !state.failed && !didRender) {
    emit(
      'system',
      'Nothing was rendered — define a component named `App` (or `Main`), call render(<App />), or call createRoot(document.getElementById("root")).render(...) yourself.',
    );
  }
  return ok && !state.failed;
}
