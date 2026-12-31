import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import type { EditorHandle } from './CodeEditor';
import type { Tab } from '../state/workspace';

interface Props {
  editor: React.RefObject<EditorHandle | null>;
  tab: Tab | null;
  tabSize: number;
  onSave: () => void;
  /** Landscape: one row, shorter keys — the keyboard eats most of the height. */
  compact?: boolean;
}

interface KeyDef {
  label: string;
  insert?: string;
  command?: { type: string; [key: string]: unknown };
  wide?: boolean;
  accent?: boolean;
}

const ACTIONS: KeyDef[] = [
  { label: 'Tab', insert: '    ', wide: true },
  { label: '⇤', command: { type: 'indentLess' } },
  { label: '⇥', command: { type: 'indentMore' } },
  { label: '◀', command: { type: 'arrow', dir: 'left' } },
  { label: '▲', command: { type: 'arrow', dir: 'up' } },
  { label: '▼', command: { type: 'arrow', dir: 'down' } },
  { label: '▶', command: { type: 'arrow', dir: 'right' } },
  { label: '↶', command: { type: 'undo' } },
  { label: '↷', command: { type: 'redo' } },
  { label: '⌕', command: { type: 'find' }, accent: true },
  { label: '⌨', command: { type: 'complete' }, accent: true },
  { label: '⤓', command: { type: 'save' }, accent: true },
];

const SYMBOLS: KeyDef[] = [
  ...['(', ')', '{', '}', '[', ']', '<', '>', '"', "'", '`'].map((s) => ({ label: s, insert: s })),
  ...['/', '\\', '=', '+', '-', '*', ';', ':', ',', '.', '_', '$', '#', '@', '!', '%', '&', '|', '^', '~', '?'].map(
    (s) => ({ label: s, insert: s })
  ),
];

/**
 * Symbol and navigation bar that sits above the soft keyboard. A phone keyboard
 * has no brackets or arrows, so this is what makes editing on a phone actually
 * usable.
 */
export function KeyBar({ editor, tab, onSave, compact }: Props) {
  const disabled = !tab;

  const run = (key: KeyDef) => {
    if (disabled) return;
    if (key.command) {
      if (key.command.type === 'save') {
        onSave();
        return;
      }
      editor.current?.send(key.command);
      return;
    }
    if (key.insert !== undefined) {
      editor.current?.send({ type: 'insert', text: key.insert });
    }
  };

  if (compact) {
    return (
      <View style={[styles.wrap, styles.wrapCompact]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.rowCompact}
        >
          {ACTIONS.map((key) => (
            <Pressable
              key={key.label}
              onPress={() => run(key)}
              disabled={disabled}
              style={({ pressed }) => [
                styles.key,
                styles.keyCompact,
                key.wide && styles.keyWide,
                key.accent && styles.keyAccent,
                pressed && styles.keyPressed,
                disabled && styles.keyDisabled,
              ]}
            >
              <Text style={[styles.keyText, styles.keyTextCompact, key.accent && styles.keyTextAccent]}>
                {key.label}
              </Text>
            </Pressable>
          ))}
          <View style={styles.sep} />
          {SYMBOLS.map((key, index) => (
            <Pressable
              key={`${key.label}-${index}`}
              onPress={() => run(key)}
              disabled={disabled}
              style={({ pressed }) => [
                styles.key,
                styles.keyCompact,
                styles.keySymbol,
                pressed && styles.keyPressed,
                disabled && styles.keyDisabled,
              ]}
            >
              <Text style={[styles.keyText, styles.keyTextCompact]}>{key.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.row}
      >
        {ACTIONS.map((key) => (
          <Pressable
            key={key.label}
            onPress={() => run(key)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.key,
              key.wide && styles.keyWide,
              key.accent && styles.keyAccent,
              pressed && styles.keyPressed,
              disabled && styles.keyDisabled,
            ]}
          >
            <Text style={[styles.keyText, key.accent && styles.keyTextAccent]}>{key.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.row}
      >
        {SYMBOLS.map((key, index) => (
          <Pressable
            key={`${key.label}-${index}`}
            onPress={() => run(key)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.key,
              styles.keySymbol,
              pressed && styles.keyPressed,
              disabled && styles.keyDisabled,
            ]}
          >
            <Text style={styles.keyText}>{key.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.panel,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingVertical: 4,
  },
  row: { paddingHorizontal: 6, gap: 5, alignItems: 'center' },
  rowCompact: { paddingHorizontal: 6, gap: 4, alignItems: 'center' },
  wrapCompact: { paddingVertical: 2 },
  keyCompact: { height: 28, minWidth: 30, paddingHorizontal: 7, borderRadius: 6 },
  keyTextCompact: { fontSize: 12.5 },
  sep: { width: 1, height: 20, backgroundColor: colors.borderSoft, marginHorizontal: 3 },
  key: {
    minWidth: 38,
    height: 34,
    paddingHorizontal: 9,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panelAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderSoft,
  },
  keyWide: { minWidth: 52 },
  keySymbol: { minWidth: 34, backgroundColor: colors.bg },
  keyAccent: { backgroundColor: colors.accentDim, borderColor: colors.accent },
  keyPressed: { backgroundColor: colors.borderSoft },
  keyDisabled: { opacity: 0.35 },
  keyText: { color: colors.text, fontSize: 14, fontWeight: '500' },
  keyTextAccent: { color: '#ffffff' },
});
