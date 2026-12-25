import React, { useState } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../../constants/theme';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  icon?: React.ReactNode;
  right?: React.ReactNode;
  error?: string;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: TextInputProps['style'];
}

/** Temalı, odaklanınca vurgulanan giriş alanı */
export default function TextField({
  label,
  icon,
  right,
  error,
  hint,
  containerStyle,
  inputStyle,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const { theme, isDark, colors } = useAppTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? '#ef4444' : focused ? colors.primary : theme.inputBorder;

  return (
    <View style={containerStyle}>
      {label ? (
        <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textSecondary, marginBottom: 7, marginLeft: 2 }}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.field,
          {
            backgroundColor: theme.inputBg,
            borderColor,
            borderWidth: focused || error ? 1.5 : 1,
            shadowColor: colors.primary,
            shadowOpacity: focused ? (isDark ? 0.25 : 0.12) : 0,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 2 },
          },
        ]}
      >
        {icon ? <View style={{ marginRight: 10 }}>{icon}</View> : null}
        <TextInput
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          placeholderTextColor={theme.textMuted}
          style={[{ flex: 1, fontSize: 15, fontWeight: '600', color: theme.textPrimary, paddingVertical: 0 }, inputStyle]}
        />
        {right ? <View style={{ marginLeft: 8 }}>{right}</View> : null}
      </View>
      {error ? (
        <Text style={{ fontSize: 12, fontWeight: '600', color: '#ef4444', marginTop: 6, marginLeft: 2 }}>{error}</Text>
      ) : hint ? (
        <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textMuted, marginTop: 6, marginLeft: 2 }}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
});
