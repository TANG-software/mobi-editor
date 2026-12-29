/** The tiny console shim we install for user code (main-thread runs). */
import { formatArgs } from './inspect';
import type { OutputKind } from './protocol';

export type Emit = (kind: OutputKind, text: string) => void;

/**
 * A console object wired to the run's output channel.
 * `log`/`info`/`debug` → stdout, `warn`/`error` → stderr, so warnings and
 * errors stand out in the app's output panel.
 */
export function makeConsole(emit: Emit): Record<string, unknown> {
  const out = (kind: OutputKind) => (...args: unknown[]) => emit(kind, formatArgs(args));
  const timers = new Map<string, number>();
  const counts = new Map<string, number>();

  return {
    log: out('stdout'),
    info: out('stdout'),
    debug: out('stdout'),
    dir: out('stdout'),
    dirxml: out('stdout'),
    table: out('stdout'),
    trace: out('stdout'),
    warn: out('stderr'),
    error: out('stderr'),
    group: out('stdout'),
    groupCollapsed: out('stdout'),
    groupEnd: () => {},
    assert: (condition: unknown, ...args: unknown[]) => {
      if (condition) return;
      emit('stderr', args.length ? `Assertion failed: ${formatArgs(args)}` : 'Assertion failed');
    },
    count: (label: unknown = 'default') => {
      const key = String(label);
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      emit('stdout', `${key}: ${n}`);
    },
    time: (label: unknown = 'default') => {
      timers.set(String(label), performance.now());
    },
    timeEnd: (label: unknown = 'default') => {
      const key = String(label);
      const start = timers.get(key);
      if (start === undefined) {
        emit('stdout', `Timer '${key}' does not exist`);
        return;
      }
      timers.delete(key);
      emit('stdout', `${key}: ${(performance.now() - start).toFixed(3)} ms`);
    },
    clear: () => {},
  };
}

/**
 * `require()` for the preview modules we bundle. Anything else fails with a
 * message that explains why (there is no network and no module loader).
 */
export function makeRequire(modules: Record<string, unknown>): (id: string) => unknown {
  const names = Object.keys(modules);
  return (id: string) => {
    if (Object.prototype.hasOwnProperty.call(modules, id)) return modules[id];
    const available = names.length ? ` Available: ${names.join(', ')}.` : '';
    throw new Error(
      `Cannot import '${id}' — the offline runner has no module loader.${available}`,
    );
  };
}
