import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import { languageForFile } from '../lib/languages';
import { useWorkspace, visibleNodes, type TreeNode } from '../state/workspace';

interface Props {
  onFilePress: (node: TreeNode) => void;
  onFileLongPress: (node: TreeNode) => void;
  activeUri: string | null;
}

export function FileTree({ onFilePress, onFileLongPress, activeUri }: Props) {
  const tree = useWorkspace((s) => s.tree);
  const expanded = useWorkspace((s) => s.expanded);
  const toggleDir = useWorkspace((s) => s.toggleDir);

  const nodes = useMemo(() => visibleNodes(tree, expanded), [tree, expanded]);

  if (nodes.length === 0) {
    return (
      <View style={styles.empty}>
        <Ionicons name="folder-open-outline" size={26} color={colors.textFaint} />
        <Text style={styles.emptyText}>No files yet</Text>
        <Text style={styles.emptyHint}>Create one with the + button above.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={nodes}
      keyExtractor={(item) => item.uri}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={styles.list}
      renderItem={({ item }) => {
        const isOpen = !!expanded[item.uri];
        const active = item.uri === activeUri;
        const lang = item.isDir ? null : languageForFile(item.name);
        return (
          <Pressable
            onPress={() => (item.isDir ? toggleDir(item.uri) : onFilePress(item))}
            onLongPress={() => onFileLongPress(item)}
            delayLongPress={320}
            style={({ pressed }) => [
              styles.row,
              { paddingLeft: 8 + item.depth * 14 },
              active && styles.rowActive,
              pressed && styles.rowPressed,
            ]}
          >
            {item.isDir ? (
              <Ionicons
                name={isOpen ? 'chevron-down' : 'chevron-forward'}
                size={13}
                color={colors.textDim}
                style={styles.chevron}
              />
            ) : (
              <View style={styles.chevron} />
            )}
            <Ionicons
              name={item.isDir ? (isOpen ? 'folder-open' : 'folder') : 'document-text-outline'}
              size={15}
              color={item.isDir ? colors.warning : lang?.color ?? colors.textDim}
            />
            <Text
              numberOfLines={1}
              style={[styles.name, active && styles.nameActive, item.isDir && styles.dirName]}
            >
              {item.name}
            </Text>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 9,
    paddingRight: 10,
    borderRadius: 6,
    marginHorizontal: 4,
  },
  rowActive: { backgroundColor: colors.panelAlt },
  rowPressed: { backgroundColor: colors.border },
  chevron: { width: 13, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.textDim, fontSize: 13.5, flexShrink: 1 },
  nameActive: { color: colors.text, fontWeight: '600' },
  dirName: { color: colors.text, fontWeight: '500' },
  empty: { alignItems: 'center', padding: 24, gap: 6 },
  emptyText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  emptyHint: { color: colors.textFaint, fontSize: 11.5, textAlign: 'center' },
});
