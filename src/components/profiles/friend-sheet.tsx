import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Profile, ProfileStats, displayUsername } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Sheet } from '@/components/ui/sheet';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { formatMoney, pluralize } from '@/lib/money';
import { getTripTheme } from '@/lib/trip-themes';
import { useThemedStyles } from '@/theme/theme-provider';
import type { ProfileTripSummary } from '@/components/profiles/profile-form-sheet';

type FriendSheetProps = {
  friend: Profile | null;
  stats: ProfileStats;
  trips: ProfileTripSummary[];
  onClose: () => void;
  onOpenTrip: (tripId: string) => void;
  onRemove: () => void;
};

export function FriendSheet({
  friend,
  stats,
  trips,
  onClose,
  onOpenTrip,
  onRemove,
}: FriendSheetProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const netColor =
    stats.net > 0.01 ? palette.green : stats.net < -0.01 ? palette.coral : palette.muted;

  return (
    <Sheet
      visible={friend !== null}
      onClose={onClose}
      title={friend?.name ?? 'Друг'}
      subtitle={displayUsername(friend?.username) || 'Профиль друга'}
      footer={
        <PrimaryButton
          label="Убрать из друзей"
          icon="person-remove-outline"
          variant="coral"
          onPress={onRemove}
        />
      }>
      {friend ? (
        <>
          <View style={styles.preview}>
            <Avatar
              name={friend.name}
              color={friend.color}
              avatarUri={friend.avatarUri}
              size={68}
              ringColor={palette.surfaceStrong}
            />
            <View style={styles.previewText}>
              <AppText variant="subheading">{friend.name}</AppText>
              <AppText variant="small" color={palette.muted}>
                {displayUsername(friend.username)}
                {friend.email ? ` · ${friend.email}` : ''}
              </AppText>
              <View style={styles.friendPill}>
                <Ionicons name="people" size={11} color={palette.green} />
                <AppText variant="caption" color={palette.green}>
                  друг
                </AppText>
              </View>
            </View>
          </View>

          <View style={styles.stats}>
            <View style={styles.stat}>
              <AppText variant="caption" color={palette.muted}>
                Поездок
              </AppText>
              <AppText style={styles.statValue}>{stats.tripCount}</AppText>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <AppText variant="caption" color={palette.muted}>
                Оплатил
              </AppText>
              <AppText style={styles.statValue} numberOfLines={1}>
                {formatMoney(stats.paid)}
              </AppText>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <AppText variant="caption" color={palette.muted}>
                Баланс
              </AppText>
              <AppText style={[styles.statValue, { color: netColor }]} numberOfLines={1}>
                {formatMoney(stats.net, { sign: true })}
              </AppText>
            </View>
          </View>

          <View style={styles.tripsBlock}>
            <AppText variant="label" color={palette.muted}>
              Общие поездки
            </AppText>
            {trips.length === 0 ? (
              <AppText variant="small" color={palette.muted}>
                Пока нет общих поездок. Добавьте {friend.name} в новую поездку.
              </AppText>
            ) : (
              <View style={styles.tripList}>
                {trips.map((trip) => {
                  const theme = getTripTheme(trip.id);
                  return (
                    <Pressable
                      key={trip.id}
                      onPress={() => onOpenTrip(trip.id)}
                      style={({ pressed }) => [styles.tripRow, pressed && { opacity: 0.7 }]}
                      accessibilityLabel={`Открыть поездку ${trip.name}`}>
                      <View style={[styles.tripEmoji, { backgroundColor: theme.softAccent }]}>
                        <AppText style={styles.tripEmojiText}>{trip.emoji || '🧳'}</AppText>
                      </View>
                      <View style={styles.tripText}>
                        <AppText variant="bodyStrong" numberOfLines={1}>
                          {trip.name}
                        </AppText>
                        <AppText variant="caption" color={palette.muted} numberOfLines={1}>
                          {trip.participants}{' '}
                          {pluralize(trip.participants, 'участник', 'участника', 'участников')}
                        </AppText>
                      </View>
                      <AppText style={styles.tripTotal}>{formatMoney(trip.total)}</AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.note}>
            <Ionicons name="information-circle-outline" size={16} color={palette.inkSoft} />
            <AppText variant="caption" color={palette.inkSoft} style={styles.noteText}>
              Если убрать друга, он останется в старых поездках и расчётах. Новые поездки
              придётся создавать без него.
            </AppText>
          </View>
        </>
      ) : null}
    </Sheet>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    preview: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      padding: 16,
    },
    previewText: {
      flex: 1,
      gap: 2,
    },
    friendPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      alignSelf: 'flex-start',
      backgroundColor: palette.greenSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
      marginTop: 3,
    },
    stats: {
      flexDirection: 'row',
      alignItems: 'stretch',
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      padding: 14,
    },
    stat: {
      flex: 1,
      gap: 3,
    },
    statDivider: {
      width: 1,
      backgroundColor: palette.line,
      marginHorizontal: 10,
    },
    statValue: {
      fontFamily: Fonts.bold,
      fontSize: 14,
      letterSpacing: -0.3,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
    tripsBlock: {
      gap: 9,
    },
    tripList: {
      gap: 6,
    },
    tripRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.md,
      paddingVertical: 8,
      paddingLeft: 8,
      paddingRight: 11,
    },
    tripEmoji: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tripEmojiText: {
      fontSize: 18,
      lineHeight: 23,
    },
    tripText: {
      flex: 1,
      gap: 1,
    },
    tripTotal: {
      fontFamily: Fonts.bold,
      fontSize: 12.5,
      letterSpacing: -0.2,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
    note: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    noteText: {
      flex: 1,
      lineHeight: 16,
    },
  });
