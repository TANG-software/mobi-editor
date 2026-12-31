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
  // ---- long tail: legacy CodeMirror modes (see editor/src/legacy.ts) ----
  rb: def('ruby', 'Ruby', '#701516'),
  rake: def('ruby', 'Ruby', '#701516'),
  gemspec: def('ruby', 'Ruby', '#701516'),
  lua: def('lua', 'Lua', '#000080'),
  swift: def('swift', 'Swift', '#F05138'),
  kt: def('kotlin', 'Kotlin', '#A97BFF'),
  kts: def('kotlin', 'Kotlin', '#A97BFF'),
  dart: def('dart', 'Dart', '#00B4AB'),
  scala: def('scala', 'Scala', '#c22d40'),
  groovy: def('groovy', 'Groovy', '#4298b8'),
  gradle: def('groovy', 'Gradle', '#02303a'),
  jl: def('julia', 'Julia', '#a270ba'),
  clj: def('clojure', 'Clojure', '#db5855'),
  cljs: def('clojure', 'ClojureScript', '#db5855'),
  edn: def('clojure', 'EDN', '#db5855'),
  pas: def('pascal', 'Pascal', '#E3F171'),
  vb: def('vb', 'Visual Basic', '#945db7'),
  bas: def('vb', 'Visual Basic', '#945db7'),
  diff: def('diff', 'Diff', '#8b949e'),
  patch: def('diff', 'Diff', '#8b949e'),
  proto: def('protobuf', 'Protocol Buffers', '#8b949e'),
  sass: def('sass', 'Sass', '#c6538c'),
  styl: def('stylus', 'Stylus', '#ff6347'),
  wat: def('wasm', 'WebAssembly', '#654FF0'),
  wast: def('wasm', 'WebAssembly', '#654FF0'),
  v: def('verilog', 'Verilog', '#b2b7f8'),
  sv: def('verilog', 'SystemVerilog', '#b2b7f8'),
  vhd: def('vhdl', 'VHDL', '#adb2cb'),
  vhdl: def('vhdl', 'VHDL', '#adb2cb'),
  f: def('fortran', 'Fortran', '#4d41b1'),
  f90: def('fortran', 'Fortran', '#4d41b1'),
  f95: def('fortran', 'Fortran', '#4d41b1'),
  cob: def('cobol', 'COBOL', '#8b949e'),
  cbl: def('cobol', 'COBOL', '#8b949e'),
  erl: def('erlang', 'Erlang', '#B83998'),
  hs: def('haskell', 'Haskell', '#5e5086'),
  elm: def('elm', 'Elm', '#60B5CC'),
  cr: def('crystal', 'Crystal', '#000100'),
  d: def('d', 'D', '#ba595e'),
  r: def('r', 'R', '#198CE7'),
  pl: def('perl', 'Perl', '#0298c3'),
  pm: def('perl', 'Perl', '#0298c3'),
  scm: def('scheme', 'Scheme', '#1e4aec'),
  rkt: def('scheme', 'Racket', '#3c5caa'),
  tcl: def('tcl', 'Tcl', '#e4cc98'),
  coffee: def('coffeescript', 'CoffeeScript', '#244776'),
  lisp: def('commonlisp', 'Common Lisp', '#3fb68b'),
  ml: def('ocaml', 'OCaml', '#3be133'),
  mli: def('ocaml', 'OCaml', '#3be133'),
  fs: def('fsharp', 'F#', '#b845fc'),
  fsx: def('fsharp', 'F#', '#b845fc'),
  st: def('smalltalk', 'Smalltalk', '#596706'),
  m: def('matlab', 'MATLAB', '#e16737'),
  wl: def('mathematica', 'Mathematica', '#dd1100'),
  properties: def('properties', 'Properties', '#8b949e'),
  http: def('http', 'HTTP', '#005C9C'),
  feature: def('gherkin', 'Gherkin', '#5B2063'),
  vbs: def('vbscript', 'VBScript', '#945db7'),
  cyp: def('cypher', 'Cypher', '#34c0eb'),
  rq: def('sparql', 'SPARQL', '#0C4597'),
  ttl: def('turtle', 'Turtle', '#0C4597'),
  ls: def('livescript', 'LiveScript', '#8b949e'),
  sas: def('sas', 'SAS', '#B34936'),
  s: def('gas', 'Assembly', '#6E4C13'),
  asm: def('gas', 'Assembly', '#6E4C13'),
  hx: def('haxe', 'Haxe', '#df7900'),
  pug: def('pug', 'Pug', '#a86454'),
  pp: def('puppet', 'Puppet', '#302B6D'),
  apl: def('apl', 'APL', '#5A8164'),
  bf: def('brainfuck', 'Brainfuck', '#8b949e'),
  ebnf: def('ebnf', 'EBNF', '#8b949e'),
  dtd: def('dtd', 'DTD', '#ff6600'),
  mbox: def('mbox', 'Mailbox', '#8b949e'),
  z80: def('z80', 'Z80 Assembly', '#8b949e'),
};

const BY_NAME: Record<string, LangDef> = {
  dockerfile: def('dockerfile', 'Dockerfile', '#384d54'),
  'docker-compose.yml': def('yaml', 'Docker Compose', '#2496ED'),
  makefile: def('shell', 'Makefile', '#427819'),
  cmakelists: def('cmake', 'CMake', '#DA3434'),
  'cmakelists.txt': def('cmake', 'CMake', '#DA3434'),
  nginx: def('nginx', 'Nginx', '#009639'),
  'nginx.conf': def('nginx', 'Nginx', '#009639'),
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
