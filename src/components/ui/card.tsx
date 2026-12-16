import { StyleSheet, View, type ViewProps } from 'react-native';

import { Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type CardProps = ViewProps & {
  padded?: boolean;
  tone?: 'surface' | 'muted' | 'dark';
};

export function Card({ style, padded = true, tone = 'surface', ...rest }: CardProps) {
  const { styles } = useThemedStyles(createStyles);

  return (
    <View
      {...rest}
      style={[
        styles.card,
        tone === 'muted' && styles.muted,
        tone === 'dark' && styles.dark,
        padded && styles.padded,
        style,
      ]}
    />
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    card: {
      backgroundColor: palette.surface,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: palette.line,
      shadowColor: '#1A211C',
      shadowOpacity: 0.05,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 2,
    },
    muted: {
      backgroundColor: palette.surfaceMuted,
      borderColor: 'transparent',
      shadowOpacity: 0,
      elevation: 0,
    },
    dark: {
      backgroundColor: palette.forest,
      borderColor: 'transparent',
    },
    padded: {
      padding: 18,
    },
  });
