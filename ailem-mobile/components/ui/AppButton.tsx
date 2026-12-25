import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { brandShadow, useAppTheme } from '../../constants/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps {
  title: string;
  onPress?: () => void;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Yüklüyken gösterilecek metin (ör. "Kaydediliyor...") */
  loadingTitle?: string;
  accessibilityLabel?: string;
}

const HEIGHTS: Record<ButtonSize, number> = { sm: 38, md: 48, lg: 54 };
const FONT_SIZES: Record<ButtonSize, number> = { sm: 13, md: 15, lg: 16 };

/** Gradyan birincil buton + ikincil varyantlar */
export default function AppButton({
  title,
  onPress,
  icon,
  rightIcon,
  loading = false,
  disabled = false,
  variant = 'primary',
  size = 'md',
  fullWidth = true,
  style,
  loadingTitle,
  accessibilityLabel,
}: AppButtonProps) {
  const { theme, isDark, colors } = useAppTheme();
  const isDisabled = disabled || loading;
  const height = HEIGHTS[size];
  const fontSize = FONT_SIZES[size];
  const label = loading && loadingTitle ? loadingTitle : title;

  const inner = (
    <View style={styles.inner}>
      {loading ? (
        <ActivityIndicator size="small" color={variant === 'primary' || variant === 'danger' ? '#fff' : colors.primary} />
      ) : (
        icon
      )}
      <Text
        numberOfLines={1}
        style={{
          fontSize,
          fontWeight: '800',
          letterSpacing: -0.2,
          color:
            variant === 'primary' || variant === 'danger'
              ? '#ffffff'
              : variant === 'soft' || variant === 'ghost'
                ? colors.primary
                : theme.textPrimary,
        }}
      >
        {label}
      </Text>
      {!loading && rightIcon ? rightIcon : null}
    </View>
  );

  const containerStyle: StyleProp<ViewStyle> = [
    {
      height,
      borderRadius: 16,
      paddingHorizontal: size === 'sm' ? 14 : 20,
      alignSelf: fullWidth ? 'stretch' : 'flex-start',
      opacity: isDisabled ? 0.55 : 1,
      overflow: 'hidden',
    },
    style,
  ];

  if (variant === 'primary' || variant === 'danger') {
    const grad: [string, string] = variant === 'danger' ? ['#ef4444', '#dc2626'] : colors.primaryGradient;
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        style={[containerStyle, brandShadow(variant === 'danger' ? '#dc2626' : '#4f46e5')]}
      >
        <LinearGradient colors={grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradient}>
          {inner}
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      style={[
        containerStyle,
        {
          backgroundColor:
            variant === 'soft'
              ? isDark
                ? 'rgba(99,102,241,0.18)'
                : 'rgba(99,102,241,0.1)'
              : variant === 'secondary'
                ? theme.card
                : 'transparent',
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: theme.cardBorder,
        },
      ]}
    >
      {inner}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  inner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
