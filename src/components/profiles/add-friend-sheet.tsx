import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Profile, displayUsername, normalizeUsername } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Sheet } from '@/components/ui/sheet';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';
import { useThemedStyles } from '@/theme/theme-provider';

type AddFriendSheetProps = {
  visible: boolean;
  profiles: Profile[];
  currentProfile: Profile | null;
  onClose: () => void;
  onSendRequest: (profileId: string, knownProfile?: Profile) => void;
  onAcceptRequest: (profileId: string) => void;
};

type RequestFeedback = { name: string; kind: 'sent' | 'accepted' };

function AddFriendSheetContent({
  visible,
  profiles,
  currentProfile,
  onClose,
  onSendRequest,
  onAcceptRequest,
}: AddFriendSheetProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const { cloudMode, searchProfiles } = useAppStore();
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState<RequestFeedback | null>(null);
  const [remoteResults, setRemoteResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSeqRef = useRef(0);

  useEffect(
    () => () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    },
    [],
  );

  const friendIds = useMemo(() => currentProfile?.friendIds ?? [], [currentProfile]);
  const outgoingIds = useMemo(
    () => currentProfile?.outgoingRequestIds ?? [],
    [currentProfile],
  );
  const incomingIds = useMemo(
    () => currentProfile?.incomingRequestIds ?? [],
    [currentProfile],
  );
  const normalizedQuery = normalizeUsername(query);

  const runRemoteSearch = (value: string) => {
    if (!cloudMode) return;
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    const trimmed = value.trim();
    const seq = searchSeqRef.current + 1;
    searchSeqRef.current = seq;
    if (trimmed.length < 2) {
      setRemoteResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    searchTimerRef.current = setTimeout(() => {
      void searchProfiles(trimmed).then((list) => {
        if (searchSeqRef.current !== seq) return;
        setRemoteResults(list.filter((profile) => profile.id !== currentProfile?.id));
        setSearching(false);
      });
    }, 350);
  };

  const results = useMemo(() => {
    if (!currentProfile) return [];
    if (cloudMode) return remoteResults;
    const others = profiles.filter((profile) => profile.id !== currentProfile.id);
    if (!normalizedQuery) {
      return others.filter((profile) => !friendIds.includes(profile.id)).slice(0, 10);
    }
    return others
      .filter((profile) => {
        const username = normalizeUsername(profile.username ?? '');
        const name = profile.name.toLocaleLowerCase('ru-RU');
        return username.includes(normalizedQuery) || name.includes(normalizedQuery);
      })
      .sort((a, b) => {
        const aFriend = friendIds.includes(a.id) ? 1 : 0;
        const bFriend = friendIds.includes(b.id) ? 1 : 0;
        return aFriend - bFriend;
      })
      .slice(0, 10);
  }, [cloudMode, currentProfile, friendIds, normalizedQuery, profiles, remoteResults]);

  const sendRequest = (profile: Profile) => {
    if (friendIds.includes(profile.id) || outgoingIds.includes(profile.id)) return;
    if (incomingIds.includes(profile.id)) {
      onAcceptRequest(profile.id);
      setFeedback({ name: profile.name, kind: 'accepted' });
    } else {
      onSendRequest(profile.id, cloudMode ? profile : undefined);
      setFeedback({ name: profile.name, kind: 'sent' });
    }
    setQuery('');
    runRemoteSearch('');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Добавить друга"
      subtitle="Найдите человека по @username или имени — он получит заявку в друзья."
      footer={<PrimaryButton label="Готово" variant="dark" onPress={onClose} />}>
      <View style={styles.inputShell}>
        <Ionicons name="search" size={18} color={palette.muted} />
        <TextInput
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setFeedback(null);
            runRemoteSearch(value);
          }}
          placeholder="@username или имя"
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        {query ? (
          <Pressable
            onPress={() => {
              setQuery('');
              runRemoteSearch('');
            }}
            hitSlop={8}
            accessibilityLabel="Очистить поиск">
            <Ionicons name="close-circle" size={17} color={palette.muted} />
          </Pressable>
        ) : null}
      </View>

      {feedback ? (
        <View style={styles.success}>
          <Ionicons
            name={feedback.kind === 'accepted' ? 'checkmark-circle' : 'paper-plane-outline'}
            size={16}
            color={palette.green}
          />
          <AppText variant="caption" color={palette.green} style={styles.successText}>
            {feedback.kind === 'accepted'
              ? `${feedback.name} теперь в друзьях`
              : `Заявка отправлена: ${feedback.name} увидит её в профиле`}
          </AppText>
        </View>
      ) : null}

      <View style={styles.list}>
        {searching && results.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="search-outline" size={22} color={palette.muted} />
            </View>
            <AppText variant="bodyStrong">Ищем в Splitly…</AppText>
          </View>
        ) : results.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="person-outline" size={22} color={palette.muted} />
            </View>
            <AppText variant="bodyStrong">
              {cloudMode
                ? normalizedQuery.length < 2
                  ? 'Начните вводить имя или @username'
                  : 'Никого не нашли'
                : normalizedQuery
                  ? 'Никого не нашли'
                  : 'Все уже в друзьях'}
            </AppText>
            <AppText variant="small" color={palette.muted} style={styles.emptyText}>
              {cloudMode
                ? normalizedQuery.length < 2
                  ? 'Поиск по людям в Splitly — минимум 2 символа.'
                  : `Проверьте написание: @${normalizedQuery} или имя. Возможно, человек ещё не создал профиль в Splitly.`
                : normalizedQuery
                  ? `Проверьте @${normalizedQuery}. В локальном прототипе искать можно только аккаунты, созданные на этом устройстве.`
                  : 'Новые друзья появятся здесь, когда вы найдёте их по @username.'}
            </AppText>
          </View>
        ) : (
          results.map((profile, index) => {
            const isFriend = friendIds.includes(profile.id);
            const isIncoming = incomingIds.includes(profile.id);
            const isOutgoing = outgoingIds.includes(profile.id);
            return (
              <View key={profile.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.row}>
                  <Avatar
                    name={profile.name}
                    color={profile.color}
                    avatarUri={profile.avatarUri}
                    size={44}
                  />
                  <View style={styles.personText}>
                    <AppText variant="bodyStrong" numberOfLines={1}>
                      {profile.name}
                    </AppText>
                    <AppText variant="caption" color={palette.muted} numberOfLines={1}>
                      {displayUsername(profile.username) || 'без username'}
                    </AppText>
                  </View>
                  {isFriend ? (
                    <View style={styles.friendPill}>
                      <Ionicons name="checkmark" size={12} color={palette.green} />
                      <AppText variant="caption" color={palette.green}>
                        в друзьях
                      </AppText>
                    </View>
                  ) : isOutgoing ? (
                    <View style={styles.pendingPill}>
                      <Ionicons name="time-outline" size={12} color={palette.inkSoft} />
                      <AppText variant="caption" color={palette.inkSoft}>
                        заявка отправлена
                      </AppText>
                    </View>
                  ) : isIncoming ? (
                    <Pressable
                      onPress={() => sendRequest(profile)}
                      style={({ pressed }) => [
                        styles.acceptButton,
                        pressed && { opacity: 0.7 },
                      ]}
                      accessibilityLabel={`Принять заявку от ${profile.name}`}>
                      <Ionicons name="checkmark" size={15} color={palette.onAccent} />
                      <AppText variant="caption" color={palette.onAccent}>
                        принять
                      </AppText>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => sendRequest(profile)}
                      style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.7 }]}
                      accessibilityLabel={`Добавить в друзья: ${profile.name}`}>
                      <Ionicons name="add" size={20} color={palette.onAccent} />
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.hint}>
        <Ionicons
          name={cloudMode ? 'cloud-done-outline' : 'information-circle-outline'}
          size={16}
          color={palette.inkSoft}
        />
        <AppText variant="caption" color={palette.inkSoft} style={styles.hintText}>
          {cloudMode
            ? 'Поиск идёт по всем пользователям Splitly. Человек получит заявку в профиле — после принятия вы появитесь друг у друга в друзьях и сможете добавлять друг друга в поездки.'
            : 'Попробуйте найти @dima или @sonya — или создайте второй аккаунт на этом устройстве и примите заявку.'}
        </AppText>
      </View>
    </Sheet>
  );
}

