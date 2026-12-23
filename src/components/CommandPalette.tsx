import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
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
}

interface Row {
  key: string;
  label: string;
  hint?: string;
  icon: keyof typeof Ionicons.glyphMap;
  run: () => void;
}

/** VS Code-style quick open: files first, then commands. */
export function CommandPalette({ visible, actions, onClose }: Props) {
  const [query, setQuery] = useState('');
  const tree = useWorkspace((s) => s.tree);
  const openFile = useWorkspace((s) => s.openFile);

  const rows = useMemo<Row[]>(() => {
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

    const all = [...files, ...commands];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 40);
    return all
      .filter((row) => row.label.toLowerCase().includes(q) || row.hint?.toLowerCase().includes(q))
      .slice(0, 40);
  }, [tree, actions, query, openFile]);

  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <View style={styles.sheet}>
          <View style={styles.searchRow}>
            <Ionicons name="search" size={16} color={colors.textFaint} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Go to file or run a command…"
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
              <Text style={styles.empty}>Nothing matches “{query}”</Text>
            }
            renderItem={({ item }) => (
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
            )}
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
  empty: { color: colors.textFaint, fontSize: 12.5, padding: 16, textAlign: 'center' },
});
