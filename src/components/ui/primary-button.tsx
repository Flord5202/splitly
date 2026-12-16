import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Radii, type PaletteType } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/theme/theme-provider';

type Variant = 'dark' | 'lime' | 'light' | 'ghost' | 'coral';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  icon?: ComponentProps<typeof Ionicons>['name'];
  variant?: Variant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  trailing?: string;
};

const textColors = (
  palette: PaletteType,
  isDark: boolean,
): Record<Variant, string> => ({
  dark: isDark ? palette.onAccent : palette.white,
  lime: palette.onAccent,
  light: palette.ink,
  ghost: palette.inkSoft,
  coral: palette.coral,
});

const backgrounds = (
  palette: PaletteType,
  isDark: boolean,
): Record<Variant, string> => ({
  dark: isDark ? palette.lime : palette.forest,
  lime: palette.lime,
  light: palette.surface,
  ghost: 'transparent',
  coral: palette.coralSoft,
});

export function PrimaryButton({
  label,
  onPress,
  icon,
  variant = 'dark',
  disabled = false,
  style,
  compact = false,
  trailing,
}: PrimaryButtonProps) {
  const { isDark } = useTheme();
  const { palette, styles } = useThemedStyles(createStyles);
  const colors = textColors(palette, isDark);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        {
          backgroundColor: backgrounds(palette, isDark)[variant],
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
        variant === 'light' && styles.lightBorder,
        style,
      ]}>
      <View style={styles.labelRow}>
        {icon ? <Ionicons name={icon} size={compact ? 16 : 18} color={colors[variant]} /> : null}
        <AppText
          variant={compact ? 'smallStrong' : 'bodyStrong'}
          color={colors[variant]}
          style={compact ? undefined : styles.label}>
          {label}
        </AppText>
      </View>
      {trailing ? (
        <AppText variant="smallStrong" color={colors[variant]} style={{ opacity: 0.55 }}>
          {trailing}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    button: {
      height: 56,
      borderRadius: Radii.md,
      paddingHorizontal: 18,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    compact: {
      height: 40,
      borderRadius: Radii.pill,
      paddingHorizontal: 14,
    },
    lightBorder: {
      borderWidth: 1,
      borderColor: palette.line,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    label: {
      fontSize: 16,
    },
  });
