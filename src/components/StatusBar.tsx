import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import type { Tab } from '../state/workspace';

interface Props {
  tab: Tab | null;
  tabSize: number;
  onPress: () => void;
  saving?: boolean;
  /** Landscape: tighter padding, right-hand details hidden to save a row. */
  compact?: boolean;
}

export function StatusBar({ tab, tabSize, onPress, saving, compact }: Props) {
  return (
    <Pressable onPress={onPress} style={[styles.wrap, compact && styles.wrapCompact]}>
      <View style={styles.left}>
        <Ionicons
          name={tab?.dirty ? 'ellipse' : 'checkmark-circle-outline'}
          size={11}
          color={tab?.dirty ? colors.accent : colors.success}
        />
        <Text style={styles.item} numberOfLines={1}>
          {saving ? 'Saving…' : tab ? (tab.dirty ? 'Unsaved' : 'Saved') : 'Ready'}
        </Text>
        {tab ? (
          <>
            <Text style={styles.sep}>|</Text>
            <Text style={styles.item}>Ln {tab.line}, Col {tab.col}</Text>
            <Text style={styles.sep}>|</Text>
            <Text style={styles.item}>{tab.lines} lines</Text>
          </>
        ) : null}
      </View>
      {compact ? null : (
      <View style={styles.right}>
        <Text style={styles.item}>Spaces: {tabSize}</Text>
        <Text style={styles.sep}>|</Text>
        <Text style={styles.item}>{tab ? tab.label : 'Plain Text'}</Text>
        <Text style={styles.sep}>|</Text>
        <Text style={styles.item}>UTF-8</Text>
      </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.accentDim,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  wrapCompact: { paddingVertical: 2 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  item: { color: '#dbeafe', fontSize: 10.5, fontWeight: '500' },
  sep: { color: '#7aa7d8', fontSize: 10 },
});
