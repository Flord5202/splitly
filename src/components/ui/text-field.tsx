import { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type TextFieldProps = TextInputProps & {
  label?: string;
  hint?: string;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

export function TextField({
  label,
  hint,
  error,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const { palette, styles } = useThemedStyles(createStyles);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <AppText variant="label" color={palette.muted} style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View
        style={[
          styles.inputShell,
          focused && styles.inputShellFocused,
          error ? styles.inputShellError : null,
        ]}>
        <TextInput
          {...rest}
          placeholderTextColor={palette.muted}
          style={[styles.input, style]}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
      </View>
      {error ? (
        <AppText variant="caption" color={palette.coral}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color={palette.muted}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    container: {
      gap: 7,
    },
    label: {
      marginLeft: 2,
    },
    inputShell: {
      height: 54,
      borderRadius: Radii.md,
      backgroundColor: palette.surfaceMuted,
      borderWidth: 1.5,
      borderColor: 'transparent',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    inputShellFocused: {
      borderColor: palette.ink,
      backgroundColor: palette.surface,
    },
    inputShellError: {
      borderColor: palette.coral,
    },
    input: {
      fontFamily: Fonts.medium,
      fontSize: 15,
      color: palette.ink,
      padding: 0,
    },
  });
