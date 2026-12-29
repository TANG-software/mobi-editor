/**
 * Terminal shell engine — public surface.
 *
 *   import { runCommand, createShellContext } from '../lib/terminal';
 *
 * `runCommand(input, ctx)` is the single entry point: it returns the lines the
 * screen should append, plus an optional new `cwd` and a `clear` request.
 */
export * from './types';
export * from './path';
export * from './parser';
export * from './builtins';
export * from './shell';
export * from './fs-adapter';
