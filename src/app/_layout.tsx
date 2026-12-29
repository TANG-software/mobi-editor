import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../lib/theme';
import { useSettings } from '../state/settings';
import { useWorkspace } from '../state/workspace';

export default function RootLayout() {
  const hydrate = useSettings((s) => s.hydrate);
  const init = useWorkspace((s) => s.init);

  useEffect(() => {
    hydrate();
    void init();
  }, [hydrate, init]);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="terminal" />
        <Stack.Screen name="run" />
        <Stack.Screen name="git" />
        <Stack.Screen name="extensions" />
      </Stack>
    </SafeAreaProvider>
  );
}
