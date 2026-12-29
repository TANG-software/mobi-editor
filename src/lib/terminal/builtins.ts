/**
 * Builtin commands for the Mobi Editor terminal shell.
 *
 * Every command is a `ShellCommand` (see ./types): it receives its argv tail and
 * the shell context, and always resolves to a `ShellResult`. Failures are plain
 * `{ kind: 'err', text }` lines — nothing here throws to the caller.
 */
import type {
  LineKind,
  ShellCommand,
  ShellContext,
  ShellLine,
  ShellResult,
} from './types';
import type { RunResult } from '../runner/types';
import { basename, dirname, join, resolve } from './path';

/** Extra, optional context fields the screen may pass along. */
export interface ShellContextExt extends ShellContext {
  /** Text piped in from the previous stage of a pipeline. */
  stdin?: string;
  /** Command history, when the screen keeps one. */
  history?: string[];
  /** Directory to return to on `cd -`, when the screen tracks it. */
  oldpwd?: string;
}

export const SHELL_VERSION = '1.0.0';
export const APP_VERSION = '0.2.0';
export const USER_NAME = 'mobi';
export const HOST_NAME = 'MobiOS';

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const out = (text: string): ShellLine => ({ kind: 'out', text });
const err = (text: string): ShellLine => ({ kind: 'err', text });
const info = (text: string): ShellLine => ({ kind: 'info', text });

const fail = (text: string): ShellResult => ({ lines: [err(text)] });
const done = (...lines: ShellLine[]): ShellResult => ({ lines });

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message || e.name;
  if (typeof e === 'string') return e;
  return 'unexpected error';
}

function ext(ctx: ShellContext): ShellContextExt {
  return ctx as ShellContextExt;
}

function cwdOf(ctx: ShellContext): string {
  const cwd = ctx.cwd && ctx.cwd.startsWith('/') ? ctx.cwd : '/';
  return cwd;
}

/** Resolves a user-typed argument against the working directory, expanding `~`. */
function pathOf(ctx: ShellContext, arg: string): string {
  if (arg === '~' || arg.startsWith('~/')) {
    return resolve('/', arg.slice(1) || '/');
  }
  return resolve(cwdOf(ctx), arg);
}

