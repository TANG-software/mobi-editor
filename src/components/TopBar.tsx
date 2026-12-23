import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import type { Tab } from '../state/workspace';

interface Props {
  tab: Tab | null;
  onMenu: () => void;
  onSave: () => void;
  onPalette: () => void;
  onRun: () => void;
}

export function TopBar({ tab, onMenu, onSave, onPalette, onRun }: Props) {
  return (
    <View style={styles.wrap}>
      <Pressable onPress={onMenu} hitSlop={10} style={styles.icon}>
        <Ionicons name="menu" size={21} color={colors.text} />
      </Pressable>

      <Pressable onPress={onPalette} style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {tab ? tab.name : 'Vice Editor'}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {tab ? tab.relPath : 'No file open'}
        </Text>
      </Pressable>

      <Pressable onPress={onRun} hitSlop={10} style={styles.icon}>
        <Ionicons name="play-outline" size={20} color={colors.textDim} />
      </Pressable>
      <Pressable onPress={onSave} hitSlop={10} style={styles.icon} disabled={!tab}>
        <Ionicons
          name="download-outline"
          size={20}
          color={tab?.dirty ? colors.accent : colors.textDim}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 7,
    backgroundColor: colors.panel,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  icon: { padding: 6, borderRadius: 6 },
  titleWrap: { flex: 1, paddingHorizontal: 4 },
  title: { color: colors.text, fontSize: 14, fontWeight: '700' },
  subtitle: { color: colors.textFaint, fontSize: 10.5, marginTop: 1 },
});
