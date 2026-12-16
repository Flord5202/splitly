import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Fonts, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type SectionHeaderProps = {
  title: string;
  count?: number | string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: React.ComponentProps<typeof Ionicons>['name'];
};

export function SectionHeader({
  title,
  count,
  actionLabel,
  onAction,
  actionIcon = 'add',
}: SectionHeaderProps) {
  const { palette, styles } = useThemedStyles(createStyles);

  return (
    <View style={styles.row}>
      <View style={styles.titleRow}>
        <AppText variant="subheading">{title}</AppText>
        {count !== undefined ? (
          <View style={styles.count}>
            <AppText
              style={{
                fontFamily: Fonts.bold,
                fontSize: 11,
                color: palette.inkSoft,
              }}>
              {count}
            </AppText>
          </View>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
          <Ionicons name={actionIcon} size={14} color={palette.ink} />
          <AppText variant="smallStrong">{actionLabel}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    count: {
      minWidth: 26,
      height: 22,
      paddingHorizontal: 7,
      borderRadius: 11,
      backgroundColor: palette.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      height: 34,
      paddingHorizontal: 13,
      borderRadius: 17,
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.line,
    },
  });