/** Splits file text into display lines, dropping the trailing newline. */
export function splitLines(text: string): string[] {
  if (text === '') return [];
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** UTF-8 byte length without relying on TextEncoder (absent on some Hermes builds). */
export function byteLength(text: string): number {
  let bytes = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp < 0x80) bytes += 1;
    else if (cp < 0x800) bytes += 2;
    else if (cp < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function padStart(value: string, width: number): string {
  return value.length >= width ? value : ' '.repeat(width - value.length) + value;
}

/** Counts newlines the way POSIX `wc -l` does. */
function countLines(text: string): number {
  let n = 0;
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') n++;
  return n;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed === '') return 0;
  return trimmed.split(/\s+/).length;
}

/** Maps a file extension to a friendly language name. */
export function languageOf(path: string): string {
  const name = basename(path).toLowerCase();
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 ? name.slice(dot + 1) : '';
  switch (extension) {
    case 'py':
      return 'Python';
    case 'js':
    case 'mjs':
    case 'cjs':
      return 'JavaScript';
    case 'ts':
      return 'TypeScript';
    case 'jsx':
      return 'React (JSX)';
    case 'tsx':
      return 'React (TSX)';
    case 'html':
    case 'htm':
      return 'HTML';
    case 'css':
      return 'CSS';
    case 'json':
      return 'JSON';
    case 'md':
    case 'markdown':
      return 'Markdown';
    case 'sql':
      return 'SQL';
    case 'sh':
    case 'bash':
      return 'Shell';
    case 'txt':
      return 'Text';
    default:
      return 'File';
  }
}

/** Recursively copies `src` onto `dest` using only ShellFs primitives. */
async function copyTree(ctx: ShellContext, src: string, dest: string): Promise<void> {
  if (await ctx.fs.isDir(src)) {
    await ctx.fs.mkdir(dest);
    const entries = await ctx.fs.list(src);
    for (const entry of entries) {
      await copyTree(ctx, entry.path, join(dest, entry.name));
    }
    return;
  }
  const text = await ctx.fs.read(src);
  await ctx.fs.write(dest, text);
}

/** True when `child` is `parent` itself or sits underneath it. */
function isInside(child: string, parent: string): boolean {
  if (child === parent) return true;
  const prefix = parent === '/' ? '/' : `${parent}/`;
  return child.startsWith(prefix);
}

/* ------------------------------------------------------------------ */
/* pwd / cd                                                            */
/* ------------------------------------------------------------------ */

/** Remembers the directory we came from so `cd -` works (module-local stub). */
let previousCwd: string | null = null;

/** Test hook: forget the remembered directory. */
export function resetShellState(): void {
  previousCwd = null;
}

const pwd: ShellCommand = async (_args, ctx) => done(out(cwdOf(ctx)));

const cd: ShellCommand = async (args, ctx) => {
  const c = ext(ctx);
  const arg = args[0];

  let target: string;
  let announce = false;

  if (!arg || arg === '~') {
    target = '/';
  } else if (arg === '-') {
    const previous = c.oldpwd ?? previousCwd;
    if (!previous) return fail('cd: OLDPWD not set');
    target = previous;
    announce = true;
  } else {
    target = pathOf(ctx, arg);
  }

  try {
    if (await ctx.fs.isDir(target)) {
      previousCwd = cwdOf(ctx);
      return { lines: announce ? [out(target)] : [], cwd: target };
    }
    const exists = await ctx.fs.exists(target);
    return fail(`cd: ${arg ?? '~'}: ${exists ? 'Not a directory' : 'No such file or directory'}`);
  } catch (e) {
    return fail(`cd: ${arg ?? '~'}: ${messageOf(e)}`);
  }
};

/* ------------------------------------------------------------------ */
/* ls                                                                  */
/* ------------------------------------------------------------------ */

function parseFlags(args: string[], known: string[]): { flags: Set<string>; rest: string[]; bad?: string } {
  const flags = new Set<string>();
  const rest: string[] = [];
  let endOfFlags = false;

  for (const arg of args) {
    if (endOfFlags || arg === '-' || !arg.startsWith('-')) {
      rest.push(arg);
      continue;
    }
    if (arg === '--') {
      endOfFlags = true;
      continue;
    }
    for (const ch of arg.slice(1)) {
      if (!known.includes(ch)) return { flags, rest, bad: ch };
      flags.add(ch);
    }
  }
  return { flags, rest };
}

const ls: ShellCommand = async (args, ctx) => {
  const parsed = parseFlags(args, ['a', 'l', '1', 'h']);
  if (parsed.bad) return fail(`ls: invalid option -- '${parsed.bad}'`);
  const showAll = parsed.flags.has('a');
  const long = parsed.flags.has('l');
  const targets = parsed.rest.length > 0 ? parsed.rest : ['.'];

  const lines: ShellLine[] = [];
  const multiple = targets.length > 1;

  for (let i = 0; i < targets.length; i++) {
    const arg = targets[i];
    const target = pathOf(ctx, arg);

    try {
      if (!(await ctx.fs.exists(target))) {
        lines.push(err(`ls: ${arg}: No such file or directory`));
        continue;
      }

      const isDir = await ctx.fs.isDir(target);
      if (multiple) {
        if (i > 0) lines.push(out(''));
        lines.push(out(`${arg}:`));
      }

      if (!isDir) {
        lines.push(out(long ? `${'-rw-r--r--'} ${padStart('0', 8)} ${arg}` : arg));
        continue;
      }

      const entries = (await ctx.fs.list(target))
        .filter((entry) => showAll || !entry.name.startsWith('.'))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

      if (long) {
        const total = entries.reduce((sum, entry) => sum + (entry.isDir ? 0 : entry.size), 0);
        lines.push(out(`total ${total}`));
        for (const entry of entries) {
          const mode = entry.isDir ? 'drwxr-xr-x' : '-rw-r--r--';
          lines.push(out(`${mode} ${padStart(String(entry.isDir ? 0 : entry.size), 8)} ${entry.name}`));
        }
      } else {
        for (const entry of entries) {
          lines.push(out(entry.isDir ? `${entry.name}/` : entry.name));
        }
      }
    } catch (e) {
      lines.push(err(`ls: ${arg}: ${messageOf(e)}`));
    }
  }

  return { lines };
};

/* ------------------------------------------------------------------ */
/* cat / echo                                                          */
/* ------------------------------------------------------------------ */

const cat: ShellCommand = async (args, ctx) => {
  const c = ext(ctx);
  if (args.length === 0) {
    if (c.stdin !== undefined) return { lines: splitLines(c.stdin).map(out) };
    return fail('cat: missing file operand');
  }

  const lines: ShellLine[] = [];
  for (const arg of args) {
    const target = pathOf(ctx, arg);
    try {
      if (!(await ctx.fs.exists(target))) {
        lines.push(err(`cat: ${arg}: No such file or directory`));
        continue;
      }
      if (await ctx.fs.isDir(target)) {
        lines.push(err(`cat: ${arg}: Is a directory`));
        continue;
      }
      const text = await ctx.fs.read(target);
      for (const line of splitLines(text)) lines.push(out(line));
    } catch (e) {
      lines.push(err(`cat: ${arg}: ${messageOf(e)}`));
    }
  }
  return { lines };
};

const echo: ShellCommand = async (args, _ctx) => {
  let newline = true;
  let start = 0;
  if (args[0] === '-n') {
    newline = false;
    start = 1;
  }
  const text = args.slice(start).join(' ');
  if (!newline && text === '') return { lines: [] };
  return { lines: [out(text)] };
};

/* ------------------------------------------------------------------ */
/* touch / mkdir / rm                                                  */
/* ------------------------------------------------------------------ */

const touch: ShellCommand = async (args, ctx) => {
  if (args.length === 0) return fail('touch: missing file operand');
  const lines: ShellLine[] = [];

  for (const arg of args) {
    const target = pathOf(ctx, arg);
    try {
      if (await ctx.fs.exists(target)) continue; // Already there: leave its content alone.
      const parent = dirname(target);
      if (parent !== target && !(await ctx.fs.isDir(parent))) {
        lines.push(err(`touch: ${arg}: No such file or directory`));
        continue;
      }
      await ctx.fs.write(target, '');
    } catch (e) {
      lines.push(err(`touch: ${arg}: ${messageOf(e)}`));
    }
  }
  return { lines };
};

const mkdir: ShellCommand = async (args, ctx) => {
  const parsed = parseFlags(args, ['p']);
  if (parsed.bad) return fail(`mkdir: invalid option -- '${parsed.bad}'`);
  const parents = parsed.flags.has('p');
  const targets = parsed.rest;
  if (targets.length === 0) return fail('mkdir: missing operand');

  const lines: ShellLine[] = [];
  for (const arg of targets) {
    const target = pathOf(ctx, arg);
    try {
      if (await ctx.fs.exists(target)) {
        if (parents && (await ctx.fs.isDir(target))) continue;
        lines.push(err(`mkdir: ${arg}: File exists`));
        continue;
      }
      const parent = dirname(target);
      if (!parents && parent !== target && !(await ctx.fs.isDir(parent))) {
        lines.push(err(`mkdir: ${arg}: No such file or directory`));
        continue;
      }
      await ctx.fs.mkdir(target);
    } catch (e) {
      lines.push(err(`mkdir: ${arg}: ${messageOf(e)}`));
    }
  }
  return { lines };
};

const rm: ShellCommand = async (args, ctx) => {
  const parsed = parseFlags(args, ['r', 'R', 'f', 'd']);
  if (parsed.bad) return fail(`rm: invalid option -- '${parsed.bad}'`);
  const recursive = parsed.flags.has('r') || parsed.flags.has('R');
  const force = parsed.flags.has('f');
  const targets = parsed.rest;
  if (targets.length === 0) return fail('rm: missing operand');

  const lines: ShellLine[] = [];
  for (const arg of targets) {
    const target = pathOf(ctx, arg);
    try {
      if (target === '/') {
        lines.push(err('rm: refusing to remove the workspace root'));
        continue;
      }
      if (!(await ctx.fs.exists(target))) {
        if (!force) lines.push(err(`rm: ${arg}: No such file or directory`));
        continue;
      }
      if ((await ctx.fs.isDir(target)) && !recursive) {
        lines.push(err(`rm: ${arg}: Is a directory (use -r)`));
        continue;
      }
      await ctx.fs.remove(target);
    } catch (e) {
      lines.push(err(`rm: ${arg}: ${messageOf(e)}`));
    }
  }
  return { lines };
};

/* ------------------------------------------------------------------ */
/* mv / cp                                                             */
/* ------------------------------------------------------------------ */

async function transfer(
  args: string[],
  ctx: ShellContext,
  name: 'mv' | 'cp',
  recursive: boolean
): Promise<ShellResult> {
  const operands = args.filter((arg) => arg !== '-r' && arg !== '-R' && arg !== '-f');
  if (operands.length < 2) {
    return fail(name === 'mv' ? 'mv: missing destination file operand' : 'cp: missing destination file operand');
  }

  const sources = operands.slice(0, -1);
  const destArg = operands[operands.length - 1];
  const destBase = pathOf(ctx, destArg);
  const lines: ShellLine[] = [];

  try {
    const destIsDir = await ctx.fs.isDir(destBase);
    if (sources.length > 1 && !destIsDir) {
      return fail(`${name}: target '${destArg}' is not a directory`);
    }

    for (const srcArg of sources) {
      const src = pathOf(ctx, srcArg);
      try {
        if (!(await ctx.fs.exists(src))) {
          lines.push(err(`${name}: ${srcArg}: No such file or directory`));
          continue;
        }
        const srcIsDir = await ctx.fs.isDir(src);

        if (srcIsDir && name === 'cp' && !recursive) {
          lines.push(err(`cp: ${srcArg}: Is a directory (use -r)`));
          continue;
        }

        const dest = destIsDir ? join(destBase, basename(src)) : destBase;

        if (dest === src) {
          lines.push(err(`${name}: '${srcArg}' and '${destArg}' are the same file`));
          continue;
        }
        if (srcIsDir && isInside(dest, src)) {
          lines.push(err(`${name}: cannot ${name === 'mv' ? 'move' : 'copy'} '${srcArg}' into itself`));
          continue;
        }

        // Overwriting a different kind of node: clear the way first.
        if (await ctx.fs.exists(dest)) {
          if (await ctx.fs.isDir(dest)) {
            if (!(srcIsDir && name === 'cp')) {
              lines.push(err(`${name}: ${destArg}: Is a directory`));
              continue;
            }
          } else {
            await ctx.fs.remove(dest);
          }
        }

        await copyTree(ctx, src, dest);
        if (name === 'mv') await ctx.fs.remove(src);
      } catch (e) {
        lines.push(err(`${name}: ${srcArg}: ${messageOf(e)}`));
      }
    }
  } catch (e) {
    return fail(`${name}: ${messageOf(e)}`);
  }

  return { lines };
}

const mv: ShellCommand = async (args, ctx) => transfer(args, ctx, 'mv', true);
const cp: ShellCommand = async (args, ctx) => {
  const recursive = args.some((arg) => arg === '-r' || arg === '-R');
  return transfer(args, ctx, 'cp', recursive);
};

/* ------------------------------------------------------------------ */
/* clear / help / tree                                                 */
/* ------------------------------------------------------------------ */

const clear: ShellCommand = async () => ({ lines: [], clear: true });

const HELP_ENTRIES: [string, string][] = [
  ['pwd', 'print the working directory'],
  ['cd <dir>', 'change directory (cd .., cd /, cd -)'],
  ['ls [-a] [-l] [path]', 'list directory contents'],
  ['cat <file>...', 'print file contents'],
  ['echo [text]', 'print text (use > or >> to write a file)'],
  ['touch <file>...', 'create an empty file'],
  ['mkdir [-p] <dir>...', 'create directories'],
  ['rm [-r] [-f] <path>...', 'remove files or directories'],
  ['mv <src> <dest>', 'move or rename'],
  ['cp [-r] <src> <dest>', 'copy files or directories'],
  ['tree [path]', 'show the workspace as a tree'],
  ['wc [-l] [-w] [-c] [file]...', 'count lines, words and bytes'],
  ['head [-n N] <file>', 'first lines of a file'],
  ['tail [-n N] <file>', 'last lines of a file'],
  ['open <file>', 'show info about a file'],
  ['run <file>', 'run a file in the runner'],
  ['python <file>', 'run a Python file'],
  ['node <file>', 'run a JavaScript file'],
  ['date', 'show the current date and time'],
  ['whoami', 'print the current user'],
  ['uname [-a]', 'print system information'],
  ['version', 'print the app and shell version'],
  ['history', 'show command history'],
  ['clear', 'clear the screen'],
  ['help', 'show this help'],
];

const help: ShellCommand = async () => {
  const lines: ShellLine[] = [info('Mobi Editor shell — available commands:')];
  for (const [usage, description] of HELP_ENTRIES) {
    lines.push(out(`  ${usage.padEnd(26)} ${description}`));
  }
  lines.push(info('Pipes work too: ls | wc -l, cat notes.txt | head -n 3'));
  lines.push(info('Redirect with > (overwrite) and >> (append): echo hello > note.txt'));
  return { lines };
};

const TREE_MAX_ENTRIES = 500;
const TREE_MAX_DEPTH = 8;

const tree: ShellCommand = async (args, ctx) => {
  const parsed = parseFlags(args, ['a', 'd']);
  if (parsed.bad) return fail(`tree: invalid option -- '${parsed.bad}'`);
  const showAll = parsed.flags.has('a');
  const dirsOnly = parsed.flags.has('d');
  const rootArg = parsed.rest[0] ?? '.';
  const root = pathOf(ctx, rootArg);

  const lines: ShellLine[] = [];
  let dirCount = 0;
  let fileCount = 0;
  let truncated = false;

  try {
    if (!(await ctx.fs.exists(root))) return fail(`tree: ${rootArg}: No such file or directory`);
    if (!(await ctx.fs.isDir(root))) return done(out(rootArg));

    lines.push(out(root === '/' ? '/' : basename(root)));

    const walk = async (dir: string, prefix: string, depth: number): Promise<void> => {
      if (depth >= TREE_MAX_DEPTH) {
        truncated = true;
        return;
      }
      let entries = await ctx.fs.list(dir);
      entries = entries
        .filter((entry) => entry.path !== dir)
        .filter((entry) => showAll || !entry.name.startsWith('.'))
        .sort((a, b) => {
          if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
          return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        });

      for (let i = 0; i < entries.length; i++) {
        if (lines.length >= TREE_MAX_ENTRIES) {
          truncated = true;
          return;
        }
        const entry = entries[i];
        const last = i === entries.length - 1;
        const connector = last ? '└── ' : '├── ';

        if (entry.isDir) {
          dirCount++;
          lines.push(out(`${prefix}${connector}${entry.name}/`));
          await walk(entry.path, `${prefix}${last ? '    ' : '│   '}`, depth + 1);
        } else {
          fileCount++;
          if (!dirsOnly) lines.push(out(`${prefix}${connector}${entry.name}`));
        }
      }
    };

    await walk(root, '', 0);

    lines.push(out(''));
    lines.push(out(`${dirCount} ${dirCount === 1 ? 'directory' : 'directories'}, ${fileCount} ${fileCount === 1 ? 'file' : 'files'}`));
    if (truncated) lines.push(info('tree: output truncated'));
  } catch (e) {
    lines.push(err(`tree: ${rootArg}: ${messageOf(e)}`));
  }

  return { lines };
};

/* ------------------------------------------------------------------ */
/* wc / head / tail                                                    */
/* ------------------------------------------------------------------ */

interface TextSource {
  label: string;
  text: string;
}

async function readSources(
  ctx: ShellContext,
  args: string[],
  command: string
): Promise<{ sources: TextSource[]; lines: ShellLine[] }> {
  const c = ext(ctx);
  const lines: ShellLine[] = [];
  const sources: TextSource[] = [];

  if (args.length === 0) {
    if (c.stdin !== undefined) {
      sources.push({ label: '', text: c.stdin });
      return { sources, lines };
    }
    lines.push(err(`${command}: missing file operand`));
    return { sources, lines };
  }

  for (const arg of args) {
    const target = pathOf(ctx, arg);
    try {
      if (!(await ctx.fs.exists(target))) {
        lines.push(err(`${command}: ${arg}: No such file or directory`));
        continue;
      }
      if (await ctx.fs.isDir(target)) {
        lines.push(err(`${command}: ${arg}: Is a directory`));
        continue;
      }
      sources.push({ label: arg, text: await ctx.fs.read(target) });
    } catch (e) {
      lines.push(err(`${command}: ${arg}: ${messageOf(e)}`));
    }
  }
  return { sources, lines };
}

const wc: ShellCommand = async (args, ctx) => {
  const parsed = parseFlags(args, ['l', 'w', 'c']);
  if (parsed.bad) return fail(`wc: invalid option -- '${parsed.bad}'`);
  const wantLines = parsed.flags.has('l');
  const wantWords = parsed.flags.has('w');
  const wantBytes = parsed.flags.has('c');
  const all = !wantLines && !wantWords && !wantBytes;

  const { sources, lines } = await readSources(ctx, parsed.rest, 'wc');
  if (sources.length === 0) return { lines };

  let totalLines = 0;
  let totalWords = 0;
  let totalBytes = 0;

  for (const source of sources) {
    const lineCount = countLines(source.text);
    const wordCount = countWords(source.text);
    const byteCount = byteLength(source.text);
    totalLines += lineCount;
    totalWords += wordCount;
    totalBytes += byteCount;

    const cells: string[] = [];
    if (all || wantLines) cells.push(padStart(String(lineCount), 7));
    if (all || wantWords) cells.push(padStart(String(wordCount), 7));
    if (all || wantBytes) cells.push(padStart(String(byteCount), 7));
    lines.push(out(source.label ? `${cells.join(' ')} ${source.label}` : cells.join(' ')));
  }

  if (sources.length > 1) {
    const cells: string[] = [];
    if (all || wantLines) cells.push(padStart(String(totalLines), 7));
    if (all || wantWords) cells.push(padStart(String(totalWords), 7));
    if (all || wantBytes) cells.push(padStart(String(totalBytes), 7));
    lines.push(out(`${cells.join(' ')} total`));
  }

  return { lines };
};

function parseCountFlag(args: string[]): { count: number; rest: string[]; bad?: string } {
  let count = 10;
  const rest: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-n') {
      const next = args[i + 1];
      if (next === undefined) return { count, rest, bad: '-n' };
      const parsed = Number.parseInt(next, 10);
      if (Number.isNaN(parsed) || parsed < 0) return { count, rest, bad: next };
      count = parsed;
      i++;
      continue;
    }
    if (arg.startsWith('-n') && arg.length > 2) {
      const parsed = Number.parseInt(arg.slice(2), 10);
      if (Number.isNaN(parsed) || parsed < 0) return { count, rest, bad: arg };
      count = parsed;
      continue;
    }
    if (/^-\d+$/.test(arg)) {
      count = Number.parseInt(arg.slice(1), 10);
      continue;
    }
    rest.push(arg);
  }
  return { count, rest };
}

