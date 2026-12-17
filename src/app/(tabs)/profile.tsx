import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AddFriendSheet } from '@/components/profiles/add-friend-sheet';
import { FriendSheet } from '@/components/profiles/friend-sheet';
import {
  ProfileFormSheet,
  type ProfileTripSummary,
} from '@/components/profiles/profile-form-sheet';
import { ProfileRow } from '@/components/profiles/profile-row';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { ThemedSwitch } from '@/components/ui/themed-switch';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import {
  Profile,
  ProfileStats,
  computeProfileStats,
  displayUsername,
  formatPhone,
} from '@/data/storage';
import { tripTotal } from '@/lib/debts';
import { formatMoney, pluralize } from '@/lib/money';
import { useAppStore } from '@/store/app-store';
import { useTheme, useThemedStyles } from '@/theme/theme-provider';

const EMPTY_STATS: ProfileStats = {
  paid: 0,
  share: 0,
  net: 0,
  tripCount: 0,
  expenseCount: 0,
};

export default function ProfilesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const { isDark, toggle } = useTheme();
  const { palette, styles } = useThemedStyles(createStyles);
  const {
    profiles,
    trips,
    details,
    currentProfile,
    cloudMode,
    syncStatus,
    lastSyncedAt,
    syncError,
    updateProfile,
    sendFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    removeFriend,
    signOut,
  } = useAppStore();

  const [formVisible, setFormVisible] = useState(false);
  const [addFriendVisible, setAddFriendVisible] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<Profile | null>(null);
  const [signOutVisible, setSignOutVisible] = useState(false);

  const statsById = useMemo(() => {
    const map = new Map<string, ProfileStats>();
    profiles.forEach((profile) => {
      map.set(profile.id, computeProfileStats(profile.id, trips, details));
    });
    return map;
  }, [profiles, trips, details]);

  const tripsByProfile = useMemo(() => {
    const map = new Map<string, ProfileTripSummary[]>();
    profiles.forEach((profile) => {
      const profileTrips = trips.flatMap((trip) => {
        const tripDetails = details[trip.id];
        if (!tripDetails || !tripDetails.participants.includes(profile.id)) {
          return [];
        }
        return [
          {
            id: trip.id,
            name: trip.name,
            destination: trip.destination,
            emoji: trip.emoji,
            total: tripTotal(tripDetails),
            participants: tripDetails.participants.length,
          },
        ];
      });
      map.set(profile.id, profileTrips);
    });
    return map;
  }, [profiles, trips, details]);

  const friends = useMemo(() => {
    if (!currentProfile) return [];
    return (currentProfile.friendIds ?? [])
      .map((id) => profiles.find((profile) => profile.id === id))
      .filter((profile): profile is Profile => Boolean(profile));
  }, [currentProfile, profiles]);

  const incomingRequests = useMemo(() => {
    if (!currentProfile) return [];
    return (currentProfile.incomingRequestIds ?? [])
      .map((id) => profiles.find((profile) => profile.id === id))
      .filter((profile): profile is Profile => Boolean(profile));
  }, [currentProfile, profiles]);

  const outgoingRequests = useMemo(() => {
    if (!currentProfile) return [];
    return (currentProfile.outgoingRequestIds ?? [])
      .map((id) => profiles.find((profile) => profile.id === id))
      .filter((profile): profile is Profile => Boolean(profile));
  }, [currentProfile, profiles]);

  const currentStats = currentProfile
    ? statsById.get(currentProfile.id) ?? EMPTY_STATS
    : EMPTY_STATS;

  const balanceColor =
    currentStats.net > 0.01
      ? palette.lime
      : currentStats.net < -0.01
        ? '#FFAD98'
        : 'rgba(255,255,255,0.55)';

  const openEdit = () => {
    setFormVisible(true);
  };

  const openTrip = (tripId: string) => {
    setAddFriendVisible(false);
    setSelectedFriend(null);
    router.push({ pathname: '/trip/[id]', params: { id: tripId } });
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

          <IconButton
            icon="log-out-outline"
            onPress={() => setSignOutVisible(true)}
            size={42}
            iconSize={20}
            backgroundColor={palette.surface}
            style={styles.signOutIcon}
            accessibilityLabel="Выйти из аккаунта"
          />
        </View>

        <View style={styles.titleBlock}>
          <AppText variant="title">Профиль</AppText>
          <AppText variant="body" color={palette.muted} style={styles.subtitle}>
            Ваш аккаунт, друзья и настройки Splitly.
          </AppText>
        </View>

        {currentProfile ? (
          <Pressable
            onPress={openEdit}
            style={({ pressed }) => [styles.heroShell, pressed && { opacity: 0.96 }]}>
            <LinearGradient
              colors={['#263B2D', '#101A14']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}>
              <View style={styles.heroGlow} />
              <View style={styles.heroRing} />

              <View style={styles.heroTop}>
                <View style={styles.heroPerson}>
                  <Avatar
                    name={currentProfile.name}
                    color={currentProfile.color}
                    avatarUri={currentProfile.avatarUri}
                    size={62}
                    ringColor="rgba(216,242,107,0.45)"
                  />
                  <View style={styles.heroText}>
                    <AppText style={styles.heroName}>{currentProfile.name}</AppText>
                    <AppText variant="caption" color="rgba(255,255,255,0.55)">
                      {displayUsername(currentProfile.username) || 'без username'}
                    </AppText>
                    <AppText variant="caption" color="rgba(255,255,255,0.4)">
                      {currentProfile.login
                        ? `логин: ${currentProfile.login}`
                        : formatPhone(currentProfile.phone) || 'логин не указан'}
                    </AppText>
                    <View style={styles.meBadge}>
                      <Ionicons name="checkmark-circle" size={12} color={palette.onAccent} />
                      <AppText variant="caption" color={palette.onAccent}>
                        это вы
                      </AppText>
                    </View>
                  </View>
                </View>
                <View style={styles.editBadge}>
                  <Ionicons name="pencil" size={15} color="rgba(255,255,255,0.75)" />
                </View>
              </View>

              <View style={styles.heroDivider} />

              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <AppText
                    variant="label"
                    color="rgba(255,255,255,0.42)"
                    numberOfLines={1}
                    style={compact && styles.statLabelCompact}>
                    Оплачено
                  </AppText>
                  <AppText style={styles.statValue} numberOfLines={1}>
                    {formatMoney(currentStats.paid)}
                  </AppText>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <AppText
                    variant="label"
                    color="rgba(255,255,255,0.42)"
                    numberOfLines={1}
                    style={compact && styles.statLabelCompact}>
                    Ваша доля
                  </AppText>
                  <AppText style={styles.statValue} numberOfLines={1}>
                    {formatMoney(currentStats.share)}
                  </AppText>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <AppText
                    variant="label"
                    color="rgba(255,255,255,0.42)"
                    numberOfLines={1}
                    style={compact && styles.statLabelCompact}>
                    Баланс
                  </AppText>
                  <AppText
                    style={[styles.statValue, { color: balanceColor }]}
                    numberOfLines={1}>
                    {formatMoney(currentStats.net, { sign: true })}
                  </AppText>
                </View>
              </View>

              <View style={styles.heroFooter}>
                <View style={styles.heroMeta}>
                  <Ionicons name="map-outline" size={13} color="rgba(255,255,255,0.5)" />
                  <AppText variant="caption" color="rgba(255,255,255,0.5)">
                    {currentStats.tripCount}{' '}
                    {pluralize(currentStats.tripCount, 'поездка', 'поездки', 'поездок')}
                  </AppText>
                  <View style={styles.metaDot} />
                  <AppText variant="caption" color="rgba(255,255,255,0.5)">
                    {friends.length}{' '}
                    {pluralize(friends.length, 'друг', 'друга', 'друзей')}
                  </AppText>
                </View>
                <AppText variant="caption" color={palette.lime}>
                  изменить
                </AppText>
              </View>
            </LinearGradient>
          </Pressable>
        ) : null}

        <Card style={styles.themeCard}>
          <View
            style={[
              styles.themeIcon,
              { backgroundColor: isDark ? palette.surfaceMuted : palette.lime },
            ]}>
            <Ionicons
              name={isDark ? 'moon' : 'sunny'}
              size={21}
              color={isDark ? palette.ink : palette.onAccent}
            />
          </View>
          <View style={styles.themeText}>
            <AppText variant="bodyStrong">
              {isDark ? 'Тёмная тема' : 'Светлая тема'}
            </AppText>
            <AppText variant="caption" color={palette.muted}>
              {isDark ? 'Тёмный фон' : 'Светлый фон'}
            </AppText>
          </View>
          <ThemedSwitch
            value={isDark}
            onValueChange={toggle}
            accessibilityLabel="Переключить тёмную тему"
          />
        </Card>

        <View style={styles.section}>
          <SectionHeader
            title="Друзья"
            count={friends.length}
            actionLabel="Найти"
            actionIcon="person-add-outline"
            onAction={() => setAddFriendVisible(true)}
          />

          {incomingRequests.length > 0 ? (
            <View style={styles.requestsBlock}>
              <View style={styles.requestsTitleRow}>
                <View style={styles.requestsIcon}>
                  <Ionicons name="mail-unread-outline" size={13} color={palette.onAccent} />
                </View>
                <AppText variant="label" color={palette.muted}>
                  Заявки в друзья
                </AppText>
                <View style={styles.requestsCount}>
                  <AppText style={styles.requestsCountText}>{incomingRequests.length}</AppText>
                </View>
              </View>
              <View style={styles.requestList}>
                {incomingRequests.map((person, index) => (
                  <View key={person.id}>
                    {index > 0 ? <View style={styles.requestDivider} /> : null}
                    <View style={styles.requestRow}>
                      <Avatar
                        name={person.name}
                        color={person.color}
                        avatarUri={person.avatarUri}
                        size={44}
                      />
                      <View style={styles.requestText}>
                        <AppText variant="bodyStrong" numberOfLines={1}>
                          {person.name}
                        </AppText>
                        <AppText variant="caption" color={palette.muted} numberOfLines={1}>
                          {displayUsername(person.username) || 'без username'} хочет добавить вас
                        </AppText>
                      </View>
                      <Pressable
                        onPress={() => declineFriendRequest(person.id)}
                        hitSlop={6}
                        style={({ pressed }) => [
                          styles.declineButton,
                          pressed && { opacity: 0.7 },
                        ]}
                        accessibilityLabel={`Отклонить заявку от ${person.name}`}>
                        <Ionicons name="close" size={18} color={palette.muted} />
                      </Pressable>
                      <Pressable
                        onPress={() => acceptFriendRequest(person.id)}
                        hitSlop={6}
                        style={({ pressed }) => [
                          styles.acceptButton,
                          pressed && { opacity: 0.7 },
                        ]}
                        accessibilityLabel={`Принять заявку от ${person.name}`}>
                        <Ionicons name="checkmark" size={19} color={palette.onAccent} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {friends.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title="Пока нет друзей"
              message="Найдите человека по @username и отправьте заявку — после принятия вы появитесь друг у друга в друзьях."
              actionLabel="Найти друга"
              onAction={() => setAddFriendVisible(true)}
            />
          ) : (
            <View style={styles.list}>
              {friends.map((friend) => (
                <ProfileRow
                  key={friend.id}
                  profile={friend}
                  stats={statsById.get(friend.id) ?? EMPTY_STATS}
                  isCurrent={false}
                  onPress={() => setSelectedFriend(friend)}
                />
              ))}
            </View>
          )}

          <Pressable
            onPress={() => setAddFriendVisible(true)}
            style={({ pressed }) => [styles.addCard, pressed && { opacity: 0.7 }]}>
            <View style={styles.addIcon}>
              <Ionicons name="person-add" size={19} color={palette.onAccent} />
            </View>
            <View style={styles.addText}>
              <AppText variant="bodyStrong">Добавить друга по @username</AppText>
              <AppText variant="caption" color={palette.muted}>
                Человек получит заявку и сможет её принять
              </AppText>
            </View>
            <Ionicons name="arrow-forward" size={16} color={palette.muted} />
          </Pressable>

          {outgoingRequests.length > 0 ? (
            <View style={styles.outgoingBlock}>
              <AppText variant="label" color={palette.muted}>
                Отправленные заявки
              </AppText>
              <View style={styles.list}>
                {outgoingRequests.map((person) => (
                  <View key={person.id} style={styles.outgoingRow}>
                    <Avatar
                      name={person.name}
                      color={person.color}
                      avatarUri={person.avatarUri}
                      size={36}
                    />
                    <View style={styles.requestText}>
                      <AppText variant="smallStrong" numberOfLines={1}>
                        {person.name}
                      </AppText>
                      <AppText variant="caption" color={palette.muted} numberOfLines={1}>
                        ждёт ответа · {displayUsername(person.username) || 'без username'}
                      </AppText>
                    </View>
                    <Pressable
                      onPress={() => removeFriend(person.id)}
                      hitSlop={6}
                      style={({ pressed }) => [
                        styles.cancelRequestButton,
                        pressed && { opacity: 0.7 },
                      ]}
                      accessibilityLabel={`Отменить заявку для ${person.name}`}>
                      <AppText variant="caption" color={palette.muted}>
                        отменить
                      </AppText>
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>

        <Card tone="muted" style={styles.infoCard}>
          <View style={styles.infoIcon}>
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
              size={21}
              color={cloudMode && syncStatus === 'offline' ? palette.coral : palette.green}
            />
          </View>
          <View style={styles.infoText}>
            <AppText variant="bodyStrong">
              {cloudMode ? 'Облачная синхронизация' : 'Локальный прототип'}
            </AppText>
            <AppText variant="caption" color={palette.muted} style={styles.infoCaption}>
              {!cloudMode
                ? 'Аккаунты, друзья и поездки хранятся на этом устройстве. Вход выполняется по логину и паролю.'
                : syncStatus === 'offline'
                  ? 'Нет связи. Поездки, друзья и профиль сохранены на устройстве и отправятся в облако, когда появится интернет.'
                  : syncStatus === 'syncing'
                    ? 'Синхронизируем поездки, друзей и профиль…'
                    : `Поездки, друзья и профиль синхронизируются между устройствами.${
                        lastSyncedAt
                          ? ` Последняя синхронизация: ${new Date(lastSyncedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}.`
                          : ''
                      }`}
            </AppText>
            {cloudMode ? (
              <AppText variant="caption" color={palette.muted} style={styles.infoCaption}>
                Вход выполняется по логину и паролю. При каждом запуске приложения нужно
                войти снова.
              </AppText>
            ) : null}
            {cloudMode && syncError ? (
              <AppText variant="caption" color={palette.coral} style={styles.infoCaption}>
                {syncError}
              </AppText>
            ) : null}
          </View>
        </Card>

        <PrimaryButton
          label="Выйти из аккаунта"
          icon="log-out-outline"
          variant="light"
          style={styles.signOutButton}
          onPress={() => setSignOutVisible(true)}
        />
      </Screen>

      <ProfileFormSheet
        visible={formVisible}
        initial={currentProfile}
        profiles={profiles}
        phoneOptional
        trips={currentProfile ? (tripsByProfile.get(currentProfile.id) ?? []) : []}
        onOpenTrip={(tripId) => {
          setFormVisible(false);
          openTrip(tripId);
        }}
        onClose={() => setFormVisible(false)}
        onSubmit={(values) => {
          if (!currentProfile) return false;
          const saved = updateProfile(currentProfile.id, values);
          if (saved) setFormVisible(false);
          return saved;
        }}
      />

      <AddFriendSheet
        visible={addFriendVisible}
        profiles={profiles}
        currentProfile={currentProfile}
        onClose={() => setAddFriendVisible(false)}
        onSendRequest={sendFriendRequest}
        onAcceptRequest={acceptFriendRequest}
      />

      <FriendSheet
        friend={selectedFriend}
        stats={selectedFriend ? statsById.get(selectedFriend.id) ?? EMPTY_STATS : EMPTY_STATS}
        trips={selectedFriend ? (tripsByProfile.get(selectedFriend.id) ?? []) : []}
        onClose={() => setSelectedFriend(null)}
        onOpenTrip={openTrip}
        onRemove={() => {
          if (selectedFriend) removeFriend(selectedFriend.id);
          setSelectedFriend(null);
        }}
      />

      <ConfirmDialog
        visible={signOutVisible}
        title="Выйти из аккаунта?"
        message={
          cloudMode
            ? 'Поездки и друзья останутся в облаке. Чтобы вернуться, войдите снова по логину и паролю.'
            : 'Поездки и друзья останутся на устройстве. Чтобы вернуться, войдите снова по логину и паролю.'
        }
        confirmLabel="Выйти"
        destructive={false}
        onCancel={() => setSignOutVisible(false)}
        onConfirm={() => {
          setSignOutVisible(false);
          void signOut();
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
    signOutIcon: {
      borderWidth: 1,
      borderColor: palette.line,
    },
    topSpacer: {
      width: 42,
      height: 42,
    },
    titleBlock: {
      gap: 7,
      marginBottom: 22,
    },
    subtitle: {
      maxWidth: 330,
      lineHeight: 21,
    },
    themeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: 24,
    },
    themeIcon: {
      width: 44,
      height: 44,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    themeText: {
      flex: 1,
      gap: 2,
    },
    heroShell: {
      borderRadius: Radii.xl,
      shadowColor: '#101A14',
      shadowOpacity: 0.2,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 14 },
      elevation: 6,
    },
    hero: {
      borderRadius: Radii.xl,
      padding: 18,
      overflow: 'hidden',
    },
    heroGlow: {
      position: 'absolute',
      width: 190,
      height: 190,
      borderRadius: 95,
      backgroundColor: 'rgba(216,242,107,0.13)',
      right: -72,
      top: -76,
    },
    heroRing: {
      position: 'absolute',
      width: 160,
      height: 160,
      borderRadius: 80,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.09)',
      right: -54,
      bottom: -62,
    },
    heroTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 10,
    },
    heroPerson: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      flex: 1,
    },
    heroText: {
      flex: 1,
      gap: 2,
    },
    heroName: {
      fontFamily: Fonts.extrabold,
      fontSize: 22,
      lineHeight: 27,
      letterSpacing: -0.7,
      color: palette.white,
    },
    meBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      alignSelf: 'flex-start',
      backgroundColor: palette.lime,
      borderRadius: Radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
      marginTop: 3,
    },
    editBadge: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: 'rgba(255,255,255,0.09)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroDivider: {
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.1)',
      marginVertical: 16,
    },
    statsRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
    },
    stat: {
      flex: 1,
      gap: 4,
    },
    statDivider: {
      width: 1,
      backgroundColor: 'rgba(255,255,255,0.1)',
      marginHorizontal: 10,
    },
    statLabelCompact: {
      fontSize: 9,
      letterSpacing: 0.3,
    },
    statValue: {
      fontFamily: Fonts.bold,
      fontSize: 14,
      color: palette.white,
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.4,
    },
    heroFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 16,
    },
    heroMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    metaDot: {
      width: 3,
      height: 3,
      borderRadius: 2,
      backgroundColor: 'rgba(255,255,255,0.3)',
      marginHorizontal: 2,
    },
    section: {
      gap: 12,
      marginTop: 28,
    },
    list: {
      gap: 8,
    },
    addCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: palette.surfaceStrong,
      borderRadius: Radii.lg,
      padding: 13,
    },
    addIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addText: {
      flex: 1,
      gap: 1,
    },
    requestsBlock: {
      gap: 9,
    },
    requestsTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 2,
    },
    requestsIcon: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    requestsCount: {
      minWidth: 22,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: 10,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    requestsCountText: {
      fontFamily: Fonts.bold,
      fontSize: 11,
      color: palette.onAccent,
    },
    requestList: {
      backgroundColor: palette.surface,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: palette.line,
      paddingHorizontal: 14,
    },
    requestRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 11,
    },
    requestText: {
      flex: 1,
      minWidth: 0,
      gap: 1,
    },
    requestDivider: {
      height: 1,
      backgroundColor: palette.line,
      marginLeft: 54,
    },
    declineButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    acceptButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    outgoingBlock: {
      gap: 9,
      marginTop: 4,
    },
    outgoingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    cancelRequestButton: {
      height: 30,
      paddingHorizontal: 11,
      borderRadius: Radii.pill,
      backgroundColor: palette.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      marginTop: 26,
    },
    infoIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: palette.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoText: {
      flex: 1,
      gap: 2,
    },
    infoCaption: {
      lineHeight: 17,
    },
    signOutButton: {
      marginTop: 16,
    },
  });
