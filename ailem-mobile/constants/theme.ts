import { useColorScheme } from 'nativewind';

/**
 * Ailem tasarım sistemi — mobil + web aynı renk dili.
 * Tüm ekranlar bu token'ları kullanarak açık/koyu temada tutarlı görünür.
 */
export const BrandColors = {
  primary: '#6366f1', // Indigo 500
  primaryDark: '#4f46e5', // Indigo 600
  primaryLight: 'rgba(99, 102, 241, 0.12)',
  primaryBorder: 'rgba(99, 102, 241, 0.24)',
  primaryGradient: ['#4f46e5', '#7c3aed'] as [string, string],
  primaryGradientSoft: ['#6366f1', '#8b5cf6'] as [string, string],
  accent: '#f59e0b',
  accentGradient: ['#f59e0b', '#f97316'] as [string, string],
};

export const SemanticColors = {
  success: '#10b981', // Emerald
  successLight: 'rgba(16, 185, 129, 0.12)',
  successBorder: 'rgba(16, 185, 129, 0.25)',
  danger: '#ef4444', // Red
  dangerLight: 'rgba(239, 68, 68, 0.12)',
  dangerBorder: 'rgba(239, 68, 68, 0.25)',
  warning: '#f59e0b', // Amber
  warningLight: 'rgba(245, 158, 11, 0.12)',
  warningBorder: 'rgba(245, 158, 11, 0.25)',
  info: '#0ea5e9', // Sky
  infoLight: 'rgba(14, 165, 233, 0.12)',
  infoBorder: 'rgba(14, 165, 233, 0.25)',
  purple: '#8b5cf6',
  pink: '#ec4899',
  teal: '#14b8a6',
  orange: '#f97316',
};

/** Özellik ikonları için ortak gradyan paleti */
export const FeatureGradients = {
  indigo: ['#6366f1', '#4f46e5'] as [string, string],
  violet: ['#8b5cf6', '#7c3aed'] as [string, string],
  amber: ['#f59e0b', '#d97706'] as [string, string],
  orange: ['#fb923c', '#ea580c'] as [string, string],
  emerald: ['#10b981', '#059669'] as [string, string],
  teal: ['#14b8a6', '#0d9488'] as [string, string],
  sky: ['#0ea5e9', '#0284c7'] as [string, string],
  cyan: ['#06b6d4', '#0891b2'] as [string, string],
  rose: ['#f43f5e', '#e11d48'] as [string, string],
  pink: ['#ec4899', '#db2777'] as [string, string],
  red: ['#ef4444', '#dc2626'] as [string, string],
  slate: ['#64748b', '#475569'] as [string, string],
};

export const LightTheme = {
  isDark: false,
  bg: '#f5f6fb',
  bgElevated: '#ffffff',
  card: '#ffffff',
  cardSubtle: '#f1f5f9',
  cardBorder: '#e5e8f0',
  cardBorderSubtle: '#eef1f6',
  textPrimary: '#0f172a', // Slate 900
  textSecondary: '#475569', // Slate 600
  textMuted: '#8893a8', // Slate 400-500 arası, erişilebilir kontrast
  textInverse: '#ffffff',
  headerBg: 'rgba(245, 246, 251, 0.96)',
  headerBorder: '#e5e8f0',
  inputBg: '#ffffff',
  inputBorder: '#dbe1ec',
  tabBarBg: '#ffffff',
  tabBarBorder: 'rgba(15, 23, 42, 0.07)',
  pillBg: '#f1f5f9',
  pillBorder: 'rgba(15, 23, 42, 0.06)',
  overlay: 'rgba(15, 23, 42, 0.45)',
  divider: 'rgba(15, 23, 42, 0.06)',
  grad: BrandColors.primaryGradient,
  brand: BrandColors,
  semantic: SemanticColors,
};

export const DarkTheme = {
  isDark: true,
  bg: '#090d16', // Deep OLED Slate
  bgElevated: '#0e1422',
  card: '#131a2a', // Elevated dark surface
  cardSubtle: '#1b2437',
  cardBorder: 'rgba(255, 255, 255, 0.08)',
  cardBorderSubtle: 'rgba(255, 255, 255, 0.05)',
  textPrimary: '#f8fafc', // Slate 50
  textSecondary: '#cbd5e1', // Slate 300
  textMuted: '#8494ad',
  textInverse: '#ffffff',
  headerBg: 'rgba(9, 13, 22, 0.96)',
  headerBorder: 'rgba(255, 255, 255, 0.06)',
  inputBg: '#131a2a',
  inputBorder: 'rgba(255, 255, 255, 0.1)',
  tabBarBg: '#111827',
  tabBarBorder: 'rgba(255, 255, 255, 0.08)',
  pillBg: 'rgba(255, 255, 255, 0.07)',
  pillBorder: 'rgba(255, 255, 255, 0.08)',
  overlay: 'rgba(0, 0, 0, 0.6)',
  divider: 'rgba(255, 255, 255, 0.06)',
  grad: BrandColors.primaryGradient,
  brand: BrandColors,
  semantic: SemanticColors,
};

export type AppTheme = typeof LightTheme;

/** Kart gölgesi — iOS/Android/Web için güvenli varsayılanlar */
export function cardShadow(isDark: boolean): any {
  return {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: isDark ? 0.28 : 0.06,
    shadowRadius: 12,
    elevation: isDark ? 0 : 2,
  };
}

/** Marka rengi gölgesi (gradyan butonlar için) */
export function brandShadow(color: string = BrandColors.primaryDark): any {
  return {
    shadowColor: color,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 5,
  };
}

export function useAppTheme(): { theme: AppTheme; isDark: boolean; colors: typeof BrandColors } {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? DarkTheme : LightTheme;
  return {
    theme,
    isDark,
    colors: BrandColors,
  };
}

export default {
  BrandColors,
  SemanticColors,
  FeatureGradients,
  LightTheme,
  DarkTheme,
  cardShadow,
  brandShadow,
  useAppTheme,
};
