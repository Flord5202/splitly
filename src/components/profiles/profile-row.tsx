import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Profile, ProfileStats, displayUsername } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';
import { formatMoney, pluralize } from '@/lib/money';

type ProfileRowProps = {
  profile: Profile;
  stats: ProfileStats;
  isCurrent: boolean;
  onPress: () => void;
};

export function ProfileRow({ profile, stats, isCurrent, onPress }: ProfileRowProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const netColor =
    stats.net > 0.01 ? palette.green : stats.net < -0.01 ? palette.coral : palette.muted;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        isCurrent && styles.rowCurrent,
        pressed && { opacity: 0.7 },
      ]}>
      <Avatar
        name={profile.name}
        color={profile.color}
        avatarUri={profile.avatarUri}
        size={44}
      />

      <View style={styles.text}>
        <View style={styles.nameRow}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {profile.name}
          </AppText>
          {isCurrent ? (
            <View style={styles.mePill}>
              <AppText variant="caption" color={palette.ink}>
                вы
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="caption" color={palette.muted} numberOfLines={1}>
          {displayUsername(profile.username) || 'без username'} · {stats.tripCount}{' '}
          {pluralize(stats.tripCount, 'поездка', 'поездки', 'поездок')}
        </AppText>
      </View>

      <View style={styles.balance}>
        <AppText style={[styles.net, { color: netColor }]}>
          {formatMoney(stats.net, { sign: true })}
        </AppText>
        <AppText variant="caption" color={palette.muted}>
          {stats.net > 0.01 ? 'должны вам' : stats.net < -0.01 ? 'вы должны' : 'в расчёте'}
        </AppText>
      </View>

      <Ionicons name="chevron-forward" size={15} color={palette.surfaceStrong} />
    </Pressable>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: palette.surface,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: palette.line,
    padding: 13,
    shadowColor: '#1A211C',
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  rowCurrent: {
    borderColor: palette.limeDeep,
    backgroundColor: palette.limeSoft,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mePill: {
    backgroundColor: palette.lime,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  balance: {
    alignItems: 'flex-end',
    gap: 1,
  },
  net: {
    fontFamily: Fonts.bold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
});
