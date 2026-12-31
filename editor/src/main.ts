/**
 * Vice Editor — editor engine.
 *
 * Runs inside a WebView. CodeMirror 6 does the heavy lifting: real Lezer
 * grammars (not regex guessing), incremental parsing, folding, search,
 * bracket matching, history. The React Native side talks to this file through
 * exactly one command entry point (`window.__vice.cmd`) and receives state
 * updates through `postMessage`.
 */
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
  highlightSpecialChars,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  undo,
  redo,
  cursorCharLeft,
  cursorCharRight,
  cursorLineUp,
  cursorLineDown,
  cursorLineBoundaryBackward,
  cursorLineBoundaryForward,
  copyLineDown,
  deleteLine,
  toggleComment,
  indentMore,
  indentLess,
} from '@codemirror/commands';
import {
  searchKeymap,
  highlightSelectionMatches,
  openSearchPanel,
} from '@codemirror/search';
import {
  autocompletion,
  completionKeymap,
  closeBrackets,
  closeBracketsKeymap,
} from '@codemirror/autocomplete';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
  HighlightStyle,
} from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { legacyLanguage } from './legacy';
import {
  complete,
  setCompletionLanguage,
  setCompletionSnippets,
  triggerCompletion,
} from './complete';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { html, autoCloseTags } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { java } from '@codemirror/lang-java';
import { cpp } from '@codemirror/lang-cpp';
import { rust } from '@codemirror/lang-rust';
import { go } from '@codemirror/lang-go';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import { yaml } from '@codemirror/lang-yaml';
import { php } from '@codemirror/lang-php';
import type { LanguageSupport } from '@codemirror/language';
import type { Extension } from '@codemirror/state';

/* ------------------------------------------------------------------ types */

type Msg =
  | { type: 'ready' }
  | { type: 'change'; docId: string | null; text: string; length: number }
  | { type: 'cursor'; docId: string | null; line: number; col: number; selected: number; lines: number }
  | { type: 'focus' }
  | { type: 'blur' }
  | { type: 'log'; message: string };

interface Command {
  type: string;
  [key: string]: unknown;
}

/* -------------------------------------------------------------- messaging */

function post(msg: Msg): void {
  const payload = JSON.stringify(msg);
  const bridge = (window as unknown as { ReactNativeWebView?: { postMessage(s: string): void } })
    .ReactNativeWebView;
  if (bridge) bridge.postMessage(payload);
}

/* -------------------------------------------------------------- languages */

const LANGUAGES: Record<string, () => Extension> = {
  javascript: () => javascript(),
  typescript: () => javascript({ typescript: true }),
  jsx: () => [javascript({ jsx: true }), autoCloseTags],
  tsx: () => [javascript({ jsx: true, typescript: true }), autoCloseTags],
  python: () => python(),
  html: () => html(),
  css: () => css(),
  scss: () => css(),
  json: () => json(),
  markdown: () => markdown(),
  java: () => java(),
  c: () => cpp(),
  cpp: () => cpp(),
  csharp: () => cpp(),
  rust: () => rust(),
  go: () => go(),
  sql: () => sql(),
  xml: () => xml(),
  yaml: () => yaml(),
  php: () => php(),
  shell: () => yaml(),
  toml: () => yaml(),
  ini: () => yaml(),
};

function languageFor(id: string | undefined): Extension {
  if (!id) return [];
  const make = LANGUAGES[id];
  if (make) {
    try {
      return make();
    } catch {
      return [];
    }
  }
  // Long tail: CodeMirror legacy StreamParser modes (ruby, swift, haskell, …).
  return legacyLanguage(id) ?? [];
}

/* ----------------------------------------------------------------- themes */

const darkHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.moduleKeyword, t.controlKeyword], color: '#c792ea' },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: '#e6edf3' },
  { tag: [t.propertyName], color: '#82aaff' },
  { tag: [t.variableName], color: '#e6edf3' },
  { tag: [t.function(t.variableName), t.labelName], color: '#ffcb6b' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#f78c6c' },
  { tag: [t.definition(t.name), t.separator], color: '#e6edf3' },
  { tag: [t.typeName, t.className, t.number, t.changed, t.annotation, t.modifier, t.self, t.namespace], color: '#f0a45d' },
  { tag: [t.operator, t.operatorKeyword, t.url, t.escape, t.regexp, t.link, t.special(t.string)], color: '#89ddff' },
  { tag: [t.meta, t.comment], color: '#637777', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.heading, fontWeight: 'bold', color: '#82aaff' },
  { tag: [t.atom, t.bool, t.special(t.variableName)], color: '#ff5874' },
  { tag: [t.processingInstruction, t.string, t.inserted], color: '#c3e88d' },
  { tag: t.invalid, color: '#ff5370' },
  { tag: [t.tagName], color: '#7fdbca' },
  { tag: [t.attributeName], color: '#addb67' },
]);

const lightHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.moduleKeyword, t.controlKeyword], color: '#a626a4' },
  { tag: [t.propertyName], color: '#4078f2' },
  { tag: [t.function(t.variableName), t.labelName], color: '#986801' },
  { tag: [t.typeName, t.className, t.number, t.annotation, t.modifier, t.namespace], color: '#c18401' },
  { tag: [t.operator, t.operatorKeyword, t.url, t.escape, t.regexp, t.link], color: '#0184bc' },
  { tag: [t.meta, t.comment], color: '#a0a1a7', fontStyle: 'italic' },
  { tag: [t.atom, t.bool], color: '#e45649' },
  { tag: [t.processingInstruction, t.string, t.inserted], color: '#50a14f' },
  { tag: [t.tagName], color: '#0184bc' },
  { tag: [t.attributeName], color: '#986801' },
  { tag: t.invalid, color: '#e45649' },
]);

interface Palette {
  bg: string;
  fg: string;
  caret: string;
  selection: string;
  activeLine: string;
  gutterBg: string;
  gutterFg: string;
  gutterActive: string;
  border: string;
  panel: string;
  matchBg: string;
}

const DARK: Palette = {
  bg: '#0d1117',
  fg: '#e6edf3',
  caret: '#58a6ff',
  selection: '#264f78',
  activeLine: '#161b22',
  gutterBg: '#0d1117',
  gutterFg: '#4b5563',
  gutterActive: '#c9d1d9',
  border: '#21262d',
  panel: '#161b22',
  matchBg: '#3b5f8a',
};

const LIGHT: Palette = {
  bg: '#ffffff',
  fg: '#1f2328',
  caret: '#0969da',
  selection: '#b6d7ff',
  activeLine: '#f6f8fa',
  gutterBg: '#ffffff',
  gutterFg: '#8c959f',
  gutterActive: '#1f2328',
  border: '#d0d7de',
  panel: '#f6f8fa',
  matchBg: '#ffe08a',
};

