import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../lib/theme';
import type { Tab } from '../state/workspace';

interface Props {
  tabs: Tab[];
  activeUri: string | null;
  onSelect: (uri: string) => void;
  onClose: (uri: string) => void;
}

export function TabStrip({ tabs, activeUri, onSelect, onClose }: Props) {
  if (tabs.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="always"
      >
        {tabs.map((tab) => {
          const active = tab.uri === activeUri;
          return (
            <Pressable
              key={tab.uri}
              onPress={() => onSelect(tab.uri)}
              onLongPress={() => onClose(tab.uri)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <View style={[styles.dot, { backgroundColor: languageColor(tab) }]} />
              <Text numberOfLines={1} style={[styles.name, active && styles.nameActive]}>
                {tab.name}
              </Text>
              {tab.dirty ? <View style={styles.dirty} /> : null}
              <Pressable
                hitSlop={10}
                onPress={() => onClose(tab.uri)}
                style={styles.close}
                accessibilityLabel={`Close ${tab.name}`}
              >
                <Ionicons
                  name="close"
                  size={13}
                  color={active ? colors.text : colors.textFaint}
                />
              </Pressable>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function languageColor(tab: Tab): string {
  switch (tab.language) {
    case 'python':
      return '#3572A5';
    case 'javascript':
    case 'jsx':
      return '#f1e05a';
    case 'typescript':
    case 'tsx':
      return '#3178c6';
    case 'html':
      return '#e34c26';
    case 'css':
    case 'scss':
      return '#563d7c';
    case 'json':
      return '#cbcb41';
    case 'markdown':
      return '#519aba';
    case 'rust':
      return '#dea584';
    case 'go':
      return '#00ADD8';
    case 'java':
      return '#b07219';
    default:
      return colors.textFaint;
  }
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.bgDeep,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  content: { paddingHorizontal: 6, paddingVertical: 5, gap: 6 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: 'transparent',
    maxWidth: 220,
  },
  tabActive: {
    backgroundColor: colors.bg,
    borderColor: colors.borderSoft,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  name: { color: colors.textDim, fontSize: 12.5, maxWidth: 150 },
  nameActive: { color: colors.text, fontWeight: '600' },
  dirty: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  close: { padding: 2, marginLeft: 2 },
});
