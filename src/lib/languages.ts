/**
 * Language registry.
 *
 * `languageForFile` maps a file name → the language id understood by the editor
 * engine (see editor/src/main.ts), plus the label and colour shown in the
 * explorer, tab strip and status bar.
 *
 * `SUPPORTED_LANGUAGES` is the shorter, curated list of the ten languages the
 * app treats as first class: they get snippets (src/lib/snippets.ts), starter
 * templates (src/lib/templates.ts) and their own entry in the language picker.
 * Ids are the same CodeMirror ids the engine registers grammars for, so a
 * supported language can be handed straight to the editor.
 */
export interface LangDef {
  /** Language id understood by the editor engine (see editor/src/main.ts). */
  id: string;
  /** Human label for the status bar. */
  label: string;
  /** Accent colour for the file glyph. */
  color: string;
}

/** One of the ten first-class languages. */
export interface SupportedLanguage extends LangDef {
  /** File extensions (no leading dot) that belong to this language. */
  extensions: string[];
  /** Starter file name used by the "new file" flow. */
  templateName: string;
}

const def = (id: string, label: string, color: string): LangDef => ({ id, label, color });

const BY_EXTENSION: Record<string, LangDef> = {
  js: def('javascript', 'JavaScript', '#f1e05a'),
  mjs: def('javascript', 'JavaScript', '#f1e05a'),
  cjs: def('javascript', 'JavaScript', '#f1e05a'),
  jsx: def('jsx', 'JavaScript JSX', '#f1e05a'),
  ts: def('typescript', 'TypeScript', '#3178c6'),
  tsx: def('tsx', 'TypeScript JSX', '#3178c6'),
  py: def('python', 'Python', '#3572A5'),
  pyw: def('python', 'Python', '#3572A5'),
  html: def('html', 'HTML', '#e34c26'),
  htm: def('html', 'HTML', '#e34c26'),
  css: def('css', 'CSS', '#563d7c'),
  scss: def('scss', 'SCSS', '#c6538c'),
  json: def('json', 'JSON', '#cbcb41'),
  md: def('markdown', 'Markdown', '#519aba'),
  markdown: def('markdown', 'Markdown', '#519aba'),
  java: def('java', 'Java', '#b07219'),
  kt: def('java', 'Kotlin', '#A97BFF'),
  kts: def('java', 'Kotlin', '#A97BFF'),
  c: def('c', 'C', '#555555'),
  h: def('c', 'C header', '#555555'),
  cpp: def('cpp', 'C++', '#f34b7d'),
  cc: def('cpp', 'C++', '#f34b7d'),
  hpp: def('cpp', 'C++ header', '#f34b7d'),
  cs: def('csharp', 'C#', '#178600'),
  rs: def('rust', 'Rust', '#dea584'),
  go: def('go', 'Go', '#00ADD8'),
  sql: def('sql', 'SQL', '#e38c00'),
  xml: def('xml', 'XML', '#ff6600'),
  svg: def('xml', 'SVG', '#ff9900'),
  yml: def('yaml', 'YAML', '#cb171e'),
  yaml: def('yaml', 'YAML', '#cb171e'),
  toml: def('toml', 'TOML', '#9c4221'),
  ini: def('ini', 'INI', '#8b949e'),
  env: def('ini', 'Env', '#8b949e'),
  php: def('php', 'PHP', '#4F5D95'),
  sh: def('shell', 'Shell', '#89e051'),
  bash: def('shell', 'Shell', '#89e051'),
  zsh: def('shell', 'Shell', '#89e051'),
  txt: def('plaintext', 'Plain Text', '#8b949e'),
};

const BY_NAME: Record<string, LangDef> = {
  dockerfile: def('ini', 'Dockerfile', '#384d54'),
  makefile: def('shell', 'Makefile', '#427819'),
  gemfile: def('shell', 'Gemfile', '#701516'),
  '.gitignore': def('ini', 'Git Ignore', '#8b949e'),
  '.env': def('ini', 'Env', '#8b949e'),
  'package.json': def('json', 'JSON', '#cbcb41'),
};

const PLAIN = def('plaintext', 'Plain Text', '#8b949e');