function baseTheme(p: Palette, fontSize: number): Extension {
  return [
    EditorView.theme(
      {
        '&': {
          backgroundColor: p.bg,
          color: p.fg,
          fontSize: `${fontSize}px`,
          height: '100%',
        },
        '.cm-scroller': {
          fontFamily:
            'ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, "Roboto Mono", monospace',
          lineHeight: '1.55',
          overflowX: 'auto',
        },
        '.cm-content': { caretColor: p.caret, padding: '6px 0 40vh 0' },
        '.cm-cursor, .cm-dropCursor': { borderLeftColor: p.caret, borderLeftWidth: '2px' },
        '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
          { backgroundColor: p.selection },
        '.cm-activeLine': { backgroundColor: p.activeLine },
        '.cm-gutters': {
          backgroundColor: p.gutterBg,
          color: p.gutterFg,
          border: 'none',
          borderRight: `1px solid ${p.border}`,
          paddingRight: '4px',
        },
        '.cm-activeLineGutter': { backgroundColor: p.activeLine, color: p.gutterActive },
        '.cm-lineNumbers .cm-gutterElement': { padding: '0 6px 0 8px', minWidth: '28px' },
        '.cm-foldGutter .cm-gutterElement': { padding: '0 2px', color: p.gutterFg },
        '.cm-selectionMatch': { backgroundColor: p.matchBg, opacity: '0.6' },
        '.cm-searchMatch': { backgroundColor: p.matchBg, outline: `1px solid ${p.caret}` },
        '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: p.selection },
        '.cm-matchingBracket, .cm-nonmatchingBracket': {
          backgroundColor: p.selection,
          outline: `1px solid ${p.caret}`,
        },
        '.cm-tooltip': {
          backgroundColor: p.panel,
          border: `1px solid ${p.border}`,
          color: p.fg,
          borderRadius: '8px',
        },
        '.cm-tooltip-autocomplete ul li[aria-selected]': {
          backgroundColor: p.selection,
          color: p.fg,
        },
        '.cm-panels': { backgroundColor: p.panel, color: p.fg },
        '.cm-panels.cm-panels-top': { borderBottom: `1px solid ${p.border}` },
        '.cm-panel.cm-search': { padding: '6px 8px', fontSize: '13px' },
        '.cm-panel.cm-search input, .cm-panel.cm-search button, .cm-panel.cm-search label': {
          fontSize: '13px',
          backgroundColor: p.bg,
          color: p.fg,
          border: `1px solid ${p.border}`,
          borderRadius: '6px',
          padding: '3px 6px',
          marginRight: '4px',
        },
        '.cm-textfield': { backgroundColor: p.bg, color: p.fg },
        '.cm-button': {
          backgroundImage: 'none',
          backgroundColor: p.panel,
          color: p.fg,
          border: `1px solid ${p.border}`,
        },
      },
      { dark: p === DARK }
    ),
  ];
}

/* ----------------------------------------------------------------- editor */

const languageComp = new Compartment();
const bracketsComp = new Compartment();
const themeComp = new Compartment();
const wrapComp = new Compartment();
const tabComp = new Compartment();

let currentText = '';
/** Identifies the document currently in the editor, so late messages can be routed. */
let currentDocId: string | null = null;
let suppress = false;
let sendTimer: number | null = null;
let currentPalette: Palette = DARK;

const view = new EditorView({
  parent: document.getElementById('root') as HTMLElement,
  state: EditorState.create({
    doc: '',
    extensions: [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      foldGutter(),
      drawSelection(),
      dropCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      autocompletion({ activateOnTyping: true, maxRenderedOptions: 30 }),
      EditorState.languageData.of(() => [{ autocomplete: complete }]),
      rectangularSelection(),
      crosshairCursor(),
      highlightActiveLine(),
      highlightSelectionMatches(),
      keymap.of([
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...searchKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...completionKeymap,
        indentWithTab,
      ]),
      EditorView.contentAttributes.of({
        autocapitalize: 'off',
        autocorrect: 'off',
        spellcheck: 'false',
        'data-gramm': 'false',
      }),
      languageComp.of([]),
      bracketsComp.of(EditorState.languageData.of(() => [{ closeBrackets: { brackets: languageBrackets(undefined) } }])),
      themeComp.of([baseTheme(DARK, 13), syntaxHighlighting(darkHighlight)]),
      wrapComp.of([]),
      tabComp.of(indentUnit.of('    ')),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          currentText = update.state.doc.toString();
          if (!suppress) scheduleChange(currentText);
          reportCursor();
        } else if (update.selectionSet) {
          reportCursor();
        }
      }),
      EditorView.domEventHandlers({
        focus: () => post({ type: 'focus' }),
        blur: () => post({ type: 'blur' }),
      }),
    ],
  }),
});

function scheduleChange(text: string): void {
  if (sendTimer !== null) window.clearTimeout(sendTimer);
  sendTimer = window.setTimeout(() => {
    sendTimer = null;
    post({ type: 'change', docId: currentDocId, text, length: text.length });
  }, 220);
}

