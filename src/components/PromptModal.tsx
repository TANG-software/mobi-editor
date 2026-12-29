import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius } from '../lib/theme';

/** One option in the optional choice strip (e.g. a starter template). */
export interface PromptChoice {
  id: string;
  label: string;
  /** Starter file name to prefill when this choice is picked. */
  name?: string;
  /** Accent colour for the chip dot. */
  color?: string;
}

interface PromptProps {
  visible: boolean;
  title: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  /** Optional chips shown above the name field, e.g. starter templates. */
  choices?: PromptChoice[];
  /** Id of the choice selected when the modal opens. */
  initialChoiceId?: string;
  onSubmit: (value: string, choiceId?: string) => void;
  onCancel: () => void;
}

export function PromptModal({
  visible,
  title,
  placeholder,
  initialValue = '',
  confirmLabel = 'Create',
  choices,
  initialChoiceId,
  onSubmit,
  onCancel,
}: PromptProps) {
  const [value, setValue] = useState(initialValue);
  const [choice, setChoice] = useState<string | undefined>(initialChoiceId);
  // Once the user types a name of their own, picking a choice stops rewriting it.
  const [edited, setEdited] = useState(false);

  useEffect(() => {
    if (visible) {
      setValue(initialValue);
      setChoice(initialChoiceId);
      setEdited(false);
    }
  }, [visible, initialValue, initialChoiceId]);

  const pickChoice = (next: PromptChoice) => {
    setChoice(next.id);
    if (!edited) setValue(next.name ?? '');
  };

  const submit = () => {
    const trimmed = value.trim();
    if (trimmed) onSubmit(trimmed, choice);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          {choices && choices.length > 0 ? (
            <View style={styles.choices}>
              <Text style={styles.choicesLabel}>Starter template</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.chipRow}
              >
                {choices.map((item) => {
                  const selected = item.id === choice;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => pickChoice(item)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      {item.color ? (
                        <View style={[styles.chipDot, { backgroundColor: item.color }]} />
                      ) : null}
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
          <TextInput
            value={value}
            onChangeText={(text) => {
              setValue(text);
              setEdited(true);
            }}
            placeholder={placeholder}
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            selectionColor={colors.accent}
            onSubmitEditing={submit}
          />
          <View style={styles.actions}>
            <Pressable onPress={onCancel} style={[styles.button, styles.buttonGhost]}>
              <Text style={styles.buttonGhostText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={submit}
              style={[styles.button, styles.buttonPrimary, !value.trim() && styles.buttonDisabled]}
              disabled={!value.trim()}
            >
              <Text style={styles.buttonPrimaryText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(1,4,9,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 16,
    gap: 12,
  },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  choices: { gap: 6 },
  choicesLabel: {
    color: colors.textFaint,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  chipRow: { gap: 6, paddingRight: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  chipSelected: { backgroundColor: colors.accentDim, borderColor: colors.accent },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  chipText: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  chipTextSelected: { color: '#ffffff' },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.sm,
    color: colors.text,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  button: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.sm },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonGhostText: { color: colors.textDim, fontSize: 13.5, fontWeight: '600' },
  buttonPrimary: { backgroundColor: colors.accentDim },
  buttonPrimaryText: { color: '#ffffff', fontSize: 13.5, fontWeight: '700' },
  buttonDisabled: { opacity: 0.45 },
});
