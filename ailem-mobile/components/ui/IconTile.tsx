import React from 'react';
import { ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export interface IconTileProps {
  colors: [string, string];
  children: React.ReactNode;
  size?: number;
  radius?: number;
  style?: ViewStyle;
}

/** Gradyan arka planlı ikon kutucuğu — tüm ekranlarda ortak kullanılır */
export default function IconTile({ colors, children, size = 40, radius, style }: IconTileProps) {
  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius ?? size * 0.32,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {children}
    </LinearGradient>
  );
}
