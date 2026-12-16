import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Expense, Profile, displayUsername, profileById, profileName } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Sheet } from '@/components/ui/sheet';
import { Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type ParticipantSheetProps = {
  visible: boolean;
  onClose: () => void;
  participants: string[];
  profiles: Profile[];
  expenses: Expense[];
  currentProfile: Profile | null;
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
};

function ParticipantSheetContent({
  visible,
  onClose,
  participants,
  profiles,
  expenses,
  currentProfile,
  onAdd,
  onRemove,
}: ParticipantSheetProps) {
  const { palette, styles } = useThemedStyles(createStyles);

  const profileFor = (id: string) => profileById(profiles, id);

  const isParticipant = (profileId: string) => participants.includes(profileId);

  const friends = useMemo(() => {
    if (!currentProfile) return [];
    return (currentProfile.friendIds ?? [])
      .map((id) => profiles.find((profile) => profile.id === id))
      .filter((profile): profile is Profile => Boolean(profile));
  }, [currentProfile, profiles]);

  const meAvailable =
    currentProfile !== null && !isParticipant(currentProfile.id);
  const friendsAvailable = friends.filter((friend) => !isParticipant(friend.id));

  const hasExpenses = (profileId: string) =>
    expenses.some(
      (expense) =>
        expense.payer === profileId ||
        expense.participants.some((item) => item === profileId),
    );

  const lockedCount = participants.filter(hasExpenses).length;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Участники"
      subtitle="В поездку можно добавить себя и друзей из вашего списка."
      footer={<PrimaryButton label="Готово" variant="dark" onPress={onClose} />}>
      {meAvailable || friendsAvailable.length > 0 ? (
        <View style={styles.addBlock}>
          {meAvailable && currentProfile ? (
            <Pressable
              onPress={() => onAdd(currentProfile.id)}
              style={({ pressed }) => [styles.addRow, pressed && { opacity: 0.7 }]}
              accessibilityLabel="Добавить себя в поездку">
              <Avatar
                name={currentProfile.name}
                color={currentProfile.color}
                avatarUri={currentProfile.avatarUri}
                size={38}
              />
              <View style={styles.addText}>
                <View style={styles.nameRow}>
                  <AppText variant="bodyStrong">{currentProfile.name}</AppText>
                  <View style={styles.mePill}>
                    <AppText variant="caption" color={palette.onAccent}>
                      вы
                    </AppText>
                  </View>
                </View>
                <AppText variant="caption" color={palette.muted}>
                  Добавить себя как участника
                </AppText>
              </View>
              <View style={styles.addButton}>
                <Ionicons name="add" size={20} color={palette.onAccent} />
              </View>
            </Pressable>
          ) : null}

          {friendsAvailable.map((friend, index) => (
            <View key={friend.id}>
              {meAvailable || index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                onPress={() => onAdd(friend.id)}
                style={({ pressed }) => [styles.addRow, pressed && { opacity: 0.7 }]}
                accessibilityLabel={`Добавить ${friend.name} в поездку`}>
                <Avatar
                  name={friend.name}
                  color={friend.color}
                  avatarUri={friend.avatarUri}
                  size={38}
                />
                <View style={styles.addText}>
                  <AppText variant="bodyStrong">{friend.name}</AppText>
                  <AppText variant="caption" color={palette.muted}>
                    {displayUsername(friend.username) || 'друг'}
                  </AppText>
                </View>
                <View style={styles.addButton}>
                  <Ionicons name="add" size={20} color={palette.onAccent} />
                </View>
              </Pressable>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.emptyFriends}>
          <View style={styles.emptyIcon}>
            <Ionicons name="people-outline" size={22} color={palette.muted} />
          </View>
          <AppText variant="bodyStrong">Некого добавить</AppText>
          <AppText variant="small" color={palette.muted} style={styles.emptyText}>
            Все друзья уже в поездке. Новых друзей можно найти по @username во вкладке
            «Профиль».
          </AppText>
        </View>
      )}

      <View style={styles.list}>
        {participants.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={22} color={palette.muted} />
            <AppText variant="small" color={palette.muted}>
              Пока никого нет
            </AppText>
          </View>
        ) : (
          participants.map((participantId, index) => {
            const locked = hasExpenses(participantId);
            const isMe = currentProfile?.id === participantId;
            const isFriend = friends.some((friend) => friend.id === participantId);
            const name = profileName(profiles, participantId);
            return (
              <View key={participantId}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.participantRow}>
                  <Avatar
                    name={name}
                    color={profileFor(participantId)?.color}
                    avatarUri={profileFor(participantId)?.avatarUri}
                    size={38}
                  />
                  <View style={styles.participantText}>
                    <View style={styles.nameRow}>
                      <AppText variant="bodyStrong">{name}</AppText>
                      {isMe ? (
                        <View style={styles.mePill}>
                          <AppText variant="caption" color={palette.onAccent}>
                            вы
                          </AppText>
                        </View>
                      ) : null}
                      {!isMe && !isFriend ? (
                        <View style={styles.legacyPill}>
                          <AppText variant="caption" color={palette.muted}>
                            не в друзьях
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                    {locked ? (
                      <AppText variant="caption" color={palette.muted}>
                        Есть траты — сначала удалите их
                      </AppText>
                    ) : (
                      <AppText variant="caption" color={palette.muted}>
                        Готов(а) делить расходы
                      </AppText>
                    )}
                  </View>
                  <Pressable
                    onPress={() => onRemove(participantId)}
                    disabled={locked}
                    hitSlop={8}
                    style={({ pressed }) => [
                      styles.remove,
                      locked && { opacity: 0.28 },
                      pressed && { opacity: 0.5 },
                    ]}
                    accessibilityLabel={`Удалить ${name}`}>
                    <Ionicons name="close" size={16} color={palette.coral} />
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </View>

      {lockedCount > 0 ? (
        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={16} color={palette.inkSoft} />
          <AppText variant="caption" color={palette.inkSoft} style={styles.noteText}>
            Участника с тратами нельзя удалить — иначе расчёт потеряет историю. Сначала удалите
            его траты.
          </AppText>
        </View>
      ) : null}
    </Sheet>
  );
}

export function ParticipantSheet(props: ParticipantSheetProps) {
  return <ParticipantSheetContent key={String(props.visible)} {...props} />;
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    addBlock: {
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      paddingHorizontal: 14,
    },
    addRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingVertical: 10,
    },
    addText: {
      flex: 1,
      gap: 1,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    mePill: {
      backgroundColor: palette.lime,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
    },
    legacyPill: {
      backgroundColor: palette.surface,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
    },
    addButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    list: {
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      paddingHorizontal: 14,
    },
    empty: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 22,
    },
    emptyFriends: {
      alignItems: 'center',
      gap: 5,
      paddingVertical: 20,
      paddingHorizontal: 12,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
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
    participantRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingVertical: 11,
    },
    participantText: {
      flex: 1,
      gap: 1,
    },
    remove: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: palette.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    divider: {
      height: 1,
      backgroundColor: palette.line,
      marginLeft: 49,
    },
    note: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      backgroundColor: palette.surfaceMuted,
      padding: 12,
      borderRadius: Radii.md,
    },
    noteText: {
      flex: 1,
      lineHeight: 16,
    },
  });