const head: ShellCommand = async (args, ctx) => {
  const parsed = parseCountFlag(args);
  if (parsed.bad) return fail(`head: invalid number of lines: '${parsed.bad}'`);
  const { sources, lines } = await readSources(ctx, parsed.rest, 'head');

  for (const source of sources) {
    for (const line of splitLines(source.text).slice(0, parsed.count)) lines.push(out(line));
  }
  return { lines };
};

const tail: ShellCommand = async (args, ctx) => {
  const parsed = parseCountFlag(args);
  if (parsed.bad) return fail(`tail: invalid number of lines: '${parsed.bad}'`);
  const { sources, lines } = await readSources(ctx, parsed.rest, 'tail');

  for (const source of sources) {
    const all = splitLines(source.text);
    const slice = parsed.count === 0 ? [] : all.slice(-parsed.count);
    for (const line of slice) lines.push(out(line));
  }
  return { lines };
};

/* ------------------------------------------------------------------ */
/* open                                                                */
/* ------------------------------------------------------------------ */

const open: ShellCommand = async (args, ctx) => {
  if (args.length === 0) return fail('open: missing file operand');
  const arg = args[0];
  const target = pathOf(ctx, arg);

  try {
    if (!(await ctx.fs.exists(target))) return fail(`open: ${arg}: No such file or directory`);
    if (await ctx.fs.isDir(target)) return fail(`open: ${arg}: Is a directory`);

    const text = await ctx.fs.read(target);
    const lineCount = splitLines(text).length;
    const size = byteLength(text);
    const language = languageOf(target);
    return done(
      info(
        `open: ${target} · ${language} · ${lineCount} ${lineCount === 1 ? 'line' : 'lines'} · ${size} ${size === 1 ? 'byte' : 'bytes'}`
      )
    );
  } catch (e) {
    return fail(`open: ${arg}: ${messageOf(e)}`);
  }
};

