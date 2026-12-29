/**
 * Contract for the terminal shell: a small POSIX-like shell implemented in
 * TypeScript over the workspace file system. No native process is spawned —
 * this works offline inside Expo Go and in the APK.
 *
 * Paths are POSIX-style and relative to the workspace root, starting with `/`
 * (for example `/hello/main.py`). The shell never sees file:// URIs.
 */
import type { RunResult } from '../runner/types';

export interface DirEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
}

/** The file system as the shell sees it. Implemented over expo-file-system. */
export interface ShellFs {
  list(dir: string): Promise<DirEntry[]>;
  read(path: string): Promise<string>;
  write(path: string, text: string): Promise<void>;
  mkdir(path: string): Promise<void>;
  remove(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  isDir(path: string): Promise<boolean>;
}

export type LineKind = 'out' | 'err' | 'info';

export interface ShellLine {
  kind: LineKind;
  text: string;
}

export interface ShellContext {
  fs: ShellFs;
  /** Current working directory, e.g. `/hello`. */
  cwd: string;
  /** Runs a source file through the runner engine. */
  runFile(path: string): Promise<RunResult>;
}

export interface ShellResult {
  lines: ShellLine[];
  /** New working directory, when the command changed it. */
  cwd?: string;
  /** Ask the screen to clear its scrollback. */
  clear?: boolean;
}

export type ShellCommand = (
  args: string[],
  ctx: ShellContext
) => Promise<ShellResult>;
