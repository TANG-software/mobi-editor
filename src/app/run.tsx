import { useLocalSearchParams, useRouter } from 'expo-router';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RunPanel } from '../components/RunPanel';
import { colors } from '../lib/theme';
import { useActiveTab } from '../state/workspace';

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

/**
 * The run sheet.
 *
 * The TopBar play button pushes `/run` with the active file's language, name
 * and text as route params. Opening the route without params (a deep link, or
 * a reload on web) falls back to the active tab in the workspace store.
 */
export default function RunScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    language?: string;
    fileName?: string;
    code?: string;
  }>();
  const tab = useActiveTab();

  const language = first(params.language) ?? tab?.language ?? 'plaintext';
  const fileName = first(params.fileName) ?? tab?.name ?? 'untitled';
  const code = first(params.code) ?? tab?.content ?? '';

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <RunPanel
          language={language}
          code={code}
          fileName={fileName}
          onClose={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
        />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
});