export function AddFriendSheet(props: AddFriendSheetProps) {
  return <AddFriendSheetContent key={String(props.visible)} {...props} />;
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    inputShell: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      height: 52,
      borderRadius: Radii.md,
      backgroundColor: palette.surfaceMuted,
      paddingHorizontal: 15,
    },
    input: {
      flex: 1,
      fontFamily: Fonts.medium,
      fontSize: 15,
      color: palette.ink,
      padding: 0,
    },
    success: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
    },
    successText: {
      flex: 1,
      lineHeight: 17,
    },
    list: {
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      paddingHorizontal: 14,
    },
    empty: {
      alignItems: 'center',
      gap: 5,
      paddingVertical: 24,
      paddingHorizontal: 12,
    },
    emptyIcon: {
      width: 46,
      height: 46,
      borderRadius: 15,
      backgroundColor: palette.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 3,
    },
    emptyText: {
      textAlign: 'center',
      lineHeight: 17,
      maxWidth: 290,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingVertical: 10,
    },
    personText: {
      flex: 1,
      gap: 1,
    },
    addButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    friendPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: palette.greenSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    pendingPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: palette.surface,
      borderRadius: Radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 5,
    },
    acceptButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: palette.lime,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    divider: {
      height: 1,
      backgroundColor: palette.line,
      marginLeft: 55,
    },
    hint: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      backgroundColor: palette.surfaceMuted,
      padding: 12,
      borderRadius: Radii.md,
    },
    hintText: {
      flex: 1,
      lineHeight: 16,
    },
  });
