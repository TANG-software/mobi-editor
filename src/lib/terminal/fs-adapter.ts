/**
 * `ShellFs` over the app's expo-file-system layer (src/lib/fs.ts).
 *
 * The shell speaks POSIX paths relative to the workspace root (`/hello/main.py`);
 * expo-file-system speaks `file://` URIs. This adapter is the only place where
 * the two meet. Everything is synchronous underneath, wrapped in promises so
 * the shell stays async-friendly.
 */
import { Directory, File } from 'expo-file-system';
import {
  ensureWorkspace,
  exists as nodeExists,
  isDirectory,
  readText,
  relativePath,
  removeNode,
  resolveInRoot,
  workspaceRoot,
  writeText,
} from '../fs';
import type { DirEntry, ShellContext, ShellFs } from './types';
import type { RunResult } from '../runner/types';

/** Root of the workspace, as a `file://` URI. */
function rootUri(): string {
  return workspaceRoot().uri;
}

/** `/hello/main.py` → `file:///.../workspace/hello/main.py` (`/` → the root). */
function uriFor(path: string): string {
  const relative = (path ?? '').replace(/^\/+/, '').replace(/\/+$/, '');
  if (relative === '') return rootUri();
  return resolveInRoot(rootUri(), relative);
}

/** `file:///.../workspace/hello/main.py` → `/hello/main.py`. */
function shellPathFor(root: string, uri: string): string {
  const relative = relativePath(root, uri).replace(/\/+$/, '').replace(/^\/+/, '');
  return relative === '' ? '/' : `/${relative}`;
}

/** True when `path` points at the workspace root itself. */
function isRoot(path: string): boolean {
  return path.replace(/\/+$/, '') === '';
}

/** Builds a `ShellFs` backed by the app workspace. */
export function createShellFs(): ShellFs {
  const fs: ShellFs = {
    async list(dir: string): Promise<DirEntry[]> {
      const root = rootUri();
      let children: (Directory | File)[];

      try {
        children = new Directory(uriFor(dir)).list();
      } catch {
        return [];
      }

      const entries: DirEntry[] = children.map((child) => {
        const isDir = isDirectory(child);
        return {
          name: child.name,
          path: shellPathFor(root, child.uri),
          isDir,
          size: isDir ? 0 : ((child as File).size ?? 0),
        };
      });

      entries.sort((a, b) => {
        if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      });
      return entries;
    },

    async read(path: string): Promise<string> {
      return readText(uriFor(path));
    },

    async write(path: string, text: string): Promise<void> {
      writeText(uriFor(path), text);
    },

    async mkdir(path: string): Promise<void> {
      const dir = new Directory(uriFor(path));
      if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    },

    async remove(path: string): Promise<void> {
      if (isRoot(path)) throw new Error('cannot remove the workspace root');
      const uri = uriFor(path);
      const dir = nodeExists(uri, true);
      if (!dir && !nodeExists(uri, false)) return;
      removeNode(uri, dir);
    },

    async exists(path: string): Promise<boolean> {
      const uri = uriFor(path);
      return nodeExists(uri, false) || nodeExists(uri, true);
    },

    async isDir(path: string): Promise<boolean> {
      return nodeExists(uriFor(path), true);
    },
  };

  return fs;
}

/** Shared singleton the terminal screen can use directly. */
export const shellFs: ShellFs = createShellFs();

/**
 * Convenience factory for the terminal screen: a shell context over the app
 * workspace with the given runner hook.
 */
export function createShellContext(
  runFile: (path: string) => Promise<RunResult>,
  cwd = '/'
): ShellContext {
  try {
    ensureWorkspace();
  } catch {
    // The workspace store creates it too; a race here is harmless.
  }
  return { fs: shellFs, cwd, runFile };
}
