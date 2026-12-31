/**
 * File system layer.
 *
 * Everything the app touches lives under the app's documents directory, so it
 * survives restarts and needs no storage permissions. Uses the Expo SDK 58
 * `File` / `Directory` / `Paths` API.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { HIDDEN_NAMES } from './languages';

export const WORKSPACE_NAME = 'workspace';
export const MAX_TREE_NODES = 3000;

export interface NodeInfo {
  uri: string;
  name: string;
  isDir: boolean;
  size: number;
  depth: number;
  parentUri: string;
}

/** Root of every project the app manages. */
export function workspaceRoot(): Directory {
  return new Directory(Paths.document, WORKSPACE_NAME);
}

export function ensureWorkspace(): Directory {
  const root = workspaceRoot();
  if (!root.exists) {
    try {
      root.create({ intermediates: true, idempotent: true });
    } catch {
      // Already created by a racing call — harmless.
    }
  }
  return root;
}

export function isDirectory(item: Directory | File): item is Directory {
  return item instanceof Directory;
}

export function exists(uri: string, isDir: boolean): boolean {
  try {
    return isDir ? new Directory(uri).exists : new File(uri).exists;
  } catch {
    return false;
  }
}

export function readText(uri: string): string {
  const file = new File(uri);
  if (!file.exists) return '';
  return file.textSync();
}

export function writeText(uri: string, text: string): void {
  const file = new File(uri);
  if (!file.exists) file.create({ intermediates: true, overwrite: false });
  file.writeSync(text);
}

export function createFile(dirUri: string, name: string, initial = ''): NodeInfo {
  const dir = new Directory(dirUri);
  const file = new File(dir, name);
  if (!file.exists) file.create({ intermediates: true });
  if (initial) file.writeSync(initial);
  return {
    uri: file.uri,
    name: file.name,
    isDir: false,
    size: initial.length,
    depth: 0,
    parentUri: dirUri,
  };
}

export function createDirectory(dirUri: string, name: string): NodeInfo {
  const dir = new Directory(dirUri);
  const child = new Directory(dir, name);
  if (!child.exists) child.create({ intermediates: true, idempotent: true });
  return {
    uri: child.uri,
    name: child.name,
    isDir: true,
    size: 0,
    depth: 0,
    parentUri: dirUri,
  };
}

export function removeNode(uri: string, isDir: boolean): void {
  if (isDir) new Directory(uri).delete();
  else new File(uri).delete();
}

export function renameNode(uri: string, isDir: boolean, newName: string): string {
  const node = isDir ? new Directory(uri) : new File(uri);
  node.rename(newName);
  return node.uri;
}

/** Depth-first listing, directories first, hidden noise skipped. */
export function listTree(rootUri: string, maxNodes = MAX_TREE_NODES): NodeInfo[] {
  const out: NodeInfo[] = [];
  const walk = (dirUri: string, depth: number): void => {
    if (out.length >= maxNodes) return;
    let entries: (Directory | File)[];
    try {
      entries = new Directory(dirUri).list();
    } catch {
      return;
    }
    const sorted = [...entries].sort((a, b) => {
      const aDir = isDirectory(a);
      const bDir = isDirectory(b);
      if (aDir !== bDir) return aDir ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
    for (const entry of sorted) {
      if (out.length >= maxNodes) return;
      if (HIDDEN_NAMES.has(entry.name)) continue;
      const dir = isDirectory(entry);
      out.push({
        uri: entry.uri,
        name: entry.name,
        isDir: dir,
        size: dir ? 0 : (entry as File).size ?? 0,
        depth,
        parentUri: dirUri,
      });
      if (dir) walk(entry.uri, depth + 1);
    }
  };
  walk(rootUri, 0);
  return out;
}

/** `file:///.../workspace/hello/main.py` → `hello/main.py` */
export function relativePath(rootUri: string, uri: string): string {
  const root = rootUri.endsWith('/') ? rootUri : `${rootUri}/`;
  return uri.startsWith(root) ? uri.slice(root.length) : uri;
}

export function basename(uri: string): string {
  const clean = uri.replace(/\/+$/, '');
  const idx = clean.lastIndexOf('/');
  return idx === -1 ? clean : clean.slice(idx + 1);
}

export function dirnameUri(uri: string): string {
  const clean = uri.replace(/\/+$/, '');
  const idx = clean.lastIndexOf('/');
  return idx === -1 ? clean : clean.slice(0, idx);
}

/** Joins a relative path (`hello/main.py`) onto the workspace root. */
export function resolveInRoot(rootUri: string, relative: string): string {
  const base = rootUri.endsWith('/') ? rootUri.slice(0, -1) : rootUri;
  return `${base}/${relative.replace(/^\/+/, '')}`;
}

/** Seeds a small demo project the first time the app runs. */
export function seedWorkspaceIfEmpty(root: Directory): void {
  let empty = true;
  try {
    empty = root.list().length === 0;
  } catch {
    empty = true;
  }
  if (!empty) return;

  const project = new Directory(root, 'hello');
  try {
    project.create({ intermediates: true, idempotent: true });
  } catch {
    return;
  }

  const files: Record<string, string> = {
    'main.py': `# Welcome to Vice Editor
# Tap the ☰ icon to browse files, ⤓ to save.

def greet(name: str) -> str:
    return f"Hello, {name}!"


def main() -> None:
    people = ["world", "Vice", "developer"]
    for person in people:
        print(greet(person))


if __name__ == "__main__":
    main()
`,
    'index.js': `// A tiny JavaScript playground
const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));

const results = Array.from({ length: 10 }, (_, i) => fib(i));
console.log(results.join(", "));
`,
    'styles.css': `:root {
  --bg: #0d1117;
  --fg: #e6edf3;
  --accent: #58a6ff;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: system-ui, sans-serif;
}

h1 {
  color: var(--accent);
}
`,
    'data.json': `{
  "name": "hello",
  "version": "0.1.0",
  "languages": ["python", "javascript", "css", "json"],
  "ready": true
}
`,
    'README.md': `# hello

A starter project created by Vice Editor.

## Try this

- Open \`main.py\` and edit it.
- Use the key bar above the keyboard for brackets and symbols.
- Tap the status bar to open the command palette.
- ⤓ saves the current file.
`,
  };

  for (const [name, content] of Object.entries(files)) {
    try {
      const file = new File(project, name);
      if (file.exists) continue;
      file.create({ intermediates: true });
      file.writeSync(content);
    } catch {
      // Skip files that already exist.
    }
  }
}
