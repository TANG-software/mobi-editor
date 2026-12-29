/**
 * Completion / prediction engine.
 *
 * The source answers "what is the user about to type?" from three inputs:
 *   1. snippets for the current language — these carry the full format
 *      (brackets, braces, indentation, closing lines) and are inserted whole
 *   2. keywords for the language
 *   3. identifiers already present in the document, weighted by frequency
 *
 * Ranking is CodeMirror's own match score plus a `boost` we compute here, so an
 * exact snippet trigger always beats a keyword, which beats a plain word.
 */
import {
  startCompletion,
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import type { EditorView } from '@codemirror/view';

export interface SnippetDef {
  prefix: string;
  label: string;
  body: string;
}

let currentLanguage = 'plaintext';
let snippets: SnippetDef[] = [];

export function setCompletionLanguage(id: string): void {
  currentLanguage = (id || 'plaintext').toLowerCase();
}

export function setCompletionSnippets(list: SnippetDef[]): void {
  snippets = Array.isArray(list) ? list : [];
}

/** Trigger the completion popup on demand (the key bar's suggestion button). */
export function triggerCompletion(view: EditorView): boolean {
  startCompletion(view);
  return true;
}

const KEYWORDS: Record<string, string[]> = {
  python: [
    'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'import', 'from',
    'as', 'with', 'try', 'except', 'finally', 'raise', 'pass', 'break', 'continue', 'lambda',
    'yield', 'async', 'await', 'None', 'True', 'False', 'and', 'or', 'not', 'is', 'global',
    'nonlocal', 'assert', 'del', 'match', 'case', 'print', 'len', 'range', 'enumerate', 'zip',
  ],
  javascript: [
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'switch',
    'case', 'break', 'continue', 'class', 'extends', 'new', 'this', 'import', 'export', 'from',
    'default', 'async', 'await', 'try', 'catch', 'finally', 'throw', 'typeof', 'instanceof',
    'null', 'undefined', 'true', 'false', 'console', 'forEach', 'map', 'filter', 'reduce',
  ],
  typescript: [
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'class',
    'interface', 'type', 'enum', 'implements', 'extends', 'readonly', 'public', 'private',
    'protected', 'import', 'export', 'from', 'async', 'await', 'try', 'catch', 'throw',
    'null', 'undefined', 'true', 'false', 'console', 'Promise', 'Array', 'Record',
  ],
  jsx: [
    'const', 'let', 'function', 'return', 'if', 'else', 'useState', 'useEffect', 'useMemo',
    'useCallback', 'useRef', 'import', 'export', 'default', 'className', 'props', 'children',
    'true', 'false', 'null', 'undefined',
  ],
  tsx: [
    'const', 'let', 'function', 'return', 'if', 'else', 'useState', 'useEffect', 'useMemo',
    'useCallback', 'useRef', 'import', 'export', 'default', 'className', 'props', 'children',
    'interface', 'type', 'true', 'false', 'null', 'undefined',
  ],
  html: [
    'div', 'span', 'p', 'a', 'img', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'section', 'header',
    'footer', 'article', 'main', 'nav', 'button', 'input', 'form', 'label', 'table', 'tr',
    'td', 'script', 'link', 'meta', 'style', 'class', 'href', 'src', 'id',
  ],
  css: [
    'display', 'flex', 'grid', 'color', 'background', 'margin', 'padding', 'border',
    'font-size', 'font-family', 'width', 'height', 'position', 'absolute', 'relative',
    'align-items', 'justify-content', 'gap', 'important', 'transform', 'transition',
  ],
  sql: [
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE',
    'CREATE', 'TABLE', 'ALTER', 'DROP', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'ON', 'GROUP',
    'BY', 'ORDER', 'LIMIT', 'AS', 'AND', 'OR', 'NOT', 'NULL', 'PRIMARY', 'KEY', 'DISTINCT',
  ],
  json: ['true', 'false', 'null'],
  markdown: ['#', '##', '###', '-', '1.', '```', '>', '|'],
  shell: [
    'echo', 'cd', 'ls', 'cat', 'if', 'then', 'fi', 'for', 'do', 'done', 'while', 'case',
    'esac', 'function', 'export', 'read', 'exit',
  ],
};

/**
 * Turn a plain snippet body into a snippet template: the first occurrence of
 * `name` / `Name` / `args` / `value` becomes a ${placeholder} field, so after
 * accepting, the cursor lands in the name and Tab moves to the next field.
 */
function toTemplate(body: string): string {
  return body.replace(/\b(name|Name|args|value)\b/g, (_m, word: string) => '${' + word + '}');
}

function countWords(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  const re = /[A-Za-z_$][\w$]*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const word = match[0];
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
}

export function complete(context: CompletionContext): CompletionResult | null {
  const word = context.matchBefore(/[A-Za-z_$][\w$]*/);
  if (!word) return null;
  if (word.from === word.to && !context.explicit) return null;

  const prefix = word.text;
  const lower = prefix.toLowerCase();
  const options: Completion[] = [];
  const seen = new Set<string>();

  // 1. Snippets — the full format. Exact trigger beats everything else.
  for (const snippet of snippets) {
    if (!snippet.prefix || !snippet.prefix.toLowerCase().startsWith(lower)) continue;
    const exact = snippet.prefix.toLowerCase() === lower;
    options.push(
      snippetCompletion(toTemplate(snippet.body), {
        label: snippet.prefix,
        detail: snippet.label,
        type: 'snippet',
        boost: exact ? 30 : 20,
      })
    );
    seen.add(snippet.prefix);
  }

  // 2. Keywords for this language.
  for (const keyword of KEYWORDS[currentLanguage] ?? []) {
    if (!keyword.toLowerCase().startsWith(lower) || seen.has(keyword)) continue;
    options.push({ label: keyword, type: 'keyword', boost: 5 });
    seen.add(keyword);
  }

  // 3. Words already in the document, weighted by how often they occur.
  const counts = countWords(context.state.doc.toString());
  const ranked = [...counts.entries()]
    .filter(([w]) => w.length >= 3 && w.toLowerCase().startsWith(lower) && !seen.has(w))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40);
  for (const [wordText, count] of ranked) {
    options.push({ label: wordText, type: 'variable', boost: 1 + Math.min(count, 5) });
    seen.add(wordText);
  }

  if (options.length === 0) return null;
  return { from: word.from, options, validFor: /^[\w$]*$/ };
}
