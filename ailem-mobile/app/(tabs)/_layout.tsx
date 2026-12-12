import { Tabs, Redirect } from 'expo-router';
import { Home, ShoppingCart, BookOpen, Menu } from 'lucide-react-native';
import { View, Platform, NativeModules } from 'react-native';
import { useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/auth-context';

export default function TabLayout() {
  const { user, loading } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (Platform.OS === 'android' && typeof NativeModules.WidgetModule?.setSystemBarsTheme === 'function') {
      NativeModules.WidgetModule.setSystemBarsTheme(isDark);
    }
  }, [isDark]);

  if (!loading && !user) {
    return <Redirect href="/login" />;
  }

  // Balanced spacing above Android 3-button / gesture nav bar and iOS home indicator
  const navInset = insets.bottom > 0 ? insets.bottom : (Platform.OS === 'ios' ? 20 : 10);
  const extraCushion = insets.bottom > 0 ? 8 : 2;
  const bottomPadding = navInset + extraCushion;
  const tabHeight = 60 + bottomPadding;

  const bg = isDark ? '#0f172a' : '#ffffff';
  const border = isDark ? 'rgba(255, 255, 255, 0.08)' : '#e2e8f0';
  const activeColor = '#6366f1';
  const inactiveColor = isDark ? '#94a3b8' : '#64748b';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        lazy: true,
        freezeOnBlur: true,
        tabBarShowLabel: true,
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: inactiveColor,
        tabBarItemStyle: {
          justifyContent: 'center',
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          fontSize: 10.5,
          fontWeight: '700',
          marginTop: 3,
          marginBottom: 0,
          letterSpacing: 0.1,
        },
        tabBarIconStyle: {
          marginTop: 0,
        },
        tabBarStyle: {
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: tabHeight,
          paddingBottom: bottomPadding,
          paddingTop: 8,
          backgroundColor: bg,
          borderTopWidth: 1,
          borderTopColor: border,
          borderTopLeftRadius: 22,
          borderTopRightRadius: 22,
          elevation: 12,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: isDark ? 0.35 : 0.08,
          shadowRadius: 10,
        },
      }}
    >
      {/* 1. ANA SAYFA */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Ana Sayfa',
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 44,
                height: 28,
                borderRadius: 14,
                backgroundColor: focused
                  ? isDark
                    ? 'rgba(99, 102, 241, 0.2)'
                    : '#eef2ff'
                  : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Home
                size={21}
                color={focused ? activeColor : color}
                strokeWidth={focused ? 2.5 : 2}
              />
            </View>
          ),
        }}
      />

      {/* 2. ALIŞVERİŞ */}
      <Tabs.Screen
        name="shopping"
        options={{
          title: 'Alışveriş',
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 44,
                height: 28,
                borderRadius: 14,
                backgroundColor: focused
                  ? isDark
                    ? 'rgba(16, 185, 129, 0.2)'
                    : '#ecfdf5'
                  : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingCart
                size={21}
                color={focused ? '#10b981' : color}
                strokeWidth={focused ? 2.5 : 2}
              />
            </View>
          ),
        }}
      />

      {/* 3. KİTAPLIK */}
      <Tabs.Screen
        name="library"
        options={{
          title: 'Kitaplık',
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 44,
                height: 28,
                borderRadius: 14,
                backgroundColor: focused
                  ? isDark
                    ? 'rgba(245, 158, 11, 0.2)'
                    : '#fffbeb'
                  : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BookOpen
                size={21}
                color={focused ? '#f59e0b' : color}
                strokeWidth={focused ? 2.5 : 2}
              />
            </View>
          ),
        }}
      />

      {/* 4. MENÜ */}
      <Tabs.Screen
        name="more"
        options={{
          title: 'Menü',
          tabBarIcon: ({ color, focused }) => (
            <View
              style={{
                width: 44,
                height: 28,
                borderRadius: 14,
                backgroundColor: focused
                  ? isDark
                    ? 'rgba(139, 92, 246, 0.2)'
                    : '#f5f3ff'
                  : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Menu
                size={21}
                color={focused ? '#8b5cf6' : color}
                strokeWidth={focused ? 2.5 : 2}
              />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}