import { useEffect, useState } from 'react';
import {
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

interface PromptProps {
  visible: boolean;
  title: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export function PromptModal({
  visible,
  title,
  placeholder,
  initialValue = '',
  confirmLabel = 'Create',
  onSubmit,
  onCancel,
}: PromptProps) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (visible) setValue(initialValue);
  }, [visible, initialValue]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <TextInput
            value={value}
            onChangeText={setValue}
            placeholder={placeholder}
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            selectionColor={colors.accent}
            onSubmitEditing={() => {
              if (value.trim()) onSubmit(value.trim());
            }}
          />
          <View style={styles.actions}>
            <Pressable onPress={onCancel} style={[styles.button, styles.buttonGhost]}>
              <Text style={styles.buttonGhostText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (value.trim()) onSubmit(value.trim());
              }}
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
