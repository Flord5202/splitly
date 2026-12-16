import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Expense, Profile, profileName } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { getCategory } from '@/lib/categories';
import { formatDate, formatMoney, pluralize } from '@/lib/money';
import { useThemedStyles } from '@/theme/theme-provider';

type ExpenseRowProps = {
  expense: Expense;
  profiles: Profile[];
  onPress: () => void;
};

export function ExpenseRow({ expense, profiles, onPress }: ExpenseRowProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const category = getCategory(expense.category, palette);
  const payerName = profileName(profiles, expense.payer);
  const share = expense.participants.length > 0 ? expense.amount / expense.participants.length : 0;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.iconTile, { backgroundColor: category.soft }]}>
        <Ionicons name={category.icon} size={19} color={category.color} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>
          {expense.description}
        </AppText>
        <AppText variant="caption" color={palette.muted} numberOfLines={1}>
          {payerName} · {formatDate(expense.date)} · {expense.participants.length}{' '}
          {pluralize(expense.participants.length, 'участник', 'участника', 'участников')}
        </AppText>
      </View>
      <View style={styles.amountBlock}>
        <AppText style={styles.amount}>{formatMoney(expense.amount)}</AppText>
        <AppText variant="caption" color={palette.muted}>
          {formatMoney(share)} / чел.
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 13,
    },
    pressed: {
      opacity: 0.65,
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: Radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: {
      flex: 1,
      gap: 2,
    },
    title: {
      fontSize: 14.5,
    },
    amountBlock: {
      alignItems: 'flex-end',
      gap: 1,
    },
    amount: {
      fontFamily: Fonts.bold,
      fontSize: 15,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
  });
