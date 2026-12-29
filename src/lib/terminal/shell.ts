/**
 * The shell entry point: `runCommand(input, ctx)`.
 *
 * Pure TypeScript over the `ShellFs` abstraction — no React, no native
 * modules. It never throws: a bad command, a bad path or a failing file system
 * all come back as `{ kind: 'err', text }` lines.
 *
 * Supports:
 *   - builtin commands from ./builtins
 *   - simple pipelines: `ls | wc -l`, `cat notes.txt | head -n 3`
 *   - output redirection: `echo hello > note.txt`, `echo more >> note.txt`
 *   - `cd` propagating the new working directory through `ShellResult.cwd`
 */
import { getCommand, type ShellContextExt } from './builtins';
import { parseCommandLine } from './parser';
import { resolve } from './path';
import type { ShellContext, ShellLine, ShellResult } from './types';

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message || e.name;
  if (typeof e === 'string') return e;
  return 'unexpected error';
}

function errLine(text: string): ShellLine {
  return { kind: 'err', text };
}

/** Joins `out` lines into file text (each line terminated by a newline). */
function toFileText(lines: ShellLine[]): string {
  const outLines = lines.filter((line) => line.kind === 'out');
  if (outLines.length === 0) return '';
  return `${outLines.map((line) => line.text).join('\n')}\n`;
}

/**
 * Runs one command line against the shell context and returns the lines the
 * screen should append, plus an optional new cwd and a clear request.
 */
export async function runCommand(input: string, ctx: ShellContext): Promise<ShellResult> {
  const source = (input ?? '').trim();
  if (source === '') return { lines: [] };

  const lines: ShellLine[] = [];
  let nextCwd: string | undefined;
  let clear = false;

  try {
    const parsed = parseCommandLine(source);
    if (parsed.error) return { lines: [errLine(parsed.error)] };

    const stages = parsed.stages;
    if (stages.length === 0) return { lines: [] };

    let stdin: string | undefined;

    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i];
      const isLast = i === stages.length - 1;

      if (stage.argv.length === 0) {
        lines.push(errLine('syntax error near unexpected token'));
        break;
      }

      const name = stage.argv[0];
      const args = stage.argv.slice(1);
      const command = getCommand(name);

      if (!command) {
        lines.push(errLine(`command not found: ${name}`));
        break;
      }

      const stageCtx: ShellContextExt = {
        ...ctx,
        cwd: nextCwd ?? ctx.cwd,
        stdin,
      };

      let result: ShellResult;
      try {
        result = await command(args, stageCtx);
      } catch (e) {
        lines.push(errLine(`${name}: ${messageOf(e)}`));
        break;
      }

      if (result.cwd) nextCwd = result.cwd;
      if (result.clear) clear = true;

      let stageLines = result.lines ?? [];

      // Redirection: the last redirect on the stage wins (POSIX behaviour).
      if (stage.redirects.length > 0) {
        const redirect = stage.redirects[stage.redirects.length - 1];
        const target = resolve(stageCtx.cwd ?? '/', redirect.target);
        const text = toFileText(stageLines);

        try {
          if (redirect.op === '>>') {
            const previous = (await ctx.fs.exists(target)) ? await ctx.fs.read(target) : '';
            await ctx.fs.write(target, previous + text);
          } else {
            await ctx.fs.write(target, text);
          }
        } catch (e) {
          lines.push(errLine(`${redirect.target}: ${messageOf(e)}`));
        }

        // Redirected output goes to the file, not to the screen.
        stageLines = stageLines.filter((line) => line.kind !== 'out');
      }

      if (isLast) {
        for (const line of stageLines) lines.push(line);
      } else {
        const piped = stageLines.filter((line) => line.kind === 'out');
        stdin = piped.length > 0 ? `${piped.map((line) => line.text).join('\n')}\n` : '';
        for (const line of stageLines) {
          if (line.kind !== 'out') lines.push(line);
        }
      }
    }
  } catch (e) {
    lines.push(errLine(`shell: ${messageOf(e)}`));
  }

  const result: ShellResult = { lines };
  if (nextCwd) result.cwd = nextCwd;
  if (clear) result.clear = true;
  return result;
}
