import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet as RNStyleSheet, Appearance, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Device from 'expo-device';
import * as ScreenOrientation from 'expo-screen-orientation';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';
import './global.css';

try {
  configureReanimatedLogger({
    level: ReanimatedLogLevel.warn,
    strict: false,
  });
} catch (e) {}
import { AuthProvider } from '../context/auth-context';
import { useColorScheme } from 'nativewind';
import { useAppTheme } from '../constants/theme';
import { registerForPushNotificationsAsync } from '../lib/notificationService';
import { getThemePreference } from '../lib/themePreference';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useEffect(() => {
    // Hide splash screen immediately on mount for zero-latency startup
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}

function RootLayoutNav() {
  const { colorScheme, setColorScheme } = useColorScheme();
  const { theme } = useAppTheme();
  const isDark = colorScheme === 'dark';
  const baseNavTheme = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseNavTheme,
    colors: {
      ...baseNavTheme.colors,
      primary: theme.brand.primary,
      background: theme.bg,
      card: theme.card,
      text: theme.textPrimary,
      border: theme.cardBorder,
      notification: theme.semantic.danger,
    },
  };
  
  // Restore the saved light/dark/system preference
  useEffect(() => {
    let active = true;
    getThemePreference()
      .then((preference) => {
        if (!active) return;
        try {
          setColorScheme(preference);
        } catch (err) {
          console.warn('Error applying theme preference:', err);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Defer non-critical orientation & notification setup until after first frame
  useEffect(() => {
    const timer = setTimeout(() => {
      (async () => {
        try {
          if (ScreenOrientation && ScreenOrientation.lockAsync) {
            const deviceType = await Device.getDeviceTypeAsync();
            if (deviceType === Device.DeviceType.TABLET) {
              await ScreenOrientation.unlockAsync();
            } else {
              await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT);
            }
          }
        } catch (err) {
          console.warn('Error configuring orientation:', err);
        }
        registerForPushNotificationsAsync().catch(() => {});
      })();
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, freezeOnBlur: true }}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen name="join-family" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="budget-main" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}