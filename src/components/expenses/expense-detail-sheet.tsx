import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Expense, Profile, profileById, profileName } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar, AvatarStack } from '@/components/ui/avatar';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Sheet } from '@/components/ui/sheet';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { getCategory } from '@/lib/categories';
import { formatDate, formatMoney } from '@/lib/money';
import { useThemedStyles } from '@/theme/theme-provider';

type ExpenseDetailSheetProps = {
  expense: Expense | null;
  profiles: Profile[];
  onClose: () => void;
  /** Omitted for archived trips, which are read-only. */
  onDelete?: () => void;
};

export function ExpenseDetailSheet({
  expense,
  profiles,
  onClose,
  onDelete,
}: ExpenseDetailSheetProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const category = getCategory(expense?.category, palette);
  const profileFor = (id: string) => profileById(profiles, id);
  const payerName = expense ? profileName(profiles, expense.payer) : '';
  const share =
    expense && expense.participants.length > 0
      ? expense.amount / expense.participants.length
      : 0;

  return (
    <Sheet
      visible={expense !== null}
      onClose={onClose}
      title="Детали траты"
      footer={
        onDelete ? (
          <PrimaryButton
            label="Удалить трату"
            icon="trash-outline"
            variant="coral"
            onPress={onDelete}
          />
        ) : undefined
      }>
      {expense ? (
        <>
          <View style={[styles.hero, { backgroundColor: category.soft }]}>
            <View style={styles.categoryRow}>
              <View style={[styles.categoryIcon, { backgroundColor: palette.surface }]}>
                <Ionicons name={category.icon} size={21} color={category.color} />
              </View>
              <AppText variant="label" color={category.color}>
                {category.label}
              </AppText>
              <View style={styles.dateChip}>
                <AppText variant="caption" color={palette.inkSoft}>
                  {formatDate(expense.date)}
                </AppText>
              </View>
            </View>
            <AppText variant="heading" style={styles.title}>
              {expense.description}
            </AppText>
            <AppText style={styles.amount}>{formatMoney(expense.amount)}</AppText>
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons name="wallet-outline" size={17} color={palette.inkSoft} />
              </View>
              <View style={styles.infoText}>
                <AppText variant="caption" color={palette.muted}>
                  Заплатил
                </AppText>
                <View style={styles.personRow}>
                  <Avatar
                    name={payerName}
                    color={profileFor(expense.payer)?.color}
                    avatarUri={profileFor(expense.payer)?.avatarUri}
                    size={22}
                  />
                  <AppText variant="bodyStrong">{payerName}</AppText>
                </View>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons name="people-outline" size={17} color={palette.inkSoft} />
              </View>
              <View style={styles.infoText}>
                <AppText variant="caption" color={palette.muted}>
                  Делится между {expense.participants.length}
                </AppText>
                <View style={styles.personRow}>
                  <AvatarStack
                    people={expense.participants.map((id) => ({
                      name: profileName(profiles, id),
                      color: profileFor(id)?.color,
                      avatarUri: profileFor(id)?.avatarUri,
                    }))}
                    size={24}
                    max={5}
                    ringColor={palette.surfaceMuted}
                    extraColor={palette.surfaceStrong}
                  />
                  <AppText variant="small" color={palette.muted}>
                    по {formatMoney(share)}
                  </AppText>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.shareBox}>
            <View>
              <AppText variant="caption" color={palette.muted}>
                На человека
              </AppText>
              <AppText style={styles.shareAmount}>{formatMoney(share)}</AppText>
            </View>
            <View style={styles.shareIcon}>
              <Ionicons name="git-compare-outline" size={22} color={palette.onAccent} />
            </View>
          </View>
        </>
      ) : null}
    </Sheet>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    hero: {
      borderRadius: Radii.lg,
      padding: 18,
      gap: 8,
    },
    categoryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    categoryIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dateChip: {
      marginLeft: 'auto',
      backgroundColor: palette.surface,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: Radii.pill,
    },
    title: {
      marginTop: 6,
      maxWidth: '92%',
    },
    amount: {
      fontFamily: Fonts.extrabold,
      fontSize: 34,
      lineHeight: 40,
      letterSpacing: -1.4,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
    infoCard: {
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      paddingHorizontal: 15,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
    },
    infoIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      backgroundColor: palette.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoText: {
      flex: 1,
      gap: 3,
    },
    personRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    divider: {
      height: 1,
      backgroundColor: palette.line,
      marginLeft: 50,
    },
    shareBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: palette.limeSoft,
      borderRadius: Radii.lg,
      padding: 16,
    },
    shareAmount: {
      fontFamily: Fonts.extrabold,
      fontSize: 22,
      letterSpacing: -0.7,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
      marginTop: 2,
    },
    shareIcon: {
      width: 46,
      height: 46,
      borderRadius: 16,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
