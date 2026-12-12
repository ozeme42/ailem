import { useColorScheme } from 'nativewind';

export const BrandColors = {
  primary: '#6366f1', // Indigo 500
  primaryDark: '#4f46e5', // Indigo 600
  primaryLight: 'rgba(99, 102, 241, 0.1)',
  primaryBorder: 'rgba(99, 102, 241, 0.25)',
  primaryGradient: ['#4f46e5', '#7c3aed'] as [string, string],
  primaryGradientSoft: ['#6366f1', '#8b5cf6'] as [string, string],
};

export const SemanticColors = {
  success: '#10b981', // Emerald
  successLight: 'rgba(16, 185, 129, 0.1)',
  successBorder: 'rgba(16, 185, 129, 0.25)',
  danger: '#ef4444', // Red
  dangerLight: 'rgba(239, 68, 68, 0.1)',
  dangerBorder: 'rgba(239, 68, 68, 0.25)',
  warning: '#f59e0b', // Amber
  warningLight: 'rgba(245, 158, 11, 0.1)',
  warningBorder: 'rgba(245, 158, 11, 0.25)',
  info: '#0ea5e9', // Sky
  infoLight: 'rgba(14, 165, 233, 0.1)',
  infoBorder: 'rgba(14, 165, 233, 0.25)',
  purple: '#8b5cf6',
  pink: '#ec4899',
};

export const LightTheme = {
  isDark: false,
  bg: '#f8fafc', // Clean slate 50
  card: '#ffffff',
  cardSubtle: '#f1f5f9',
  cardBorder: '#e2e8f0',
  cardBorderSubtle: '#f1f5f9',
  textPrimary: '#0f172a', // Slate 900
  textSecondary: '#475569', // Slate 600
  textMuted: '#94a3b8', // Slate 400
  headerBg: '#ffffff',
  headerBorder: '#e2e8f0',
  inputBg: '#ffffff',
  inputBorder: '#cbd5e1',
  tabBarBg: 'rgba(248, 250, 252, 0.92)',
  tabBarBorder: 'rgba(0, 0, 0, 0.06)',
  pillBg: '#f1f5f9',
  pillBorder: '#e2e8f0',
  grad: BrandColors.primaryGradient,
  brand: BrandColors,
  semantic: SemanticColors,
};

export const DarkTheme = {
  isDark: true,
  bg: '#090d16', // Deep OLED Slate
  card: '#131926', // Elevated dark surface
  cardSubtle: '#1c2438',
  cardBorder: 'rgba(255, 255, 255, 0.08)',
  cardBorderSubtle: 'rgba(255, 255, 255, 0.04)',
  textPrimary: '#f8fafc', // Slate 50
  textSecondary: '#cbd5e1', // Slate 300
  textMuted: '#64748b', // Slate 500
  headerBg: '#0d131f',
  headerBorder: 'rgba(255, 255, 255, 0.08)',
  inputBg: '#131926',
  inputBorder: 'rgba(255, 255, 255, 0.12)',
  tabBarBg: 'rgba(13, 19, 31, 0.92)',
  tabBarBorder: 'rgba(255, 255, 255, 0.08)',
  pillBg: 'rgba(255, 255, 255, 0.06)',
  pillBorder: 'rgba(255, 255, 255, 0.08)',
  grad: BrandColors.primaryGradient,
  brand: BrandColors,
  semantic: SemanticColors,
};

export type AppTheme = typeof LightTheme;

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
  LightTheme,
  DarkTheme,
  useAppTheme,
};