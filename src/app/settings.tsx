import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../lib/theme';
import { useSettings } from '../state/settings';
import { useWorkspace } from '../state/workspace';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const settings = useSettings();

  const dirtyTabs = useWorkspace((s) => s.tabs.filter((t) => t.dirty).length);
  const saveAll = useWorkspace((s) => s.saveAll);
  const closeAll = useWorkspace((s) => s.closeAll);

  const confirmReset = () =>
    Alert.alert('Reset settings', 'Restore all editor settings to their defaults?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => settings.reset() },
    ]);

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
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.back} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}>
        <Section title="Editor">
          <Stepper
            label="Font size"
            value={`${settings.fontSize}px`}
            onDecrease={() => settings.set('fontSize', Math.max(10, settings.fontSize - 1))}
            onIncrease={() => settings.set('fontSize', Math.min(24, settings.fontSize + 1))}
          />
          <Choice
            label="Tab size"
            options={[2, 4, 8]}
            value={settings.tabSize}
            format={(v) => `${v}`}
            onChange={(v) => settings.set('tabSize', v)}
          />
          <Toggle
            label="Word wrap"
            hint="Wrap long lines instead of scrolling sideways"
            value={settings.wordWrap}
            onChange={(v) => settings.set('wordWrap', v)}
          />
          <Toggle
            label="Auto save"
            hint="Save the file 1.2s after you stop typing"
            value={settings.autoSave}
            onChange={(v) => settings.set('autoSave', v)}
          />
        </Section>

        <Section title="Appearance">
          <Choice
            label="Editor theme"
            options={['dark', 'light'] as const}
            value={settings.theme}
            format={(v) => (v === 'dark' ? 'Dark' : 'Light')}
            onChange={(v) => settings.set('theme', v)}
          />
        </Section>

        <Section title="Workspace">
          <Row
            label="Unsaved files"
            value={String(dirtyTabs)}
            hint={dirtyTabs > 0 ? 'Save them before closing the app' : 'Everything is saved'}
          />
          <Pressable
            style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
            onPress={() => void saveAll()}
          >
            <Ionicons name="download-outline" size={17} color={colors.accent} />
            <Text style={styles.actionText}>Save all files</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
            onPress={closeAll}
          >
            <Ionicons name="close-circle-outline" size={17} color={colors.textDim} />
            <Text style={styles.actionText}>Close all tabs</Text>
          </Pressable>
        </Section>

        <Section title="About">
          <Row label="Version" value="0.1.0 (base)" />
          <Row label="Editor engine" value="CodeMirror 6" />
          <Row label="Runtime" value="Expo / React Native" />
          <Pressable
            style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
            onPress={confirmReset}
          >
            <Ionicons name="refresh-outline" size={17} color={colors.danger} />
            <Text style={[styles.actionText, { color: colors.danger }]}>Reset settings</Text>
          </Pressable>
        </Section>

        <Text style={styles.footer}>
          Mobi Editor — a mobile-first code editor. Terminal, Git and extensions arrive in later
          parts; see ROADMAP.md in the repository.
        </Text>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.borderSoft, true: colors.accentDim }}
        thumbColor={value ? colors.accent : colors.textFaint}
      />
    </View>
  );
}

function Stepper({
  label,
  value,
  onDecrease,
  onIncrease,
}: {
  label: string;
  value: string;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable onPress={onDecrease} style={styles.stepButton} hitSlop={6}>
          <Ionicons name="remove" size={15} color={colors.text} />
        </Pressable>
        <Text style={styles.stepValue}>{value}</Text>
        <Pressable onPress={onIncrease} style={styles.stepButton} hitSlop={6}>
          <Ionicons name="add" size={15} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

function Choice<T extends string | number>({
  label,
  options,
  value,
  format,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  format: (value: T) => string;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.choiceGroup}>
        {options.map((option) => {
          const active = option === value;
          return (
            <Pressable
              key={String(option)}
              onPress={() => onChange(option)}
              style={[styles.choice, active && styles.choiceActive]}
            >
              <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                {format(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 14.5, fontWeight: '700' },
  content: { padding: 16, gap: 20, paddingBottom: 40 },
  section: { gap: 8 },
  sectionTitle: {
    color: colors.textFaint,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    paddingLeft: 4,
  },
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { color: colors.text, fontSize: 13.5 },
  rowHint: { color: colors.textFaint, fontSize: 11, lineHeight: 15 },
  rowValue: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 3,
  },
  stepButton: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: colors.panelAlt,
  },
  stepValue: { color: colors.text, fontSize: 12.5, fontWeight: '700', minWidth: 40, textAlign: 'center' },
  choiceGroup: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 3,
    gap: 3,
  },
  choice: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 5 },
  choiceActive: { backgroundColor: colors.accentDim },
  choiceText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  choiceTextActive: { color: '#ffffff' },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  actionPressed: { backgroundColor: colors.panelAlt },
  actionText: { color: colors.text, fontSize: 13.5 },
  footer: {
    color: colors.textFaint,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
});
