import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { cardShadow, useAppTheme } from '../../constants/theme';

export interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
  radius?: number;
  /** Sol tarafta ince renkli vurgu çizgisi */
  accent?: string;
  elevated?: boolean;
}

/** Temalı, yumuşak gölgeli standart kart */
export default function Card({
  children,
  style,
  onPress,
  padded = true,
  radius = 22,
  accent,
  elevated = true,
}: CardProps) {
  const { theme, isDark } = useAppTheme();
  const base: ViewStyle = {
    backgroundColor: theme.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    overflow: 'hidden',
    ...(elevated ? cardShadow(isDark) : {}),
  };

  const content = (
    <>
      {accent ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: accent }} /> : null}
      <View style={[{ padding: padded ? 16 : 0 }, accent ? { paddingLeft: padded ? 20 : 0 } : null]}>{children}</View>
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={[base, style]}>
        {content}
      </TouchableOpacity>
    );
  }
  return <View style={[base, style]}>{content}</View>;
}

export const cardStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
