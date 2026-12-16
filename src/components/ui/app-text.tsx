import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useTheme } from '@/theme/theme-provider';

export type AppTextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'smallStrong'
  | 'caption'
  | 'label'
  | 'money'
  | 'moneySmall'
  | 'moneyLarge';

export type AppTextProps = TextProps & {
  variant?: AppTextVariant;
  color?: string;
};

export function AppText({ variant = 'body', color, style, ...rest }: AppTextProps) {
  const { palette } = useTheme();
  return (
    <Text
      {...rest}
      style={[styles.base, styles[variant], { color: color ?? palette.ink }, style]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    lineHeight: 22,
  },
  display: {
    fontFamily: Fonts.extrabold,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.8,
  },
  title: {
    fontFamily: Fonts.extrabold,
    fontSize: 32,
    lineHeight: 37,
    letterSpacing: -1.3,
  },
  heading: {
    fontFamily: Fonts.bold,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.7,
  },
  subheading: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.4,
  },
  body: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyStrong: {
    fontFamily: Fonts.semibold,
    fontSize: 15,
    lineHeight: 22,
  },
  small: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  smallStrong: {
    fontFamily: Fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  caption: {
    fontFamily: Fonts.semibold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.1,
  },
  label: {
    fontFamily: Fonts.bold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  money: {
    fontFamily: Fonts.extrabold,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1.4,
    fontVariant: ['tabular-nums'],
  },
  moneySmall: {
    fontFamily: Fonts.extrabold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  moneyLarge: {
    fontFamily: Fonts.extrabold,
    fontSize: 48,
    lineHeight: 52,
    letterSpacing: -2.2,
    fontVariant: ['tabular-nums'],
  },
});
