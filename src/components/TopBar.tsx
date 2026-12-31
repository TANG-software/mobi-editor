import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../lib/theme';
import type { Tab } from '../state/workspace';

interface Props {
  tab: Tab | null;
  onMenu: () => void;
  onSave: () => void;
  onPalette: () => void;
  /** Kept so existing callers still typecheck; the play button opens the run sheet. */
  onRun?: () => void;
  /** Landscape: drop the path line and tighten the padding. */
  compact?: boolean;
}

export function TopBar({ tab, onMenu, onSave, onPalette, compact }: Props) {
  const router = useRouter();

  // The play button opens the run sheet for the active file: its language and
  // text travel as route params (src/app/run.tsx reads them).
  const handleRun = useCallback(() => {
    if (!tab) return;
    router.push({
      pathname: '/run',
      params: { language: tab.language, fileName: tab.name, code: tab.content },
    });
  }, [router, tab]);

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <Pressable onPress={onMenu} hitSlop={10} style={styles.icon}>
        <Ionicons name="menu" size={21} color={colors.text} />
      </Pressable>

      <Pressable onPress={onPalette} style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {tab ? tab.name : 'Mobi Editor'}
        </Text>
        {compact ? null : (
          <Text style={styles.subtitle} numberOfLines={1}>
            {tab ? tab.relPath : 'No file open'}
          </Text>
        )}
      </Pressable>

      <Pressable
        onPress={handleRun}
        hitSlop={10}
        style={styles.icon}
        disabled={!tab}
        accessibilityLabel="Run file"
      >
        <Ionicons
          name="play-outline"
          size={20}
          color={tab ? colors.textDim : colors.border}
        />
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
  wrapCompact: { paddingVertical: 2 },
  icon: { padding: 6, borderRadius: 6 },
  titleWrap: { flex: 1, paddingHorizontal: 4 },
  title: { color: colors.text, fontSize: 14, fontWeight: '700' },
  subtitle: { color: colors.textFaint, fontSize: 10.5, marginTop: 1 },
});
