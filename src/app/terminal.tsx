import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TerminalView, type TerminalViewHandle } from '../components/TerminalView';
import { colors } from '../lib/theme';

export default function TerminalScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const terminalRef = useRef<TerminalViewHandle | null>(null);

  const handleClear = useCallback(() => {
    terminalRef.current?.clear();
  }, []);

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Terminal</Text>
        <Pressable
          onPress={handleClear}
          hitSlop={10}
          style={({ pressed }) => [styles.clear, pressed && styles.clearPressed]}
        >
          <Text style={styles.clearText}>clear</Text>
        </Pressable>
      </View>

      <TerminalView ref={terminalRef} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  back: { width: 34, alignItems: 'center' },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: colors.text,
    fontSize: 14.5,
    fontWeight: '700',
  },
  clear: {
    minWidth: 34,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'flex-end',
    borderRadius: 6,
  },
  clearPressed: { opacity: 0.6 },
  clearText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
});
