/**
 * Workspace state: the file tree, the open tabs and their unsaved buffers.
 *
 * The editor (a WebView) owns the live text while a file is focused; this store
 * keeps the last text it reported, which is what gets written on save. Tabs stay
 * alive when you switch away, so undo history and cursor position survive.
 */
import { create } from 'zustand';
import {
  basename,
  createDirectory,
  createFile,
  dirnameUri,
  ensureWorkspace,
  listTree,
  readText,
  relativePath,
  removeNode,
  renameNode,
  seedWorkspaceIfEmpty,
  writeText,
  type NodeInfo,
} from '../lib/fs';
import { languageForFile } from '../lib/languages';
import { loadJson, saveJson } from '../lib/storage';

export interface TreeNode extends NodeInfo {
  depth: number;
}

export interface Tab {
  uri: string;
  name: string;
  relPath: string;
  language: string;
  label: string;
  content: string;
  saved: string;
  dirty: boolean;
  line: number;
  col: number;
  lines: number;
}

/** Open tabs + their live buffers, written to disk so a kill never loses work. */
interface SessionData {
  activeUri: string | null;
  tabs: { uri: string; content: string }[];
}

const SESSION_KEY = 'session.json';
let sessionTimer: ReturnType<typeof setTimeout> | null = null;

function persistSession(tabs: Tab[], activeUri: string | null): void {
  if (sessionTimer) clearTimeout(sessionTimer);
  sessionTimer = setTimeout(() => {
    sessionTimer = null;
    saveJson(SESSION_KEY, {
      activeUri,
      tabs: tabs.map((t) => ({ uri: t.uri, content: t.content })),
    });
  }, 300);
}

interface WorkspaceState {
  rootUri: string;
  tree: TreeNode[];
  expanded: Record<string, boolean>;
  tabs: Tab[];
  activeUri: string | null;
  loading: boolean;
  error: string | null;

  init: () => Promise<void>;
  restoreSession: () => boolean;
  refresh: () => Promise<void>;
  toggleDir: (uri: string) => void;
  openFile: (uri: string, name?: string) => Promise<void>;
  closeTab: (uri: string) => void;
  closeAll: () => void;
  setActive: (uri: string) => void;
  updateContent: (uri: string, text: string) => void;
  setCursor: (uri: string, line: number, col: number, lines: number) => void;
  save: (uri?: string) => Promise<boolean>;
  saveAll: () => Promise<void>;
  createNode: (parentUri: string | null, name: string, isDir: boolean) => Promise<string | null>;
  remove: (uri: string, isDir: boolean) => Promise<void>;
  rename: (uri: string, isDir: boolean, newName: string) => Promise<void>;
}

