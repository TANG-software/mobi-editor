import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SUPPORTED_LANGUAGES, languageById } from '../lib/languages';
import { getSnippets } from '../lib/snippets';
import { colors, radius } from '../lib/theme';
import { useWorkspace } from '../state/workspace';

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  icon: keyof typeof Ionicons.glyphMap;
  run: () => void;
}

interface Props {
  visible: boolean;
  actions: PaletteAction[];
  onClose: () => void;
  /** Insert a snippet into the active editor. */
  onInsertSnippet?: (text: string) => void;
  /** Set the language of the active tab. */
  onSelectLanguage?: (languageId: string) => void;
}

interface Row {
  key: string;
  label: string;
  hint?: string;
  icon: keyof typeof Ionicons.glyphMap;
  run: () => void;
  /** A non-pressable section heading. */
  header?: boolean;
}

/** Which list the palette is showing: everything, the language picker or the snippet picker. */
type Mode = 'all' | 'language' | 'snippet';

/**
 * VS Code-style quick open: files, commands, snippets for the active language,
 * plus a language picker for the active tab.
 */
export function CommandPalette({
  visible,
  actions,
  onClose,
  onInsertSnippet,
  onSelectLanguage,
}: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode>('all');
  const tree = useWorkspace((s) => s.tree);
  const tabs = useWorkspace((s) => s.tabs);
  const activeUri = useWorkspace((s) => s.activeUri);
  const openFile = useWorkspace((s) => s.openFile);

  // Reset to the full list each time the palette opens.
  useEffect(() => {
    if (visible) {
      setQuery('');
      setMode('all');
    }
  }, [visible]);

  const activeTab = tabs.find((t) => t.uri === activeUri) ?? null;
  const activeLanguage = activeTab?.language ?? '';
  const activeLanguageLabel =
    languageById(activeLanguage)?.label ?? activeTab?.label ?? 'Plain Text';

  const snippets = useMemo(
    () => (activeLanguage ? getSnippets(activeLanguage) : []),
    [activeLanguage]
  );

  const rows = useMemo<Row[]>(() => {
    const q = query.trim().toLowerCase();
    const matches = (row: Row) =>
      !q ||
      row.label.toLowerCase().includes(q) ||
      (row.hint ? row.hint.toLowerCase().includes(q) : false);

    if (mode === 'language') {
      return SUPPORTED_LANGUAGES.map<Row>((lang) => ({
        key: `lang:${lang.id}`,
        label: lang.label,
        hint: lang.id === activeLanguage ? 'current' : lang.extensions.join(', '),
        icon: lang.id === activeLanguage ? 'checkmark-circle-outline' : 'language-outline',
        run: () => onSelectLanguage?.(lang.id),
      })).filter(matches);
    }

    const snippetRows: Row[] = snippets.map<Row>((snippet) => ({
      key: `snippet:${activeLanguage}:${snippet.prefix}:${snippet.label}`,
      label: snippet.label,
      hint: `${snippet.prefix} · snippet`,
      icon: 'add-circle-outline',
      run: () => onInsertSnippet?.(snippet.body),
    }));

    if (mode === 'snippet') return snippetRows.filter(matches);

    const files: Row[] = tree
      .filter((node) => !node.isDir)
      .map((node) => ({
        key: `file:${node.uri}`,
        label: node.name,
        hint: node.uri.split('/workspace/')[1] ?? node.uri,
        icon: 'document-text-outline',
        run: () => {
          void openFile(node.uri, node.name);
        },
      }));

    const commands: Row[] = actions.map((action) => ({
      key: `cmd:${action.id}`,
      label: action.label,
      hint: action.hint ?? 'Command',
      icon: action.icon,
      run: action.run,
    }));

    const builtin: Row[] = [
      {
        key: 'builtin:language',
        label: 'Change Language…',
        hint: activeLanguageLabel,
        icon: 'language-outline',
        run: () => {
          setMode('language');
          setQuery('');
        },
      },
    ];
    if (snippetRows.length > 0) {
      builtin.push({
        key: 'builtin:snippet',
        label: 'Insert Snippet…',
        hint: activeLanguageLabel,
        icon: 'code-outline',
        run: () => {
          setMode('snippet');
          setQuery('');
        },
      });
    }

    const matched = [...files, ...commands, ...builtin].filter(matches);
    const matchedSnippets = snippetRows.filter(matches);
    if (matchedSnippets.length === 0) return matched.slice(0, 60);

    const out = [...matched];
    if (!q) {
      out.push({
        key: 'hdr:snippets',
        label: `Snippets — ${activeLanguageLabel}`,
        icon: 'code-outline',
        header: true,
        run: () => {},
      });
    }
    out.push(...matchedSnippets);
    return out.slice(0, 60);
  }, [
    actions,
    activeLanguage,
    activeLanguageLabel,
    mode,
    onInsertSnippet,
    onSelectLanguage,
    openFile,
    query,
    snippets,
    tree,
  ]);

  const close = () => {
    setQuery('');
    setMode('all');
    onClose();
  };

  const back = () => {
    setQuery('');
    setMode('all');
  };

  const placeholder =
    mode === 'language'
      ? 'Pick a language for this file…'
      : mode === 'snippet'
        ? `Search ${activeLanguageLabel} snippets…`
        : 'Go to file or run a command…';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 12 },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <View style={styles.sheet}>
          <View style={styles.searchRow}>
            {mode === 'all' ? (
              <Ionicons name="search" size={16} color={colors.textFaint} />
            ) : (
              <Pressable onPress={back} hitSlop={10}>
                <Ionicons name="chevron-back" size={18} color={colors.textDim} />
              </Pressable>
            )}
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={placeholder}
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={colors.accent}
            />
            <Pressable onPress={close} hitSlop={10}>
              <Ionicons name="close-circle" size={17} color={colors.textFaint} />
            </Pressable>
          </View>
          <FlatList
            data={rows}
            keyExtractor={(row) => row.key}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {mode === 'snippet'
                  ? `No ${activeLanguageLabel} snippets`
                  : `Nothing matches “${query}”`}
              </Text>
            }
            renderItem={({ item }) =>
              item.header ? (
                <Text style={styles.section}>{item.label}</Text>
              ) : (
                <Pressable
                  onPress={() => {
                    close();
                    item.run();
                  }}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                >
                  <Ionicons name={item.icon} size={15} color={colors.textDim} />
                  <Text style={styles.label} numberOfLines={1}>
                    {item.label}
                  </Text>
                  {item.hint ? (
                    <Text style={styles.hint} numberOfLines={1}>
                      {item.hint}
                    </Text>
                  ) : null}
                </Pressable>
              )
            }
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(1,4,9,0.72)',
    alignItems: 'center',
    paddingTop: 70,
    paddingBottom: 12,
    paddingHorizontal: 14,
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '76%',
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    overflow: 'hidden',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  input: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 2 },
  list: { maxHeight: 380 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  rowPressed: { backgroundColor: colors.panelAlt },
  label: { color: colors.text, fontSize: 13.5, flexShrink: 1 },
  hint: { color: colors.textFaint, fontSize: 10.5, marginLeft: 'auto', maxWidth: 140 },
  section: {
    color: colors.textFaint,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  empty: { color: colors.textFaint, fontSize: 12.5, padding: 16, textAlign: 'center' },
});
