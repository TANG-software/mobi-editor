/**
 * File extension → CodeMirror language id, plus the label and colour shown in
 * the explorer, tab strip and status bar.
 */
export interface LangDef {
  /** Language id understood by the editor engine (see editor/src/main.ts). */
  id: string;
  /** Human label for the status bar. */
  label: string;
  /** Accent colour for the file glyph. */
  color: string;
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
