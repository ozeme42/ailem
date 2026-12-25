import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useAppTheme } from '../../constants/theme';
import IconTile from './IconTile';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  /** Sağ tarafta gösterilecek aksiyon(lar) — buton veya özel düğüm */
  right?: React.ReactNode;
  /** Başlığın solunda gradyan ikon */
  icon?: React.ReactNode;
  iconColors?: [string, string];
  /** Başlık altında ekstra alan (arama, sekmeler vb.) */
  children?: React.ReactNode;
  /** Başlık boyutu — varsayılan 22 */
  titleSize?: number;
}

export default function ScreenHeader({
  title,
  subtitle,
  showBack = true,
  onBack,
  right,
  icon,
  iconColors = ['#6366f1', '#4f46e5'],
  children,
  titleSize = 21,
}: ScreenHeaderProps) {
  const router = useRouter();
  const { theme } = useAppTheme();

  const handleBack = () => {
    if (onBack) return onBack();
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: theme.bg }}>
      <View style={styles.row}>
        {showBack ? (
          <TouchableOpacity
            onPress={handleBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Geri dön"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.backBtn, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
          >
            <ChevronLeft size={22} color={theme.textPrimary} strokeWidth={2.4} />
          </TouchableOpacity>
        ) : null}

        {icon ? (
          <IconTile colors={iconColors} size={38}>
            {icon}
          </IconTile>
        ) : null}

        <View style={{ flex: 1, marginLeft: showBack || icon ? 4 : 0 }}>
          <Text
            numberOfLines={1}
            style={{ fontSize: titleSize, fontWeight: '800', letterSpacing: -0.5, color: theme.textPrimary }}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color: theme.textMuted, marginTop: 1 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {children ? <View style={styles.children}>{children}</View> : null}
    </SafeAreaView>
  );
}

export interface HeaderActionProps {
  onPress?: () => void;
  children: React.ReactNode;
  label?: string;
  tint?: string;
  /** 'solid' → renkli daire, 'soft' → açık zemin */
  variant?: 'soft' | 'solid';
  size?: number;
}

/** Başlık sağındaki yuvarlak aksiyon butonu (+, düzenle, sil vb.) */
export function HeaderAction({
  onPress,
  children,
  label,
  tint = '#6366f1',
  variant = 'soft',
  size = 38,
}: HeaderActionProps) {
  const { theme, isDark } = useAppTheme();
  const solid = variant === 'solid';
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: solid ? tint : isDark ? `${tint}26` : `${tint}18`,
        borderWidth: solid ? 0 : 1,
        borderColor: solid ? 'transparent' : `${tint}33`,
        shadowColor: tint,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: solid ? 0.3 : 0,
        shadowRadius: 8,
        elevation: solid ? 4 : 0,
      }}
    >
      {children}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  children: {
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
});
