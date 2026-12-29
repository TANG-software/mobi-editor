/**
 * Python, via Skulpt — a Python interpreter written in JavaScript, so it runs
 * inside the WebView with no native code and no network.
 *
 * The whole standard library is bundled (`skulpt-stdlib.js` sets
 * `Sk.builtinFiles`), and `Sk.configure({read})` serves imports from that
 * object, so `import math` / `import random` work offline. Skulpt would
 * otherwise try to fetch stdlib files over HTTP.
 */
import Sk from 'skulpt';
import type { Emit } from './console';
import { formatError } from './inspect';

/** Skulpt checks this itself and aborts the interpreter loop (real protection). */
export const PYTHON_TIMEOUT_MS = 8000;

interface SkulptFiles {
  files?: Record<string, string>;
}

interface SkulptError {
  tp$name?: string;
  args?: unknown;
  traceback?: unknown[];
  toString?: () => string;
}

function skulptMessage(err: unknown): string {
  const e = err as SkulptError;
  const parts: string[] = [];

  const traceback = e && Array.isArray(e.traceback) ? e.traceback : [];
  for (const frame of traceback) {
    if (typeof frame === 'string') parts.push(frame);
  }

  let message: string;
  try {
    message = String(err);
  } catch {
    message = formatError(err);
  }
  // Skulpt sometimes prefixes with the exception type only.
  if (e && typeof e.tp$name === 'string' && message.indexOf(e.tp$name) < 0) {
    message = `${e.tp$name}: ${message}`;
  }
  parts.push(message);
  return parts.join('\n');
}

export async function runPython(source: string, emit: Emit): Promise<boolean> {
  const sk = Sk as Record<string, unknown> & {
    configure(options: Record<string, unknown>): void;
    importMainWithBody(
      name: string,
      dumpJS: boolean,
      body: string,
      canSuspend?: boolean,
    ): Promise<unknown>;
    builtinFiles?: SkulptFiles;
    python3?: Record<string, unknown>;
  };

  let buffer = '';
  const write = (text: string): void => {
    buffer += String(text);
    let index = buffer.indexOf('\n');
    while (index >= 0) {
      emit('stdout', buffer.slice(0, index).replace(/\r$/, ''));
      buffer = buffer.slice(index + 1);
      index = buffer.indexOf('\n');
    }
  };
  const flush = (): void => {
    if (buffer.length > 0) {
      emit('stdout', buffer);
      buffer = '';
    }
  };

  const read = (path: string): string => {
    const files = sk.builtinFiles && sk.builtinFiles.files;
    const text = files ? files[path] : undefined;
    if (typeof text !== 'string') {
      throw new Error(`Python module not found: '${path}' (the offline stdlib bundle does not include it)`);
    }
    return text;
  };

  sk.configure({
    output: write,
    read,
    execLimit: PYTHON_TIMEOUT_MS,
    __future__: sk.python3,
    inputfun: () => {
      throw new Error('input() is not available — there is no terminal attached to the runner');
    },
    inputfunTakesPrompt: true,
  });

  try {
    await sk.importMainWithBody('<stdin>', false, source, true);
    flush();
    return true;
  } catch (err) {
    flush();
    emit('stderr', skulptMessage(err));
    return false;
  }
}
