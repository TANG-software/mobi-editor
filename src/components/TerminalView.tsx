import { Ionicons } from '@expo/vector-icons';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RunResult } from '../lib/runner/types';
import type { LineKind, ShellContext, ShellFs, ShellResult } from '../lib/terminal/types';
import { colors, monoFont, radius } from '../lib/theme';

/**
 * The terminal screen's body: scrollback, prompt line, input and the virtual
 * key row that sits above the soft keyboard.
 *
 * The shell engine lives in `src/lib/terminal/shell.ts` and the file system
 * adapter in `src/lib/terminal/fs-adapter.ts` (both written in parallel parts),
 * so they are loaded lazily: if either is missing the screen still renders and
 * reports the problem in the scrollback instead of crashing.
 */

/* ------------------------------------------------------------------ */
/* Shell engine + fs adapter, loaded defensively                       */
/* ------------------------------------------------------------------ */

type RunCommandFn = (input: string, ctx: ShellContext) => Promise<ShellResult>;

interface ShellModule {
  runCommand: RunCommandFn;
}

interface FsAdapterModule {
  createShellFs: () => ShellFs;
}

let shellModule: ShellModule | null = null;
let shellModuleMissing = false;

async function loadShell(): Promise<ShellModule | null> {
  if (shellModule) return shellModule;
  if (shellModuleMissing) return null;
  try {
    const mod = (await import('../lib/terminal/shell')) as Partial<ShellModule>;
    if (typeof mod.runCommand === 'function') {
      shellModule = { runCommand: mod.runCommand };
      return shellModule;
    }
  } catch {
    // Not wired yet — the screen falls back to a readable message.
  }
  shellModuleMissing = true;
  return null;
}

let fsSingleton: ShellFs | null = null;
let fsAdapterMissing = false;

function unavailableFs(): ShellFs {
  const fail = (op: string) => async (): Promise<never> => {
    throw new Error(`File system adapter is not available (${op}).`);
  };
  return {
    list: fail('list'),
    read: fail('read'),
    write: fail('write'),
    mkdir: fail('mkdir'),
    remove: fail('remove'),
    exists: fail('exists'),
    isDir: fail('isDir'),
  };
}

async function loadShellFs(): Promise<ShellFs> {
  if (fsSingleton) return fsSingleton;
  if (fsAdapterMissing) return unavailableFs();
  try {
    const mod = (await import('../lib/terminal/fs-adapter')) as Partial<FsAdapterModule>;
    if (typeof mod.createShellFs === 'function') {
      fsSingleton = mod.createShellFs();
      return fsSingleton;
    }
  } catch {
    // Falls through to the readable stub below.
  }
  fsAdapterMissing = true;
  return unavailableFs();
}

/* ------------------------------------------------------------------ */
/* Scrollback model                                                    */
/* ------------------------------------------------------------------ */

const MAX_LINES = 1500;
const HISTORY_LIMIT = 200;

/** Command history survives remounts for the lifetime of the app session. */
const sessionHistory: string[] = [];

type TermLineKind = LineKind | 'system' | 'echo';

interface TermLine {
  id: number;
  kind: TermLineKind;
  text: string;
  /** Prompt shown in front of an echoed command, e.g. `~/hello $`. */
  prompt?: string;
}

let lineSeq = 0;

function makeLine(kind: TermLineKind, text: string, prompt?: string): TermLine {
  lineSeq += 1;
  return { id: lineSeq, kind, text, prompt };
}

function lineColor(kind: TermLineKind): string {
  switch (kind) {
    case 'err':
      return colors.danger;
    case 'info':
      return colors.accent;
    case 'system':
      return colors.textDim;
    case 'echo':
      return colors.text;
    default:
      return colors.text;
  }
}

/** `/hello` → `~/hello`, `/` → `~`. */
function formatCwd(cwd: string): string {
  if (!cwd || cwd === '/') return '~';
  return cwd.startsWith('/') ? `~${cwd}` : `~/${cwd}`;
}

function normalizePath(path: string): string {
  const parts: string[] = [];
  for (const segment of path.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') parts.pop();
    else parts.push(segment);
  }
  return `/${parts.join('/')}`;
}

