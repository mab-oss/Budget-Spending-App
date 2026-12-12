import '@/storage/native-local-storage';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { AppProvider } from '@/store/app-context';
import { AuthProvider } from '@/store/auth-context';

export default function RootLayout() {
  const scheme = useColorScheme();

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <AppProvider>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          <BelowStatusBar>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="login" />
              <Stack.Screen name="signup" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="(app)" />
              <Stack.Screen name="checkin" />
              <Stack.Screen name="result" />
            </Stack>
          </BelowStatusBar>
        </AppProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

/**
 * Keeps every screen between the phone's status bar (clock, Wi-Fi, battery)
 * and its bottom buttons. The space is filled with the app's background
 * color. On the web both are 0.
 */
function BelowStatusBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        backgroundColor: theme.background,
      }}>
      {children}
    </View>
  );
}