/* ------------------------------------------------------------------ */
/* run / python / node                                                 */
/* ------------------------------------------------------------------ */

function mapRunKind(kind: RunResult['lines'][number]['kind']): LineKind {
  switch (kind) {
    case 'stderr':
      return 'err';
    case 'system':
      return 'info';
    case 'result':
    case 'stdout':
    default:
      return 'out';
  }
}

async function runSourceFile(command: string, args: string[], ctx: ShellContext): Promise<ShellResult> {
  const positional = args.filter((arg) => !arg.startsWith('-'));
  const arg = positional[0];
  if (!arg) return fail(`${command}: missing file operand`);

  const target = pathOf(ctx, arg);

  try {
    if (!(await ctx.fs.exists(target))) return fail(`${command}: ${arg}: No such file or directory`);
    if (await ctx.fs.isDir(target)) return fail(`${command}: ${arg}: Is a directory`);
  } catch (e) {
    return fail(`${command}: ${arg}: ${messageOf(e)}`);
  }

  let result: RunResult;
  try {
    result = await ctx.runFile(target);
  } catch (e) {
    return fail(`${command}: ${arg}: ${messageOf(e)}`);
  }

  const lines: ShellLine[] = (result.lines ?? []).map((line) => ({
    kind: mapRunKind(line.kind),
    text: line.text,
  }));

  if (!result.ok && !lines.some((line) => line.kind === 'err')) {
    lines.push(err(`${command}: ${arg} failed`));
  }
  return { lines };
}

