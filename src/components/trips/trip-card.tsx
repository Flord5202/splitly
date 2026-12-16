import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { AvatarStack } from '@/components/ui/avatar';
import { Fonts, Radii, avatarColor, type PaletteType } from '@/constants/theme';
import { Profile, Trip, TripDetails } from '@/data/storage';
import { computeBalances, tripTotal } from '@/lib/debts';
import { formatMoney, pluralize } from '@/lib/money';
import { getTripTheme } from '@/lib/trip-themes';
import { useThemedStyles, useTheme } from '@/theme/theme-provider';

type TripCardProps = {
  trip: Trip;
  details?: TripDetails;
  profiles: Profile[];
  currentProfileId?: string;
  onPress: () => void;
  onMenu: () => void;
};

export function TripCard({
  trip,
  details,
  profiles,
  currentProfileId,
  onPress,
  onMenu,
}: TripCardProps) {
  const { palette } = useTheme();
  const { styles } = useThemedStyles(createStyles);
  const theme = getTripTheme(trip.id);
  const total = tripTotal(details);
  const participantIds = details?.participants ?? [];
  const expensesCount = details?.expenses.length ?? 0;
  const balances = computeBalances(participantIds, details?.expenses ?? []);
  const me = currentProfileId
    ? balances.find((balance) => balance.id === currentProfileId)
    : undefined;

  const people = participantIds.map((id) => {
    const profile = profiles.find((item) => item.id === id);
    const name = profile?.name ?? 'Участник';
    return {
      name,
      color: profile?.color ?? avatarColor(name),
      avatarUri: profile?.avatarUri,
    };
  });

  const net = me?.net ?? 0;
  const netColor = net > 0.01 ? theme.accent : net < -0.01 ? '#FFAD98' : 'rgba(255,255,255,0.45)';
  const netLabel =
    net > 0.01
      ? `${formatMoney(net)} вам`
      : net < -0.01
        ? `${formatMoney(net)} долг`
        : 'Всё в расчёте';

  return (
    <View style={styles.shell}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}>
        <LinearGradient
          colors={theme.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}>
          <View style={[styles.glow, { backgroundColor: theme.softAccent }]} />
          <View style={styles.ring} />
          <View style={styles.ringSmall} />

          <View style={styles.topRow}>
            <View style={styles.topLeft}>
              <View style={styles.destination}>
                <AppText style={styles.emoji}>{trip.emoji || '🧳'}</AppText>
                <AppText
                  style={{
                    fontFamily: Fonts.semibold,
                    fontSize: 12,
                    color: 'rgba(255,255,255,0.78)',
                  }}>
                  {trip.destination || 'Поездка'}
                </AppText>
              </View>
              {trip.status === 'completed' ? (
                <View style={styles.archived}>
                  <Ionicons name="archive" size={11} color={palette.onAccent} />
                  <AppText variant="caption" color={palette.onAccent}>
                    архив
                  </AppText>
                </View>
              ) : null}
            </View>

            <Pressable
              onPress={onMenu}
              hitSlop={10}
              style={({ pressed }) => [styles.menu, pressed && { opacity: 0.6 }]}
              accessibilityLabel="Действия с поездкой">
              <Ionicons name="ellipsis-horizontal" size={18} color="rgba(255,255,255,0.8)" />
            </Pressable>
          </View>

          <AppText style={styles.name} numberOfLines={2}>
            {trip.name}
          </AppText>

          <View style={styles.bottomRow}>
            <View>
              <AppText style={styles.totalLabel}>Всего</AppText>
              <AppText style={styles.total}>{formatMoney(total)}</AppText>
              <AppText style={styles.meta}>
                {expensesCount}{' '}
                {pluralize(expensesCount, 'трата', 'траты', 'трат')} · {participantIds.length}{' '}
                {pluralize(participantIds.length, 'человек', 'человека', 'человек')}
              </AppText>
            </View>

            <View style={styles.peopleBlock}>
              <AvatarStack
                people={people}
                size={28}
                max={3}
                ringColor={theme.gradient[1]}
                extraColor="rgba(255,255,255,0.16)"
                extraTextColor="rgba(255,255,255,0.8)"
              />
              <View style={styles.netRow}>
                <View style={[styles.netDot, { backgroundColor: netColor }]} />
                <AppText
                  style={{
                    fontFamily: Fonts.semibold,
                    fontSize: 11.5,
                    color: netColor,
                  }}>
                  {netLabel}
                </AppText>
              </View>
            </View>
          </View>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    shell: {
      borderRadius: Radii.xl,
      shadowColor: '#1A211C',
      shadowOpacity: 0.16,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 12 },
      elevation: 5,
    },
    pressable: {
      borderRadius: Radii.xl,
      overflow: 'hidden',
    },
    pressed: {
      opacity: 0.94,
    },
    card: {
      padding: 20,
      minHeight: 208,
      justifyContent: 'space-between',
      overflow: 'hidden',
    },
    glow: {
      position: 'absolute',
      width: 170,
      height: 170,
      borderRadius: 85,
      right: -45,
      top: 18,
    },
    ring: {
      position: 'absolute',
      width: 230,
      height: 230,
      borderRadius: 115,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.09)',
      right: -78,
      bottom: -92,
    },
    ringSmall: {
      position: 'absolute',
      width: 118,
      height: 118,
      borderRadius: 59,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',
      right: 24,
      bottom: -46,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    topLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      flexShrink: 1,
    },
    destination: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: 'rgba(255,255,255,0.09)',
      borderRadius: Radii.pill,
      paddingVertical: 6,
      paddingLeft: 8,
      paddingRight: 12,
    },
    emoji: {
      fontSize: 15,
      lineHeight: 19,
    },
    archived: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: palette.lime,
      borderRadius: Radii.pill,
      paddingHorizontal: 7,
      paddingVertical: 4,
    },
    menu: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: 'rgba(255,255,255,0.09)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: {
      fontFamily: Fonts.extrabold,
      fontSize: 30,
      lineHeight: 34,
      letterSpacing: -1.1,
      color: palette.white,
      marginTop: 18,
      maxWidth: '82%',
    },
    bottomRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: 12,
      marginTop: 22,
      paddingTop: 15,
      borderTopWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.1)',
    },
    totalLabel: {
      fontFamily: Fonts.bold,
      fontSize: 9.5,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      color: 'rgba(255,255,255,0.45)',
      marginBottom: 2,
    },
    total: {
      fontFamily: Fonts.extrabold,
      fontSize: 27,
      lineHeight: 32,
      letterSpacing: -1,
      color: palette.white,
      fontVariant: ['tabular-nums'],
    },
    meta: {
      fontFamily: Fonts.medium,
      fontSize: 11.5,
      lineHeight: 16,
      color: 'rgba(255,255,255,0.5)',
      marginTop: 2,
    },
    peopleBlock: {
      alignItems: 'flex-end',
      gap: 8,
      paddingBottom: 2,
    },
    netRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    netDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
    },
  });