function reportCursor(): void {
  const { head, from, to } = view.state.selection.main;
  const line = view.state.doc.lineAt(head);
  post({
    type: 'cursor',
    docId: currentDocId,
    line: line.number,
    col: head - line.from + 1,
    selected: to - from,
    lines: view.state.doc.lines,
  });
}

/* --------------------------------------------------------------- commands */

function flushPending(): void {
  if (sendTimer === null) return;
  window.clearTimeout(sendTimer);
  sendTimer = null;
  post({ type: 'change', docId: currentDocId, text: currentText, length: currentText.length });
}

function setDoc(text: string, language?: string, docId?: string | null): void {
  // Anything typed in the previous document but not yet reported must be sent
  // first, tagged with the document it belongs to.
  flushPending();
  currentDocId = docId ?? null;
  suppress = true;
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: text },
    selection: { anchor: 0 },
    scrollIntoView: true,
  });
  suppress = false;
  currentText = text;
  if (language !== undefined) setLanguage(language);
  reportCursor();
}

let currentLanguageId = '';

/** Opening brackets that should pair with a closing one. */
const PAIR_OPEN: Record<string, string> = {
  '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`',
};
const PAIR_CLOSE: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

function isMarkup(): boolean {
  return currentLanguageId === 'html' || currentLanguageId === 'xml' || currentLanguageId === 'vue' || currentLanguageId === 'svelte';
}

/** Bracket characters CodeMirror itself pairs while typing. */
function languageBrackets(id: string | undefined): string[] {
  const base = ['(', '[', '{', "'", '"', '`'];
  const lang = (id ?? '').toLowerCase();
  if (lang === 'html' || lang === 'xml' || lang === 'vue' || lang === 'svelte') return [...base, '<'];
  return base;
}

function setLanguage(id: string | undefined): void {
  currentLanguageId = (id ?? '').toLowerCase();
  setCompletionLanguage(id ?? 'plaintext');
  view.dispatch({
    effects: [
      languageComp.reconfigure(languageFor(id)),
      bracketsComp.reconfigure(
        EditorState.languageData.of(() => [{ closeBrackets: { brackets: languageBrackets(id) } }])
      ),
    ],
  });
}

function setTheme(mode: string): void {
  currentPalette = mode === 'light' ? LIGHT : DARK;
  const hl = mode === 'light' ? lightHighlight : darkHighlight;
  const size = currentFontSize;
  view.dispatch({
    effects: themeComp.reconfigure([baseTheme(currentPalette, size), syntaxHighlighting(hl)]),
  });
  document.body.style.background = currentPalette.bg;
}

let currentFontSize = 13;

function setFontSize(px: number): void {
  currentFontSize = px;
  const hl = currentPalette === LIGHT ? lightHighlight : darkHighlight;
  view.dispatch({
    effects: themeComp.reconfigure([baseTheme(currentPalette, px), syntaxHighlighting(hl)]),
  });
}

function setWrap(on: boolean): void {
  view.dispatch({
    effects: wrapComp.reconfigure(on ? EditorView.lineWrapping : []),
  });
}

function setTabSize(size: number): void {
  view.dispatch({ effects: tabComp.reconfigure(indentUnit.of(' '.repeat(size))) });
}

