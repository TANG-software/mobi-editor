/**
 * Value formatting for `console.log` and friends, and for errors.
 *
 * The runner has to render everything as *text* (the app shows plain lines), so
 * we need a small, dependency-free `util.inspect`-ish formatter that never
 * throws, never recurses forever and never produces a wall of text.
 */

const MAX_DEPTH = 3;
const MAX_ARRAY = 100;
const MAX_KEYS = 40;
const MAX_STRING = 2000;

function quote(s: string): string {
  const clipped = s.length > MAX_STRING ? `${s.slice(0, MAX_STRING)}…` : s;
  return `'${clipped.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\t/g, '\\t')}'`;
}

function ctorName(value: object): string {
  try {
    const c = (value as { constructor?: { name?: string } }).constructor;
    return c && typeof c.name === 'string' ? c.name : '';
  } catch {
    return '';
  }
}

/** Format any value the way a console would print it, as a single line. */
export function inspect(value: unknown, depth = 0, seen?: Set<object>): string {
  const stack = seen ?? new Set<object>();

  if (value === null) return 'null';
  if (value === undefined) return 'undefined';

  const t = typeof value;

  if (t === 'string') return depth === 0 ? (value as string) : quote(value as string);
  if (t === 'number') return Object.is(value, -0) ? '-0' : String(value);
  if (t === 'bigint') return `${String(value)}n`;
  if (t === 'boolean') return String(value);
  if (t === 'symbol') return String(value);
  if (t === 'function') {
    const name = (value as { name?: string }).name;
    return name ? `[Function: ${name}]` : '[Function (anonymous)]';
  }

  const obj = value as object;

  // Errors print their stack — that is what a user wants to see.
  if (obj instanceof Error) {
    return (obj.stack || `${obj.name}: ${obj.message}`).split('\n').slice(0, 6).join('\n');
  }

  if (stack.has(obj)) return '[Circular]';
  if (depth > MAX_DEPTH) return `[${ctorName(obj) || 'Object'}]`;
  stack.add(obj);

  try {
    if (Array.isArray(obj)) {
      const parts: string[] = [];
      const n = Math.min(obj.length, MAX_ARRAY);
      for (let i = 0; i < n; i++) parts.push(inspect(obj[i], depth + 1, stack));
      if (obj.length > n) parts.push(`… ${obj.length - n} more`);
      return parts.length ? `[ ${parts.join(', ')} ]` : '[]';
    }

    if (obj instanceof Date) return obj.toISOString();
    if (obj instanceof RegExp) return String(obj);
    if (obj instanceof Map) {
      const parts: string[] = [];
      let i = 0;
      for (const [k, v] of obj) {
        if (i++ >= MAX_KEYS) {
          parts.push('…');
          break;
        }
        parts.push(`${inspect(k, depth + 1, stack)} => ${inspect(v, depth + 1, stack)}`);
      }
      return `Map(${obj.size}) { ${parts.join(', ')} }`;
    }
    if (obj instanceof Set) {
      const parts: string[] = [];
      let i = 0;
      for (const v of obj) {
        if (i++ >= MAX_KEYS) {
          parts.push('…');
          break;
        }
        parts.push(inspect(v, depth + 1, stack));
      }
      return `Set(${obj.size}) { ${parts.join(', ')} }`;
    }

    // DOM-ish node: `<div id="root">` is far more useful than `{}`.
    const maybeEl = obj as { nodeType?: number; nodeName?: string; id?: string };
    if (typeof maybeEl.nodeType === 'number' && typeof maybeEl.nodeName === 'string') {
      const name = maybeEl.nodeName.toLowerCase();
      const id = maybeEl.id ? `#${maybeEl.id}` : '';
      return maybeEl.nodeType === 1 ? `<${name}${id}>` : name;
    }

    if (obj instanceof ArrayBuffer) return `ArrayBuffer(${obj.byteLength})`;
    if (ArrayBuffer.isView(obj)) {
      const view = obj as unknown as { length?: number; byteLength: number };
      return `${ctorName(obj)}(${view.length ?? view.byteLength})`;
    }

    const name = ctorName(obj);
    const keys = Object.keys(obj as Record<string, unknown>);
    if (keys.length === 0) {
      if (name && name !== 'Object') {
        const s = String(obj);
        return s === '[object Object]' ? `${name} {}` : s;
      }
      return '{}';
    }
    const parts: string[] = [];
    const n = Math.min(keys.length, MAX_KEYS);
    for (let i = 0; i < n; i++) {
      const k = keys[i];
      let v: unknown;
      try {
        v = (obj as Record<string, unknown>)[k];
      } catch {
        v = '[Getter threw]';
      }
      parts.push(`${k}: ${inspect(v, depth + 1, stack)}`);
    }
    if (keys.length > n) parts.push(`… ${keys.length - n} more`);
    const prefix = name && name !== 'Object' ? `${name} ` : '';
    return `${prefix}{ ${parts.join(', ')} }`;
  } finally {
    stack.delete(obj);
  }
}

/**
 * Errors already reported through a React error boundary, so the global
 * window-error handler does not print them a second time.
 */
const reportedErrors = new WeakSet<object>();

export function markReported(error: unknown): void {
  if (error && typeof error === 'object') reportedErrors.add(error as object);
}

export function alreadyReported(error: unknown): boolean {
  return !!error && typeof error === 'object' && reportedErrors.has(error as object);
}

/**
 * Keep the user's own frames and drop the bundled runtime's (React internals,
 * the runner's own wrapper). A stack full of minified React frames tells the
 * user nothing.
 */
function trimStack(stack: string): string {
  const lines = stack.split('\n');
  const head = lines[0] ?? '';
  const frames = lines.slice(1).filter((l) => l.trim().length > 0);
  const userFrames = frames.filter((f) => /mobi-user-code\.js|<anonymous>/.test(f));
  const kept = userFrames.length > 0 ? userFrames : frames;
  return [head, ...kept.slice(0, 6)].join('\n');
}

/** Turn anything thrown (or rejected) into a readable text line. */
export function formatError(err: unknown): string {
  if (err === null || err === undefined) return `Uncaught ${String(err)}`;
  if (typeof err === 'string') return err;
  if (err instanceof Error) {
    const stack = err.stack;
    if (stack && stack.length > 0) return trimStack(stack);
    return `${err.name}: ${err.message}`;
  }
  // Skulpt throws plain objects with {tp$name, args, traceback}; the Python
  // runner formats those itself, so anything else is best-effort.
  try {
    return inspect(err);
  } catch {
    return String(err);
  }
}

/** Join console.log's arguments the way a terminal would. */
export function formatArgs(args: unknown[]): string {
  return args.map((a) => inspect(a, 0)).join(' ');
}