export function languageForFile(fileName: string): LangDef {
  const lower = fileName.toLowerCase();
  const byName = BY_NAME[lower];
  if (byName) return byName;
  const dot = lower.lastIndexOf('.');
  if (dot <= 0) return PLAIN;
  return BY_EXTENSION[lower.slice(dot + 1)] ?? PLAIN;
}

/** Files the explorer shows; everything else is hidden to keep the tree clean. */
export const HIDDEN_NAMES = new Set(['node_modules', '.git', '.expo', '__pycache__', '.DS_Store']);

/** Suggested names for the "new file" sheet, by language. */
export const NEW_FILE_SUGGESTIONS = [
  'main.py',
  'index.js',
  'App.tsx',
  'style.css',
  'README.md',
  'data.json',
];

/**
 * The ten first-class languages, in the order they appear in the language
 * picker.
 *
 * Note on React: the editor engine registers two grammars for it — `jsx` and
 * `tsx` (see editor/src/main.ts) — and a `.tsx` file resolves to `tsx` via
 * `languageForFile`. There is one React entry here, with the `jsx` id so it can
 * be passed straight to the editor; `languageById('tsx')` and
 * `languageById('react')` both resolve to it, and snippets/templates are keyed
 * by the same id (see the alias table in snippets.ts).
 */
export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  {
    id: 'python',
    label: 'Python',
    color: '#3572A5',
    extensions: ['py', 'pyw'],
    templateName: 'main.py',
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    color: '#f1e05a',
    extensions: ['js', 'mjs', 'cjs'],
    templateName: 'index.js',
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    color: '#3178c6',
    extensions: ['ts'],
    templateName: 'index.ts',
  },
  {
    id: 'jsx',
    label: 'React',
    color: '#61dafb',
    extensions: ['jsx', 'tsx'],
    templateName: 'App.tsx',
  },
  {
    id: 'html',
    label: 'HTML',
    color: '#e34c26',
    extensions: ['html', 'htm'],
    templateName: 'index.html',
  },
  {
    id: 'css',
    label: 'CSS',
    color: '#563d7c',
    extensions: ['css'],
    templateName: 'style.css',
  },
  {
    id: 'sql',
    label: 'SQL',
    color: '#e38c00',
    extensions: ['sql'],
    templateName: 'schema.sql',
  },
  {
    id: 'json',
    label: 'JSON',
    color: '#cbcb41',
    extensions: ['json'],
    templateName: 'data.json',
  },
  {
    id: 'markdown',
    label: 'Markdown',
    color: '#519aba',
    extensions: ['md', 'markdown'],
    templateName: 'README.md',
  },
  {
    id: 'shell',
    label: 'Shell',
    color: '#89e051',
    extensions: ['sh', 'bash', 'zsh'],
    templateName: 'script.sh',
  },
];

/**
 * Alternative ids that should resolve to one of `SUPPORTED_LANGUAGES`: editor
 * grammar ids for the same language, common short names, and file extensions.
 */
const LANGUAGE_ALIASES: Record<string, string> = {
  tsx: 'jsx',
  react: 'jsx',
  reactnative: 'jsx',
  js: 'javascript',
  node: 'javascript',
  ts: 'typescript',
  py: 'python',
  python3: 'python',
  htm: 'html',
  scss: 'css',
  postgres: 'sql',
  postgresql: 'sql',
  mysql: 'sql',
  sqlite: 'sql',
  md: 'markdown',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  shellscript: 'shell',
};

/**
 * Look up one of the ten first-class languages by id.
 *
 * Accepts the canonical id (`python`, `jsx`, …), an alias (`tsx`, `react`,
 * `js`, `bash`, `md`, …) or a file extension (`py`, `tsx`, …), case-insensitively.
 * Returns `undefined` for anything that is not one of the ten (e.g. `java`,
 * `plaintext`) — use `languageForFile` for those.
 */
export function languageById(id: string): SupportedLanguage | undefined {
  const key = id.trim().toLowerCase();
  if (!key) return undefined;
  const direct = SUPPORTED_LANGUAGES.find((lang) => lang.id === key);
  if (direct) return direct;
  const canonical = LANGUAGE_ALIASES[key];
  if (canonical) return SUPPORTED_LANGUAGES.find((lang) => lang.id === canonical);
  const byExtension = SUPPORTED_LANGUAGES.find((lang) => lang.extensions.includes(key));
  return byExtension;
}
