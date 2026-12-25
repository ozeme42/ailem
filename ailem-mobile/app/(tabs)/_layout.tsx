import { Tabs, Redirect } from 'expo-router';
import { Home, ShoppingCart, BookOpen, Menu } from 'lucide-react-native';
import { View, Platform, NativeModules, type ColorValue } from 'react-native';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/auth-context';
import { useAppTheme } from '../../constants/theme';

interface TabIconProps {
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  color: ColorValue | null;
  focused: boolean;
  tint: string;
  isDark: boolean;
}

function TabIcon({ icon: Icon, color, focused, tint, isDark }: TabIconProps) {
  const iconColor = focused ? tint : typeof color === 'string' ? color : tint;
  return (
    <View
      style={{
        width: 46,
        height: 28,
        borderRadius: 14,
        backgroundColor: focused ? `${tint}${isDark ? '33' : '1f'}` : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={21} color={iconColor} strokeWidth={focused ? 2.5 : 2} />
    </View>
  );
}

export default function TabLayout() {
  const { user, familyId, loading } = useAuth();
  const { theme, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (Platform.OS === 'android' && typeof NativeModules.WidgetModule?.setSystemBarsTheme === 'function') {
      NativeModules.WidgetModule.setSystemBarsTheme(isDark);
    }
  }, [isDark]);

  if (!loading && !user) {
    return <Redirect href="/login" />;
  }
  if (!loading && user && !familyId) {
    return <Redirect href="/join-family" />;
  }

  // Balanced spacing above Android 3-button / gesture nav bar and iOS home indicator
  const navInset = insets.bottom > 0 ? insets.bottom : Platform.OS === 'ios' ? 20 : 10;
  const extraCushion = insets.bottom > 0 ? 8 : 2;
  const bottomPadding = navInset + extraCushion;
  const tabHeight = 60 + bottomPadding;

  const inactiveColor = isDark ? '#8494ad' : '#64748b';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        lazy: true,
        freezeOnBlur: true,
        tabBarShowLabel: true,
        tabBarActiveTintColor: theme.brand.primary,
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
          backgroundColor: theme.tabBarBg,
          borderTopWidth: 1,
          borderTopColor: theme.tabBarBorder,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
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
          tabBarIcon: (props) => (
            <TabIcon icon={Home} tint="#6366f1" isDark={isDark} {...props} />
          ),
        }}
      />

      {/* 2. ALIŞVERİŞ */}
      <Tabs.Screen
        name="shopping"
        options={{
          title: 'Alışveriş',
          tabBarIcon: (props) => (
            <TabIcon icon={ShoppingCart} tint="#10b981" isDark={isDark} {...props} />
          ),
        }}
      />

      {/* 3. KİTAPLIK */}
      <Tabs.Screen
        name="library"
        options={{
          title: 'Kitaplık',
          tabBarIcon: (props) => (
            <TabIcon icon={BookOpen} tint="#f59e0b" isDark={isDark} {...props} />
          ),
        }}
      />

      {/* 4. MENÜ */}
      <Tabs.Screen
        name="more"
        options={{
          title: 'Menü',
          tabBarIcon: (props) => (
            <TabIcon icon={Menu} tint="#8b5cf6" isDark={isDark} {...props} />
          ),
        }}
      />
    </Tabs>
  );
}
