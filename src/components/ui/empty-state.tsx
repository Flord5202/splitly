import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type EmptyStateProps = {
  icon?: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
};

export function EmptyState({
  icon = 'sparkles-outline',
  title,
  message,
  actionLabel,
  onAction,
  compact = false,
}: EmptyStateProps) {
  const { palette, styles } = useThemedStyles(createStyles);

  return (
    <View style={[styles.container, compact && styles.compact]}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={24} color={palette.inkSoft} />
      </View>
      <AppText variant="subheading" style={styles.center}>
        {title}
      </AppText>
      <AppText variant="small" color={palette.muted} style={styles.center}>
        {message}
      </AppText>
      {actionLabel && onAction ? (
        <PrimaryButton
          label={actionLabel}
          variant="lime"
          onPress={onAction}
          compact
          icon="add"
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    container: {
      paddingVertical: 34,
      paddingHorizontal: 24,
      alignItems: 'center',
      gap: 8,
      borderRadius: Radii.xl,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: palette.surfaceStrong,
      backgroundColor: palette.surfaceMuted,
    },
    compact: {
      paddingVertical: 22,
    },
    icon: {
      width: 50,
      height: 50,
      borderRadius: 18,
      backgroundColor: palette.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    center: {
      textAlign: 'center',
      maxWidth: 300,
    },
    action: {
      marginTop: 8,
    },
  });
