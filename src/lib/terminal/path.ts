/**
 * POSIX path helpers for the terminal shell.
 *
 * The shell works on POSIX-style paths relative to the workspace root, always
 * starting with `/` (for example `/hello/main.py`). No file:// URIs ever reach
 * this module. Every helper is pure and never touches the file system.
 */

/** True when `p` starts with `/`. */
export function isAbsolute(p: string): boolean {
  return p.startsWith('/');
}

/**
 * Collapses `//`, `.` and `..` segments, keeping a leading `/` for absolute
 * paths. Mirrors POSIX `path.normalize`: an empty or fully-collapsed relative
 * path becomes `.`, and `..` never climbs above the root of an absolute path.
 */
export function normalize(input: string): string {
  if (!input) return '.';
  const absolute = input.startsWith('/');
  const segments = input.split('/');
  const out: string[] = [];

  for (const segment of segments) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      const top = out.length > 0 ? out[out.length - 1] : undefined;
      if (top !== undefined && top !== '..') {
        out.pop();
      } else if (!absolute) {
        out.push('..');
      }
      continue;
    }
    out.push(segment);
  }

  if (absolute) return `/${out.join('/')}`;
  return out.length > 0 ? out.join('/') : '.';
}

/** Joins path fragments with `/` and normalizes the result. */
export function join(...parts: string[]): string {
  const usable = parts.filter((part) => part !== undefined && part !== null && part !== '');
  if (usable.length === 0) return '.';
  return normalize(usable.join('/'));
}

/**
 * Resolves `arg` against `cwd`: absolute arguments stand on their own,
 * relative ones are joined onto the working directory.
 */
export function resolve(cwd: string, arg: string): string {
  if (isAbsolute(arg)) return normalize(arg);
  const base = cwd && isAbsolute(cwd) ? cwd : `/${cwd ?? ''}`;
  if (!arg) return normalize(base);
  return normalize(`${base}/${arg}`);
}

/** POSIX `dirname`: `/a/b/c` → `/a/b`, `/a` → `/`, `a` → `.`, `/` → `/`. */
export function dirname(p: string): string {
  if (!p) return '.';
  let end = p.length;
  while (end > 1 && p[end - 1] === '/') end--;
  const trimmed = p.slice(0, end);
  if (trimmed === '/') return '/';

  const idx = trimmed.lastIndexOf('/');
  if (idx === -1) return '.';
  if (idx === 0) return '/';

  let head = trimmed.slice(0, idx);
  while (head.length > 1 && head.endsWith('/')) head = head.slice(0, head.length - 1);
  return head === '' ? '/' : head;
}

/** POSIX `basename`: `/a/b/c` → `c`, `/a/b/` → `b`, `/` → `/`. */
export function basename(p: string, suffix?: string): string {
  if (!p) return '';
  let end = p.length;
  while (end > 1 && p[end - 1] === '/') end--;
  const trimmed = p.slice(0, end);
  if (trimmed === '/') return '/';

  const idx = trimmed.lastIndexOf('/');
  let base = idx === -1 ? trimmed : trimmed.slice(idx + 1);

  if (suffix && suffix.length > 0 && base !== suffix && base.endsWith(suffix)) {
    base = base.slice(0, base.length - suffix.length);
  }
  return base;
}