function resolveDir(cwd: string, dirPart: string): string {
  if (dirPart.startsWith('/')) return normalizePath(dirPart);
  return normalizePath(`${cwd.replace(/\/+$/, '')}/${dirPart}`);
}

/* ------------------------------------------------------------------ */
/* Key row                                                             */
/* ------------------------------------------------------------------ */

type KeyAction = 'esc' | 'tab' | 'ctrl' | 'left' | 'up' | 'down' | 'right' | 'insert';

interface KeyDef {
  id: string;
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  action: KeyAction;
  text?: string;
}

const KEYS: KeyDef[] = [
  { id: 'esc', label: 'Esc', action: 'esc' },
  { id: 'tab', label: 'Tab', action: 'tab' },
  { id: 'ctrl', label: 'Ctrl', action: 'ctrl' },
  { id: 'left', icon: 'chevron-back', action: 'left' },
  { id: 'up', icon: 'chevron-up', action: 'up' },
  { id: 'down', icon: 'chevron-down', action: 'down' },
  { id: 'right', icon: 'chevron-forward', action: 'right' },
  { id: 'pipe', label: '|', action: 'insert', text: '|' },
  { id: 'tilde', label: '~', action: 'insert', text: '~' },
  { id: 'slash', label: '/', action: 'insert', text: '/' },
];

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export interface TerminalViewHandle {
  clear: () => void;
}

interface Props {
  /** Shell working directory, POSIX style and relative to the workspace root. */
  initialCwd?: string;
  onCwdChange?: (cwd: string) => void;
}

type Selection = { start: number; end: number };