export const useWorkspace = create<WorkspaceState>((set, get) => ({
  rootUri: '',
  tree: [],
  expanded: {},
  tabs: [],
  activeUri: null,
  loading: false,
  error: null,

  init: async () => {
    if (get().rootUri) return;
    set({ loading: true, error: null });
    try {
      const root = ensureWorkspace();
      seedWorkspaceIfEmpty(root);
      set({ rootUri: root.uri });
      await get().refresh();
      // Bring back the tabs (and any unsaved text) from the last run.
      const restored = get().restoreSession();
      if (!restored) {
        // Open the first file we find so the editor never starts blank.
        const firstFile = get().tree.find((n) => !n.isDir);
        if (firstFile) await get().openFile(firstFile.uri, firstFile.name);
      }
      set({ loading: false });
    } catch (error) {
      set({ loading: false, error: String(error) });
    }
  },

  restoreSession: () => {
    const rootUri = get().rootUri;
    const session = loadJson<SessionData>(SESSION_KEY, { activeUri: null, tabs: [] });
    if (!session.tabs || session.tabs.length === 0) return false;
    const tabs: Tab[] = [];
    for (const saved of session.tabs) {
      try {
        const disk = readText(saved.uri);
        const name = basename(saved.uri);
        const lang = languageForFile(name);
        tabs.push({
          uri: saved.uri,
          name,
          relPath: relativePath(rootUri, saved.uri),
          language: lang.id,
          label: lang.label,
          content: saved.content,
          saved: disk,
          dirty: saved.content !== disk,
          line: 1,
          col: 1,
          lines: saved.content.split('\n').length,
        });
      } catch {
        // A file that no longer exists: drop the tab.
      }
    }
    if (tabs.length === 0) return false;
    const activeUri =
      session.activeUri && tabs.some((t) => t.uri === session.activeUri)
        ? session.activeUri
        : tabs[0].uri;
    set({ tabs, activeUri });
    return true;
  },

  refresh: async () => {
    const { rootUri } = get();
    if (!rootUri) return;
    try {
      const tree = listTree(rootUri);
      // Keep folders that have children expanded by default on first load.
      const expanded = { ...get().expanded };
      for (const node of tree) {
        if (node.depth === 0 && node.isDir && expanded[node.uri] === undefined) {
          expanded[node.uri] = true;
        }
      }
      set({ tree, expanded, error: null });
    } catch (error) {
      set({ error: String(error) });
    }
  },

  toggleDir: (uri) => {
    const expanded = { ...get().expanded };
    expanded[uri] = !expanded[uri];
    set({ expanded });
  },

  openFile: async (uri, name) => {
    const existing = get().tabs.find((t) => t.uri === uri);
    if (existing) {
      set({ activeUri: uri });
      return;
    }
    try {
      const content = readText(uri);
      const fileName = name ?? basename(uri);
      const lang = languageForFile(fileName);
      const tab: Tab = {
        uri,
        name: fileName,
        relPath: relativePath(get().rootUri, uri),
        language: lang.id,
        label: lang.label,
        content,
        saved: content,
        dirty: false,
        line: 1,
        col: 1,
        lines: content.split('\n').length,
      };
      set({ tabs: [...get().tabs, tab], activeUri: uri });
      persistSession(get().tabs, get().activeUri);
    } catch (error) {
      set({ error: `Could not open ${name ?? basename(uri)}: ${String(error)}` });
    }
  },

  closeTab: (uri) => {
    const tabs = get().tabs.filter((t) => t.uri !== uri);
    let activeUri = get().activeUri;
    if (activeUri === uri) {
      const idx = get().tabs.findIndex((t) => t.uri === uri);
      const next = tabs[Math.min(idx, tabs.length - 1)];
      activeUri = next ? next.uri : null;
    }
    set({ tabs, activeUri });
    persistSession(tabs, activeUri);
  },

  closeAll: () => {
    set({ tabs: [], activeUri: null });
    persistSession([], null);
  },

  setActive: (uri) => {
    set({ activeUri: uri });
    persistSession(get().tabs, uri);
  },

  updateContent: (uri, text) => {
    set({
      tabs: get().tabs.map((t) =>
        t.uri === uri
          ? { ...t, content: text, dirty: text !== t.saved, lines: text.split('\n').length }
          : t
      ),
    });
    persistSession(get().tabs, get().activeUri);
  },

  setCursor: (uri, line, col, lines) => {
    set({
      tabs: get().tabs.map((t) => (t.uri === uri ? { ...t, line, col, lines } : t)),
    });
  },

  save: async (uri) => {
    const target = uri ?? get().activeUri;
    if (!target) return false;
    const tab = get().tabs.find((t) => t.uri === target);
    if (!tab) return false;
    try {
      writeText(tab.uri, tab.content);
      set({
        tabs: get().tabs.map((t) =>
          t.uri === target ? { ...t, saved: t.content, dirty: false } : t
        ),
      });
      persistSession(get().tabs, get().activeUri);
      return true;
    } catch (error) {
      set({ error: `Could not save: ${String(error)}` });
      return false;
    }
  },

  saveAll: async () => {
    for (const tab of get().tabs) {
      if (tab.dirty) await get().save(tab.uri);
    }
  },

  createNode: async (parentUri, name, isDir) => {
    const root = get().rootUri;
    if (!root) return null;
    const trimmed = name.trim();
    if (!trimmed) return null;
    const base = parentUri ?? root;
    try {
      const node = isDir ? createDirectory(base, trimmed) : createFile(base, trimmed, '');
      const expanded = { ...get().expanded, [base]: true };
      set({ expanded });
      await get().refresh();
      if (!isDir) await get().openFile(node.uri, node.name);
      return node.uri;
    } catch (error) {
      set({ error: `Could not create ${trimmed}: ${String(error)}` });
      return null;
    }
  },

  remove: async (uri, isDir) => {
    try {
      removeNode(uri, isDir);
      const tabs = get().tabs.filter((t) => !t.uri.startsWith(uri));
      const activeUri = tabs.some((t) => t.uri === get().activeUri)
        ? get().activeUri
        : tabs[tabs.length - 1]?.uri ?? null;
      set({ tabs, activeUri });
      await get().refresh();
    } catch (error) {
      set({ error: `Could not delete: ${String(error)}` });
    }
  },

  rename: async (uri, isDir, newName) => {
    try {
      const trimmed = newName.trim();
      if (!trimmed) return;
      renameNode(uri, isDir, trimmed);
      await get().refresh();
      // Re-point any open tab at the new path.
      const moved = get().tabs.find((t) => t.uri === uri);
      if (moved) {
        const newUri = `${dirnameUri(uri)}/${trimmed}`;
        const lang = languageForFile(trimmed);
        set({
          tabs: get().tabs.map((t) =>
            t.uri === uri ? { ...t, uri: newUri, name: trimmed, language: lang.id, label: lang.label } : t
          ),
          activeUri: get().activeUri === uri ? newUri : get().activeUri,
        });
      }
    } catch (error) {
      set({ error: `Could not rename: ${String(error)}` });
    }
  },
}));

/** Nodes visible for the current expand/collapse state. */
export function visibleNodes(
  tree: TreeNode[],
  expanded: Record<string, boolean>
): TreeNode[] {
  const out: TreeNode[] = [];
  const stack: { depth: number; uri: string }[] = [];
  for (const node of tree) {
    while (stack.length > 0 && stack[stack.length - 1].depth >= node.depth) stack.pop();
    const hidden = stack.some((entry) => !expanded[entry.uri]);
    if (!hidden) out.push(node);
    if (node.isDir) stack.push({ depth: node.depth, uri: node.uri });
  }
  return out;
}

export function useActiveTab(): Tab | null {
  return useWorkspace((state) => state.tabs.find((t) => t.uri === state.activeUri) ?? null);
}