const run: ShellCommand = async (args, ctx) => runSourceFile('run', args, ctx);
const python: ShellCommand = async (args, ctx) => runSourceFile('python', args, ctx);
const node: ShellCommand = async (args, ctx) => runSourceFile('node', args, ctx);

/* ------------------------------------------------------------------ */
/* date / whoami / uname / version / history                           */
/* ------------------------------------------------------------------ */

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function timeZoneName(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(date);
    const found = parts.find((part) => part.type === 'timeZoneName');
    return found ? found.value : '';
  } catch {
    return '';
  }
}

const date: ShellCommand = async () => {
  const now = new Date();
  const zone = timeZoneName(now);
  const stamp =
    `${DAY_NAMES[now.getDay()]} ${MONTH_NAMES[now.getMonth()]} ${pad2(now.getDate())} ` +
    `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}` +
    `${zone ? ` ${zone}` : ''} ${now.getFullYear()}`;
  return done(out(stamp));
};

const whoami: ShellCommand = async () => done(out(USER_NAME));

const uname: ShellCommand = async (args) => {
  const flags = args.join('');
  if (args.length === 0) return done(out(HOST_NAME));
  const parts: string[] = [];
  const all = flags.includes('a');
  if (all || flags.includes('s')) parts.push(HOST_NAME);
  if (all || flags.includes('n')) parts.push('mobi-editor');
  if (all || flags.includes('r')) parts.push(APP_VERSION);
  if (all || flags.includes('m')) parts.push('aarch64');
  if (parts.length === 0) return done(out(HOST_NAME));
  return done(out(parts.join(' ')));
};

const version: ShellCommand = async () =>
  done(out(`Mobi Editor v${APP_VERSION} (shell ${SHELL_VERSION})`));

const history: ShellCommand = async (_args, ctx) => {
  const entries = ext(ctx).history;
  if (!entries || entries.length === 0) return { lines: [info('history: no history yet')] };
  return {
    lines: entries.map((entry, index) => out(`${padStart(String(index + 1), 4)}  ${entry}`)),
  };
};

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

export const COMMANDS: Record<string, ShellCommand> = {
  pwd,
  cd,
  ls,
  cat,
  echo,
  touch,
  mkdir,
  rm,
  mv,
  cp,
  clear,
  help,
  tree,
  wc,
  head,
  tail,
  open,
  run,
  python,
  node,
  date,
  whoami,
  uname,
  version,
  history,
};

/** Command names in a stable order. */
export function commandNames(): string[] {
  return Object.keys(COMMANDS);
}

/** Looks up a builtin, guarding against prototype keys like `constructor`. */
export function getCommand(name: string): ShellCommand | undefined {
  if (!Object.prototype.hasOwnProperty.call(COMMANDS, name)) return undefined;
  return COMMANDS[name];
}