export const TerminalView = forwardRef<TerminalViewHandle, Props>(function TerminalView(
  { initialCwd = '/', onCwdChange },
  ref
) {
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInputInstance | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  const [lines, setLines] = useState<TermLine[]>(() => [
    makeLine('info', 'Mobi terminal — type "help" to list the commands.'),
  ]);
  const [cwd, setCwd] = useState(initialCwd);
  const [value, setValue] = useState('');
  const [running, setRunning] = useState(false);
  const [ctrlArmed, setCtrlArmed] = useState(false);
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);

  // The cursor position is tracked in a ref (updated on every selection change)
  // and only pushed back to the input through `forcedSelection` after a
  // programmatic edit, so typing never fights the native cursor.
  const selectionRef = useRef<Selection>({ start: 0, end: 0 });
  const [forcedSelection, setForcedSelection] = useState<Selection | null>(null);
  const draftRef = useRef('');

  const promptLabel = `${formatCwd(cwd)} $`;

  const append = useCallback((next: TermLine[]) => {
    if (next.length === 0) return;
    setLines((prev) => {
      const merged = [...prev, ...next];
      return merged.length > MAX_LINES ? merged.slice(merged.length - MAX_LINES) : merged;
    });
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      clear: () => {
        setLines([]);
        setHistoryIndex(null);
      },
    }),
    []
  );

  const applyCwd = useCallback(
    (next: string) => {
      setCwd(next);
      onCwdChange?.(next);
    },
    [onCwdChange]
  );

  /** The runner is wired in a later part; until then `runFile` is a stub. */
  const runFile = useCallback(async (path: string): Promise<RunResult> => {
    void path;
    return {
      ok: false,
      lines: [{ kind: 'system', text: 'runner not wired yet' }],
      durationMs: 0,
    };
  }, []);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const setCaret = useCallback((position: number) => {
    const caret = { start: position, end: position };
    selectionRef.current = caret;
    setForcedSelection(caret);
  }, []);

  const insertAtCursor = useCallback(
    (text: string) => {
      const { start, end } = selectionRef.current;
      const safeStart = Math.min(Math.max(start, 0), value.length);
      const safeEnd = Math.min(Math.max(end, safeStart), value.length);
      const next = value.slice(0, safeStart) + text + value.slice(safeEnd);
      setValue(next);
      setCaret(safeStart + text.length);
      focusInput();
    },
    [value, setCaret, focusInput]
  );

  const moveCaret = useCallback(
    (delta: number) => {
      const current = selectionRef.current;
      const base = delta < 0 ? current.start : current.end;
      const next = Math.min(Math.max(base + delta, 0), value.length);
      setCaret(next);
      focusInput();
    },
    [value.length, setCaret, focusInput]
  );

  const recallHistory = useCallback(
    (direction: -1 | 1) => {
      const history = sessionHistory;
      if (history.length === 0) return;

      if (direction === -1) {
        if (historyIndex === null) {
          draftRef.current = value;
          const index = history.length - 1;
          setHistoryIndex(index);
          setValue(history[index]);
          setCaret(history[index].length);
        } else if (historyIndex > 0) {
          const index = historyIndex - 1;
          setHistoryIndex(index);
          setValue(history[index]);
          setCaret(history[index].length);
        }
      } else {
        if (historyIndex === null) return;
        if (historyIndex >= history.length - 1) {
          setHistoryIndex(null);
          setValue(draftRef.current);
          setCaret(draftRef.current.length);
        } else {
          const index = historyIndex + 1;
          setHistoryIndex(index);
          setValue(history[index]);
          setCaret(history[index].length);
        }
      }
      focusInput();
    },
    [historyIndex, value, setCaret, focusInput]
  );

  const complete = useCallback(async () => {
    const caret = Math.min(selectionRef.current.start, value.length);
    const before = value.slice(0, caret);
    const tokenMatch = /([^\s]*)$/.exec(before);
    if (!tokenMatch) return;

    const token = tokenMatch[1];
    const slash = token.lastIndexOf('/');
    const dirPart = slash === -1 ? '' : token.slice(0, slash + 1);
    const base = slash === -1 ? token : token.slice(slash + 1);
    const dir = resolveDir(cwd, dirPart);

    try {
      const fs = await loadShellFs();
      const entries = await fs.list(dir);
      const matches = entries.filter((entry) => entry.name.startsWith(base));
      if (matches.length === 0) return;

      if (matches.length === 1) {
        const only = matches[0];
        const replacement = `${dirPart}${only.name}${only.isDir ? '/' : ''}`;
        const tokenStart = caret - token.length;
        const next = value.slice(0, tokenStart) + replacement + value.slice(caret);
        setValue(next);
        setCaret(tokenStart + replacement.length);
      } else {
        append([
          makeLine(
            'info',
            matches.map((entry) => `${entry.name}${entry.isDir ? '/' : ''}`).join('   ')
          ),
        ]);
      }
    } catch {
      // No fs yet, or an unreadable directory — Tab simply does nothing.
    }
  }, [cwd, value, setCaret, append]);

  const submit = useCallback(async () => {
    const input = value;
    const promptText = promptLabel;

    setValue('');
    selectionRef.current = { start: 0, end: 0 };
    setForcedSelection(null);
    setHistoryIndex(null);
    draftRef.current = '';

    append([makeLine('echo', input, promptText)]);

    if (!input.trim()) return;

    if (sessionHistory[sessionHistory.length - 1] !== input) {
      sessionHistory.push(input);
      if (sessionHistory.length > HISTORY_LIMIT) sessionHistory.shift();
    }

    setRunning(true);
    try {
      const shell = await loadShell();
      if (!shell) {
        append([makeLine('system', 'shell engine not wired yet')]);
        return;
      }

      const fs = await loadShellFs();
      const ctx: ShellContext = { fs, cwd, runFile };
      const result = await shell.runCommand(input, ctx);

      if (result.clear) {
        setLines([]);
      } else if (result.lines.length > 0) {
        append(result.lines.map((line) => makeLine(line.kind, line.text)));
      }

      if (result.cwd) applyCwd(result.cwd);
    } catch (error) {
      append([makeLine('err', error instanceof Error ? error.message : String(error))]);
    } finally {
      setRunning(false);
    }
  }, [value, promptLabel, cwd, runFile, append, applyCwd]);

  const handleKey = useCallback(
    (key: KeyDef) => {
      switch (key.action) {
        case 'esc':
          if (ctrlArmed) {
            // Ctrl + Esc acts as Ctrl+C: abandon the line being typed.
            setCtrlArmed(false);
            setValue('');
            setForcedSelection(null);
            selectionRef.current = { start: 0, end: 0 };
            append([makeLine('info', '^C')]);
          } else {
            Keyboard.dismiss();
          }
          break;
        case 'ctrl':
          setCtrlArmed((armed) => !armed);
          focusInput();
          break;
        case 'tab':
          void complete();
          break;
        case 'left':
          moveCaret(-1);
          break;
        case 'right':
          moveCaret(1);
          break;
        case 'up':
          recallHistory(-1);
          break;
        case 'down':
          recallHistory(1);
          break;
        case 'insert':
          insertAtCursor(key.text ?? '');
          break;
      }
    },
    [ctrlArmed, append, complete, moveCaret, recallHistory, insertAtCursor, focusInput]
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
      >
        {lines.map((line) => (
          <Text
            key={line.id}
            style={[styles.line, { color: lineColor(line.kind) }]}
            selectable
          >
            {line.kind === 'echo' ? (
              <>
                <Text style={styles.echoPrompt}>{line.prompt}</Text>
                {` ${line.text}`}
              </>
            ) : (
              line.text
            )}
          </Text>
        ))}
      </ScrollView>

      <View style={styles.promptRow}>
        <Text style={styles.promptLabel} numberOfLines={1}>
          {promptLabel}
        </Text>
        <TextInput
          ref={inputRef}
          style={styles.input}
          value={value}
          onChangeText={(text) => {
            setValue(text);
            setHistoryIndex(null);
          }}
          onSubmitEditing={() => {
            void submit();
          }}
          onSelectionChange={(event) => {
            selectionRef.current = event.nativeEvent.selection;
            if (forcedSelection) setForcedSelection(null);
          }}
          selection={forcedSelection ?? undefined}
          editable={!running}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          blurOnSubmit={false}
          returnKeyType="send"
          placeholder={running ? 'running…' : ''}
          placeholderTextColor={colors.textFaint}
          keyboardAppearance="dark"
          selectionColor={colors.accent}
          underlineColorAndroid="transparent"
        />
      </View>

      <View style={styles.keyWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.keyRow}
        >
          {KEYS.map((key) => (
            <Pressable
              key={key.id}
              onPress={() => handleKey(key)}
              style={({ pressed }) => [
                styles.key,
                key.id === 'ctrl' && ctrlArmed && styles.keyArmed,
                pressed && styles.keyPressed,
              ]}
            >
              {key.icon ? (
                <Ionicons
                  name={key.icon}
                  size={15}
                  color={key.id === 'ctrl' && ctrlArmed ? '#ffffff' : colors.text}
                />
              ) : (
                <Text
                  style={[
                    styles.keyText,
                    key.id === 'ctrl' && ctrlArmed && styles.keyTextArmed,
                  ]}
                >
                  {key.label}
                </Text>
              )}
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={{ height: Math.max(insets.bottom, 0) }} />
    </KeyboardAvoidingView>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 2,
  },
  line: {
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 18,
  },
  echoPrompt: { color: colors.success },

  promptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.panel,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  promptLabel: {
    fontFamily: monoFont,
    fontSize: 12,
    color: colors.success,
  },
  input: {
    flex: 1,
    fontFamily: monoFont,
    fontSize: 12.5,
    color: colors.text,
    paddingVertical: 2,
    paddingHorizontal: 0,
  },

  keyWrap: {
    backgroundColor: colors.panel,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingVertical: 4,
  },
  keyRow: { paddingHorizontal: 6, gap: 5, alignItems: 'center' },
  key: {
    minWidth: 38,
    height: 34,
    paddingHorizontal: 9,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panelAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSoft,
  },
  keyArmed: { backgroundColor: colors.accentDim, borderColor: colors.accent },
  keyPressed: { backgroundColor: colors.borderSoft },
  keyText: { color: colors.text, fontSize: 13, fontWeight: '500', fontFamily: monoFont },
  keyTextArmed: { color: '#ffffff' },
});
