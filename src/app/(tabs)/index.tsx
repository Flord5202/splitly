import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Trip } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { SectionHeader } from '@/components/ui/section-header';
import { Screen } from '@/components/ui/screen';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { JoinTripSheet } from '@/components/trips/join-trip-sheet';
import { TripActionsSheet } from '@/components/trips/trip-actions-sheet';
import { TripCard } from '@/components/trips/trip-card';
import { TripFormSheet } from '@/components/trips/trip-form-sheet';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { computeBalances } from '@/lib/debts';
import { formatMoney } from '@/lib/money';
import { shareTripReport } from '@/lib/report';
import { useAppStore } from '@/store/app-store';
import { useThemedStyles } from '@/theme/theme-provider';

export default function TripsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const { palette, styles } = useThemedStyles(createStyles);
  const {
    trips,
    details,
    profiles,
    currentProfile,
    cloudMode,
    syncStatus,
    createTrip,
    updateTrip,
    deleteTrip,
    completeTrip,
    reopenTrip,
  } = useAppStore();

  const [joinVisible, setJoinVisible] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [actionsTrip, setActionsTrip] = useState<Trip | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Trip | null>(null);
  const [completeTarget, setCompleteTarget] = useState<Trip | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState('');

  const sortedTrips = useMemo(
    () =>
      [...trips].sort(
        (a, b) =>
          (a.status === 'completed' ? 1 : 0) - (b.status === 'completed' ? 1 : 0),
      ),
    [trips],
  );

  const overview = useMemo(() => {    let net = 0;
    let owedToMe = 0;
    let iOwe = 0;
    let total = 0;

    trips.forEach((trip) => {
      const tripDetails = details[trip.id];
      if (!tripDetails) return;
      total += tripDetails.expenses.reduce((sum, expense) => sum + expense.amount, 0);

      if (!currentProfile) return;
      const balances = computeBalances(tripDetails.participants, tripDetails.expenses);
      const mine = balances.find((balance) => balance.id === currentProfile.id);
      if (!mine) return;
      net += mine.net;
      if (mine.net > 0) owedToMe += mine.net;
      if (mine.net < 0) iOwe += -mine.net;
    });

    return { net, owedToMe, iOwe, total };
  }, [trips, details, currentProfile]);

  const openCreate = () => {
    setEditingTrip(null);
    setFormVisible(true);
  };

  const openEdit = (trip: Trip) => {
    setActionsTrip(null);
    setEditingTrip(trip);
    setFormVisible(true);
  };

  const handleSubmit = (values: { name: string; destination: string; emoji: string }) => {
    if (editingTrip) {
      updateTrip(editingTrip.id, values);
    } else {
      createTrip(values);
    }
    setFormVisible(false);
    setEditingTrip(null);
  };

  const openActions = (trip: Trip) => {
    setReportError('');
    setActionsTrip(trip);
  };

  const handleShareReport = async (trip: Trip) => {
    if (reportBusy) return;
    setReportBusy(true);
    setReportError('');
    const result = await shareTripReport({
      trip,
      details: details[trip.id] ?? { participants: [], expenses: [] },
      profiles,
      generatedBy: currentProfile,
    });
    setReportBusy(false);
    if (!result.ok) {
      if (Platform.OS === 'web') {
        setReportError(result.error);
      } else {
        Alert.alert('Не удалось открыть PDF', result.error);
      }
    }
  };

  const shareFromActions = () => {
    const trip = actionsTrip;
    if (!trip || reportBusy) return;
    if (Platform.OS === 'web') {
      // Keep the sheet open: the report window must be opened inside the tap
      // gesture, and any error stays visible in the sheet.
      void handleShareReport(trip);
      return;
    }
    // Close the sheet first so native share and print sheets present cleanly.
    setActionsTrip(null);
    setTimeout(() => {
      void handleShareReport(trip);
    }, 300);
  };

  return (
    <>
      <Screen tabBar>
        <View style={styles.topRow}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <View style={styles.brandDot} />
              <View style={styles.brandBar} />
            </View>
            <AppText style={styles.brandName}>splitly</AppText>
          </View>

          <Pressable
            onPress={() => router.push('/profile')}
            style={({ pressed }) => [styles.profileButton, pressed && { opacity: 0.75 }]}
            accessibilityLabel="Открыть профили">
            <Avatar
              name={currentProfile?.name ?? 'Гость'}
              color={currentProfile?.color}
              avatarUri={currentProfile?.avatarUri}
              size={42}
            />
            <View style={styles.onlineDot} />
          </Pressable>
        </View>

        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <AppText variant="title">Поездки</AppText>
            <View style={styles.countPill}>
              <AppText style={styles.countText}>{trips.length.toString().padStart(2, '0')}</AppText>
            </View>
          </View>
          <AppText variant="body" color={palette.muted} style={styles.subtitle}>
            Считаем, кто кому сколько — и закрываем долги в пару переводов.
          </AppText>
        </View>

        <LinearGradient
          colors={['#E5F994', '#D2EF63']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.balanceCard, compact && styles.balanceCardCompact]}>
          <View style={styles.balanceGlow} />
          <View style={styles.balanceMain}>
            <AppText variant="label" color="rgba(17,22,20,0.55)">
              {currentProfile ? `Баланс · ${currentProfile.name}` : 'Ваш баланс'}
            </AppText>
            <AppText variant="money" style={styles.balanceValue} numberOfLines={1}>
              {formatMoney(overview.net, { sign: true })}
            </AppText>
            <AppText variant="small" color="rgba(17,22,20,0.55)">
              по всем поездкам
            </AppText>
          </View>

          <View style={[styles.balanceSide, compact && styles.balanceSideCompact]}>
            <View>
              <AppText variant="caption" color="rgba(17,22,20,0.5)">
                Вам должны
              </AppText>
              <AppText style={styles.balanceSideValue}>{formatMoney(overview.owedToMe)}</AppText>
            </View>
            <View style={styles.balanceDivider} />
            <View>
              <AppText variant="caption" color="rgba(17,22,20,0.5)">
                Вы должны
              </AppText>
              <AppText style={styles.balanceSideValue}>{formatMoney(overview.iOwe)}</AppText>
            </View>
          </View>
        </LinearGradient>

        {cloudMode ? (
          <Pressable
            onPress={() => setJoinVisible(true)}
            accessibilityLabel="Присоединиться к поездке по коду"
            style={({ pressed }) => [styles.joinCard, pressed && { opacity: 0.75 }]}>
            <View style={styles.joinIcon}>
              <Ionicons name="enter-outline" size={19} color={palette.onAccent} />
            </View>
            <View style={styles.joinText}>
              <AppText variant="bodyStrong">Присоединиться по коду</AppText>
              <AppText variant="caption" color={palette.muted}>
                Есть код приглашения от друга? Введите его здесь
              </AppText>
            </View>
            <Ionicons name="arrow-forward" size={16} color={palette.muted} />
          </Pressable>
        ) : null}

        <View style={styles.section}>
          <SectionHeader
            title="Мои поездки"
            count={trips.length}
            actionLabel="Новая"
            onAction={openCreate}
          />

          {trips.length === 0 ? (
            <EmptyState
              icon="airplane-outline"
              title="Пора куда-нибудь собраться"
              message="Создайте поездку, добавьте друзей и траты — Splitly посчитает справедливый расчёт."
              actionLabel="Создать поездку"
              onAction={openCreate}
            />
          ) : (
            <View style={styles.tripList}>
              {sortedTrips.map((trip) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  details={details[trip.id]}
                  profiles={profiles}
                  currentProfileId={currentProfile?.id}
                  onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
                  onMenu={() => openActions(trip)}
                />
              ))}
            </View>
          )}
        </View>

        <View style={styles.footerNote}>
          <Ionicons
            name={
              !cloudMode
                ? 'shield-checkmark-outline'
                : syncStatus === 'synced'
                  ? 'cloud-done-outline'
                  : syncStatus === 'offline'
                    ? 'cloud-offline-outline'
                    : 'cloud-upload-outline'
            }
            size={14}
            color={palette.muted}
          />
          <AppText variant="caption" color={palette.muted}>
            {!cloudMode
              ? 'Все данные хранятся на этом устройстве'
              : syncStatus === 'synced'
                ? 'Синхронизировано между устройствами'
                : syncStatus === 'offline'
                  ? 'Нет связи — изменения сохранены на устройстве'
                  : 'Синхронизируем с облаком…'}
          </AppText>
        </View>
      </Screen>

      <JoinTripSheet
        visible={joinVisible}
        onClose={() => setJoinVisible(false)}
        onJoined={(tripId) => {
          setJoinVisible(false);
          router.push({ pathname: '/trip/[id]', params: { id: tripId } });
        }}
      />

      <TripFormSheet
        visible={formVisible}
        initial={editingTrip}
        onClose={() => {
          setFormVisible(false);
          setEditingTrip(null);
        }}
        onSubmit={handleSubmit}
      />

      <TripActionsSheet
        trip={actionsTrip}
        onClose={() => setActionsTrip(null)}
        onRename={() => actionsTrip && openEdit(actionsTrip)}
        onComplete={() => {
          setCompleteTarget(actionsTrip);
          setActionsTrip(null);
        }}
        onReopen={() => {
          if (actionsTrip) reopenTrip(actionsTrip.id);
          setActionsTrip(null);
        }}
        onShareReport={shareFromActions}
        onDelete={() => {
          setDeleteTarget(actionsTrip);
          setActionsTrip(null);
        }}
        reportBusy={reportBusy}
        reportError={reportError}
      />

      <ConfirmDialog
        visible={completeTarget !== null}
        title="Завершить поездку?"
        message={`«${completeTarget?.name ?? ''}» станет архивной: траты и участники зафиксируются. PDF-отчёт можно будет скачать в любой момент.`}
        confirmLabel="Завершить"
        cancelLabel="Отмена"
        destructive={false}
        onCancel={() => setCompleteTarget(null)}
        onConfirm={() => {
          if (completeTarget) completeTrip(completeTarget.id);
          setCompleteTarget(null);
        }}
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        title={
          deleteTarget &&
          cloudMode &&
          deleteTarget.ownerId &&
          deleteTarget.ownerId !== currentProfile?.id
            ? 'Покинуть поездку?'
            : 'Удалить поездку?'
        }
        message={
          deleteTarget &&
          cloudMode &&
          deleteTarget.ownerId &&
          deleteTarget.ownerId !== currentProfile?.id
            ? `«${deleteTarget.name}» и её траты останутся у остальных участников, а у вас поездка исчезнет из списка.`
            : `«${deleteTarget?.name ?? ''}» и все траты внутри будут удалены безвозвратно.`
        }
        confirmLabel={
          deleteTarget &&
          cloudMode &&
          deleteTarget.ownerId &&
          deleteTarget.ownerId !== currentProfile?.id
            ? 'Покинуть'
            : 'Удалить'
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteTrip(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: palette.forest,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: palette.lime,
    position: 'absolute',
    left: 7,
    top: 7,
  },
  brandBar: {
    width: 18,
    height: 5,
    borderRadius: 3,
    backgroundColor: palette.white,
    position: 'absolute',
    right: 5,
    bottom: 8,
    transform: [{ rotate: '-38deg' }],
  },
  brandName: {
    fontFamily: Fonts.extrabold,
    fontSize: 20,
    letterSpacing: -0.9,
    color: palette.ink,
  },
  profileButton: {
    borderRadius: 22,
  },
  onlineDot: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: palette.green,
    borderWidth: 2,
    borderColor: palette.canvas,
    right: -1,
    bottom: 1,
  },
  titleBlock: {
    gap: 8,
    marginBottom: 22,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  countPill: {
    height: 26,
    minWidth: 34,
    paddingHorizontal: 9,
    borderRadius: 13,
    backgroundColor: palette.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: palette.inkSoft,
  },
  subtitle: {
    maxWidth: 330,
    lineHeight: 21,
  },
  balanceCard: {
    borderRadius: Radii.xl,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    overflow: 'hidden',
    marginBottom: 30,
  },
  balanceGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.28)',
    right: -60,
    top: -80,
  },
  balanceCardCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 14,
  },
  balanceMain: {
    flex: 1,
    gap: 2,
  },
  balanceValue: {
    fontFamily: Fonts.extrabold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -1.5,
    marginTop: 4,
    color: palette.onAccent,
  },
  balanceSide: {
    width: 134,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255,255,255,0.45)',
    gap: 8,
  },
  balanceSideCompact: {
    width: '100%',
  },
  balanceSideValue: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: palette.onAccent,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  balanceDivider: {
    height: 1,
    backgroundColor: 'rgba(17,22,20,0.1)',
  },
  joinCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginTop: -14,
    marginBottom: 28,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: palette.surfaceStrong,
    borderRadius: Radii.lg,
    padding: 13,
  },
  joinIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: palette.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinText: {
    flex: 1,
    gap: 1,
  },
  section: {
    gap: 16,
  },
  tripList: {
    gap: 14,
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 28,
  },
});