function insertText(text: string): void {
  const state = view.state;
  const sel = state.selection.main;
  const doc = state.doc;

  // Opening bracket or quote: insert the pair, cursor stays between them.
  const close = PAIR_OPEN[text] ?? (text === '<' && isMarkup() ? '>' : undefined);
  if (close && text.length === 1) {
    if (sel.from === sel.to) {
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: text + close },
        selection: { anchor: sel.from + 1 },
        userEvent: 'input.type',
      });
    } else {
      const selected = doc.sliceString(sel.from, sel.to);
      view.dispatch({
        changes: { from: sel.from, to: sel.to, insert: text + selected + close },
        selection: { anchor: sel.from + 1, head: sel.from + 1 + selected.length },
        userEvent: 'input.type',
      });
    }
    view.focus();
    return;
  }

  // Closing bracket that is already right after the cursor: step over it.
  const isCloser = Boolean(PAIR_CLOSE[text]) || text === '>' || text === '"' || text === "'" || text === '`';
  if (isCloser && text.length === 1 && sel.from === sel.to && doc.sliceString(sel.from, sel.from + 1) === text) {
    view.dispatch({ selection: { anchor: sel.from + 1 }, userEvent: 'input.type' });
    view.focus();
    return;
  }

  view.dispatch({
    changes: { from: sel.from, to: sel.to, insert: text },
    selection: { anchor: sel.from + text.length },
  });
  view.focus();
}

function run(cmd: Command): unknown {
  switch (cmd.type) {
    case 'setDoc':
      setDoc(
        String(cmd.text ?? ''),
        cmd.language as string | undefined,
        cmd.docId as string | undefined
      );
      return true;
    case 'flush':
      flushPending();
      return true;
    case 'getDoc':
      return view.state.doc.toString();
    case 'setLanguage':
      setLanguage(cmd.language as string | undefined);
      return true;
    case 'setSnippets':
      setCompletionSnippets((cmd.snippets as { prefix: string; label: string; body: string }[]) ?? []);
      return true;
    case 'complete':
      return triggerCompletion(view);
    case 'setTheme':
      setTheme(String(cmd.mode ?? 'dark'));
      return true;
    case 'setFontSize':
      setFontSize(Number(cmd.px) || 13);
      return true;
    case 'setWrap':
      setWrap(Boolean(cmd.on));
      return true;
    case 'setTabSize':
      setTabSize(Number(cmd.size) || 4);
      return true;
    case 'insert':
      insertText(String(cmd.text ?? ''));
      return true;
    case 'undo':
      undo(view);
      return true;
    case 'redo':
      redo(view);
      return true;
    case 'find':
      openSearchPanel(view);
      return true;
    case 'focus':
      view.focus();
      return true;
    case 'blur':
      view.contentDOM.blur();
      return true;
    case 'scrollTop':
      view.dispatch({ effects: EditorView.scrollIntoView(0) });
      return true;
    case 'gotoLine': {
      const n = Math.max(1, Math.min(Number(cmd.line) || 1, view.state.doc.lines));
      const line = view.state.doc.line(n);
      view.dispatch({ selection: { anchor: line.from }, scrollIntoView: true });
      view.focus();
      return true;
    }
    case 'arrow': {
      const moves: Record<string, (v: EditorView) => boolean> = {
        left: cursorCharLeft,
        right: cursorCharRight,
        up: cursorLineUp,
        down: cursorLineDown,
        lineStart: cursorLineBoundaryBackward,
        lineEnd: cursorLineBoundaryForward,
      };
      const move = moves[String(cmd.dir)];
      if (!move) return false;
      move(view);
      view.focus();
      return true;
    }
    case 'duplicateLine':
      copyLineDown(view);
      return true;
    case 'deleteLine':
      deleteLine(view);
      return true;
    case 'toggleComment':
      toggleComment(view);
      return true;
    case 'indentMore':
      indentMore(view);
      return true;
    case 'indentLess':
      indentLess(view);
      return true;
    case 'selectAll':
      view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
      return true;
    default:
      return false;
  }
}

(window as unknown as { __vice: unknown }).__vice = { cmd: run };

/* Let the host push commands in as strings too (iOS + Android message paths). */
function handleIncoming(event: { data?: unknown }): void {
  try {
    const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    if (data && typeof data === 'object' && typeof (data as Command).type === 'string') {
      run(data as Command);
    }
  } catch (error) {
    post({ type: 'log', message: `bad command: ${String(error)}` });
  }
}
window.addEventListener('message', handleIncoming);
document.addEventListener('message', handleIncoming as EventListener);

document.body.style.background = DARK.bg;
post({ type: 'ready' });
