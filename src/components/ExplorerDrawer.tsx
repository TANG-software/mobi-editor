import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../lib/theme';
import { FileTree } from './FileTree';
import type { TreeNode } from '../state/workspace';

interface Props {
  open: boolean;
  onClose: () => void;
  onFilePress: (node: TreeNode) => void;
  onFileLongPress: (node: TreeNode) => void;
  onNewFile: () => void;
  onNewFolder: () => void;
  onRefresh: () => void;
  activeUri: string | null;
}

const WIDTH = Math.min(330, Dimensions.get('window').width * 0.84);

const NAV = [
  { label: 'Terminal', icon: 'terminal-outline' as const, href: '/terminal' },
  { label: 'Git', icon: 'git-branch-outline' as const, href: '/git' },
  { label: 'Extensions', icon: 'extension-puzzle-outline' as const, href: '/extensions' },
  { label: 'Settings', icon: 'settings-outline' as const, href: '/settings' },
];

export function ExplorerDrawer({
  open,
  onClose,
  onFilePress,
  onFileLongPress,
  onNewFile,
  onNewFolder,
  onRefresh,
  activeUri,
}: Props) {
  const slide = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const router = useRouter();

  useEffect(() => {
    Animated.timing(slide, {
      toValue: open ? 1 : 0,
      duration: 190,
      useNativeDriver: true,
    }).start();
  }, [open, slide]);

  return (
    <View pointerEvents={open ? 'auto' : 'none'} style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.backdrop, { opacity: slide }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.panel,
          {
            paddingTop: insets.top + 10,
            paddingBottom: insets.bottom + 8,
            transform: [
              {
                translateX: slide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-WIDTH, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.header}>
          <Text style={styles.title}>EXPLORER</Text>
          <View style={styles.headerActions}>
            <Pressable hitSlop={8} onPress={onNewFile} style={styles.iconButton}>
              <Ionicons name="document-outline" size={17} color={colors.textDim} />
            </Pressable>
            <Pressable hitSlop={8} onPress={onNewFolder} style={styles.iconButton}>
              <Ionicons name="folder-outline" size={17} color={colors.textDim} />
            </Pressable>
            <Pressable hitSlop={8} onPress={onRefresh} style={styles.iconButton}>
              <Ionicons name="refresh" size={16} color={colors.textDim} />
            </Pressable>
          </View>
        </View>

        <View style={styles.rootRow}>
          <Ionicons name="cube-outline" size={14} color={colors.accent} />
          <Text style={styles.rootName}>workspace</Text>
        </View>

        <View style={styles.treeWrap}>
          <FileTree
            onFilePress={(node) => {
              onFilePress(node);
              onClose();
            }}
            onFileLongPress={onFileLongPress}
            activeUri={activeUri}
          />
        </View>

        <View style={styles.nav}>
          {NAV.map((item) => (
            <Pressable
              key={item.label}
              style={({ pressed }) => [styles.navItem, pressed && styles.navItemPressed]}
              onPress={() => {
                onClose();
                router.push(item.href as never);
              }}
            >
              <Ionicons name={item.icon} size={17} color={colors.textDim} />
              <Text style={styles.navLabel}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(1,4,9,0.6)' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: WIDTH,
    backgroundColor: colors.panel,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    borderTopRightRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  title: { color: colors.textFaint, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2 },
  headerActions: { flexDirection: 'row', gap: 4 },
  iconButton: { padding: 6, borderRadius: 6 },
  rootRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rootName: { color: colors.text, fontSize: 12.5, fontWeight: '700', letterSpacing: 0.3 },
  treeWrap: { flex: 1 },
  nav: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 6,
    paddingHorizontal: 8,
    gap: 2,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  navItemPressed: { backgroundColor: colors.panelAlt },
  navLabel: { color: colors.textDim, fontSize: 13, fontWeight: '500' },
});
