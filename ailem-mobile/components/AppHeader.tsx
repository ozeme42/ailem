import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useAppTheme } from '../constants/theme';

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  showBack?: boolean;
  rightAction?: React.ReactNode;
  rightActions?: React.ReactNode[];
  badge?: string | number;
  compact?: boolean;
  children?: React.ReactNode;
}

export default function AppHeader({
  title,
  subtitle,
  onBack,
  showBack = true,
  rightAction,
  rightActions,
  badge,
  compact = false,
  children,
}: AppHeaderProps) {
  const router = useRouter();
  const { theme, isDark } = useAppTheme();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.push('/(tabs)');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.headerBg, borderBottomColor: theme.headerBorder }]}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: 'transparent' }} />
      <View style={[styles.contentRow, { height: compact ? 48 : 54 }]}>
        {/* Sol: Geri Butonu */}
        <View style={styles.leftSlot}>
          {showBack ? (
            <TouchableOpacity
              onPress={handleBack}
              activeOpacity={0.7}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: theme.pillBg,
                  borderColor: theme.pillBorder,
                },
              ]}
            >
              <ChevronLeft size={22} color={theme.textSecondary} strokeWidth={2.2} />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 38 }} />
          )}
        </View>

        {/* Orta: Başlık & Alt Başlık */}
        <View style={styles.centerSlot}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Text
              numberOfLines={1}
              style={[
                styles.title,
                { color: theme.textPrimary, fontSize: compact ? 16 : 17 },
              ]}
            >
              {title}
            </Text>
            {badge !== undefined && badge !== null && (
              <View style={[styles.badge, { backgroundColor: theme.brand.primaryLight, borderColor: theme.brand.primaryBorder }]}>
                <Text style={[styles.badgeText, { color: theme.brand.primary }]}>{badge}</Text>
              </View>
            )}
          </View>
          {!!subtitle && (
            <Text
              numberOfLines={1}
              style={[
                styles.subtitle,
                { color: theme.textMuted },
              ]}
            >
              {subtitle}
            </Text>
          )}
        </View>

        {/* Sağ: Eylem Butonları */}
        <View style={styles.rightSlot}>
          {rightAction ? (
            rightAction
          ) : rightActions && rightActions.length > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {rightActions.map((action, idx) => (
                <React.Fragment key={idx}>{action}</React.Fragment>
              ))}
            </View>
          ) : (
            <View style={{ width: 38 }} />
          )}
        </View>
      </View>

      {/* Ekstra Alt Alan (Arama, Tablar vb.) */}
      {children && <View style={styles.childrenSlot}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    zIndex: 50,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  leftSlot: {
    width: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  rightSlot: {
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 1,
    textAlign: 'center',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  childrenSlot: {
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
});