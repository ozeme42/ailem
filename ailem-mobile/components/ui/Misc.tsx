import React from 'react';
import {
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../../constants/theme';

/* ─────────────────────────── Badge ─────────────────────────── */

export interface BadgeProps {
  label: string | number;
  color?: string;
  bg?: string;
  icon?: React.ReactNode;
}

export function Badge({ label, color, bg, icon }: BadgeProps) {
  const { theme, colors } = useAppTheme();
  const tint = color || colors.primary;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 3,
        backgroundColor: bg || `${tint}1f`,
      }}
    >
      {icon}
      <Text style={{ fontSize: 11, fontWeight: '800', color: tint }}>{label}</Text>
    </View>
  );
}

/* ─────────────────────────── SectionHeader ─────────────────────────── */

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconColors?: [string, string];
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function SectionHeader({ title, subtitle, icon, iconColors, actionLabel, onAction, style }: SectionHeaderProps) {
  const { theme, colors } = useAppTheme();
  const [c1, c2] = iconColors || ['#6366f1', '#4f46e5'];
  return (
    <View style={[styles.sectionRow, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
        {icon ? (
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 11,
              backgroundColor: `${c1}1f`,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 10,
            }}
          >
            {icon}
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: theme.textPrimary, letterSpacing: -0.2 }}>{title}</Text>
          {subtitle ? (
            <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted, marginTop: 1 }}>{subtitle}</Text>
          ) : null}
        </View>
      </View>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} activeOpacity={0.7} style={{ paddingHorizontal: 10, paddingVertical: 6 }}>
          <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.primary }}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/* ─────────────────────────── ProgressBar ─────────────────────────── */

export interface ProgressBarProps {
  value: number; // 0-100
  color?: string;
  trackColor?: string;
  height?: number;
}

export function ProgressBar({ value, color, trackColor, height = 7 }: ProgressBarProps) {
  const { theme, colors } = useAppTheme();
  const pct = Math.max(0, Math.min(100, value || 0));
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: trackColor || (theme.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.07)'),
        overflow: 'hidden',
      }}
    >
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: height / 2, backgroundColor: color || colors.primary }} />
    </View>
  );
}

/* ─────────────────────────── EmptyState ─────────────────────────── */

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  accent?: string;
  action?: React.ReactNode;
  compact?: boolean;
}

export function EmptyState({ icon, title, description, accent = '#6366f1', action, compact = false }: EmptyStateProps) {
  const { theme, isDark } = useAppTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        paddingVertical: compact ? 24 : 36,
        paddingHorizontal: 24,
        backgroundColor: theme.card,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: theme.cardBorder,
      }}
    >
      <View
        style={{
          width: compact ? 52 : 64,
          height: compact ? 52 : 64,
          borderRadius: compact ? 18 : 22,
          backgroundColor: isDark ? `${accent}26` : `${accent}16`,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 14,
        }}
      >
        {icon}
      </View>
      <Text style={{ fontSize: 16, fontWeight: '800', color: theme.textPrimary, textAlign: 'center' }}>{title}</Text>
      {description ? (
        <Text style={{ fontSize: 13, fontWeight: '500', color: theme.textMuted, textAlign: 'center', marginTop: 6, lineHeight: 19 }}>
          {description}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: 16, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

/* ─────────────────────────── SegmentedControl ─────────────────────────── */

export interface SegmentOption<T extends string> {
  key: T;
  label: string;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accent?: string;
  scrollable?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accent,
  scrollable = false,
  style,
}: SegmentedControlProps<T>) {
  const { theme, isDark, colors } = useAppTheme();
  const tint = accent || colors.primary;
  const containerStyle: ViewStyle = {
    flexDirection: 'row',
    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#e9ecf5',
    borderRadius: 16,
    padding: 4,
    gap: 3,
  };
  const content = options.map((opt) => {
    const active = opt.key === value;
    return (
      <TouchableOpacity
        key={opt.key}
        activeOpacity={0.8}
        onPress={() => onChange(opt.key)}
        style={{
          flex: scrollable ? undefined : 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
          paddingVertical: 9,
          paddingHorizontal: scrollable ? 14 : 6,
          borderRadius: 12,
          backgroundColor: active ? theme.card : 'transparent',
          shadowColor: '#0f172a',
          shadowOpacity: active ? (isDark ? 0.4 : 0.08) : 0,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: active && !isDark ? 2 : 0,
        }}
      >
        {opt.icon}
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12.5,
            fontWeight: '800',
            color: active ? tint : theme.textMuted,
          }}
        >
          {opt.label}
        </Text>
      </TouchableOpacity>
    );
  });

  if (scrollable) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[containerStyle, style]}>
        {content}
      </ScrollView>
    );
  }
  return <View style={[containerStyle, style]}>{content}</View>;
}

/* ─────────────────────────── Chip ─────────────────────────── */

export interface ChipProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  color?: string;
  emoji?: string;
  style?: StyleProp<ViewStyle>;
}

export function Chip({ label, active = false, onPress, onLongPress, color, emoji, style }: ChipProps) {
  const { theme, isDark, colors } = useAppTheme();
  const tint = color || colors.primary;
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: 999,
          backgroundColor: active ? tint : theme.card,
          borderWidth: 1,
          borderColor: active ? tint : theme.cardBorder,
        },
        style,
      ]}
    >
      {emoji ? <Text style={{ fontSize: 13 }}>{emoji}</Text> : null}
      <Text
        numberOfLines={1}
        style={{
          fontSize: 12.5,
          fontWeight: '800',
          color: active ? '#ffffff' : isDark ? theme.textSecondary : theme.textPrimary,
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
});
