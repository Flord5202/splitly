import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ExpenseCategory, Profile, profileById, profileName } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Sheet } from '@/components/ui/sheet';
import { getCategories } from '@/lib/categories';
import { formatMoney, parseAmount, pluralize } from '@/lib/money';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

type ExpenseFormSheetProps = {
  visible: boolean;
  onClose: () => void;
  participants: string[];
  profiles: Profile[];
  defaultPayer?: string;
  onSubmit: (input: {
    payer: string;
    amount: number;
    description: string;
    participants: string[];
    category: ExpenseCategory;
  }) => void;
};

function ExpenseFormSheetContent({
  visible,
  onClose,
  participants,
  profiles,
  defaultPayer,
  onSubmit,
}: ExpenseFormSheetProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const categories = getCategories(palette);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [payer, setPayer] = useState(
    defaultPayer && participants.includes(defaultPayer) ? defaultPayer : participants[0] ?? '',
  );
  const [split, setSplit] = useState<string[]>(participants);
  const [error, setError] = useState('');

  const numericAmount = parseAmount(amount);
  const perPerson = split.length > 0 ? numericAmount / split.length : 0;
  const profileFor = (id: string) => profileById(profiles, id);

  const toggleSplit = (id: string) => {
    setSplit((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const allSelected = split.length === participants.length && participants.length > 0;

  const submit = () => {
    if (!payer) {
      setError('Добавьте хотя бы одного участника');
      return;
    }
    if (numericAmount <= 0) {
      setError('Введите сумму больше нуля');
      return;
    }
    if (split.length === 0) {
      setError('Выберите, между кем делим трату');
      return;
    }
    onSubmit({
      payer,
      amount: numericAmount,
      description: description.trim() || 'Без описания',
      participants: split,
      category,
    });
    onClose();
  };

  const everyoneLabel = useMemo(() => {
    if (split.length === participants.length) return 'Вся компания';
    if (split.length === 1) return 'Только вы';
    return `${split.length} ${pluralize(split.length, 'человек', 'человека', 'человек')}`;
  }, [split.length, participants.length]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Новая трата"
      subtitle="Кто заплатил, на кого делим и сколько вышло на каждого."
      footer={
        <PrimaryButton
          label="Добавить трату"
          icon="checkmark"
          onPress={submit}
          disabled={participants.length === 0}
        />
      }>
      <View style={styles.amountBlock}>
        <AppText variant="label" color={palette.muted}>
          Сумма
        </AppText>
        <View style={styles.amountRow}>
          <TextInput
            value={amount}
            onChangeText={(value) => {
              setAmount(value);
              if (error) setError('');
            }}
            placeholder="0"
            placeholderTextColor={palette.surfaceStrong}
            keyboardType="decimal-pad"
            style={styles.amountInput}
            selectTextOnFocus
          />
          <AppText style={styles.currency}>₽</AppText>
        </View>
        <View style={styles.amountUnderline} />
      </View>

      <View style={styles.field}>
        <AppText variant="label" color={palette.muted}>
          Описание
        </AppText>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Например, ужин на набережной"
          placeholderTextColor={palette.muted}
          style={styles.textInput}
        />
      </View>

      <View style={styles.field}>
        <AppText variant="label" color={palette.muted}>
          Категория
        </AppText>
        <View style={styles.categoryGrid}>
          {categories.map((item) => {
            const active = category === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setCategory(item.key)}
                style={({ pressed }) => [
                  styles.categoryChip,
                  { backgroundColor: active ? item.soft : palette.surfaceMuted },
                  active && { borderColor: item.color },
                  pressed && { opacity: 0.7 },
                ]}>
                <Ionicons name={item.icon} size={15} color={active ? item.color : palette.muted} />
                <AppText
                  variant="smallStrong"
                  color={active ? item.color : palette.inkSoft}
                  style={styles.categoryLabel}>
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <AppText variant="label" color={palette.muted}>
          Кто платил
        </AppText>
        <View style={styles.wrap}>
          {participants.map((participantId) => {
            const active = payer === participantId;
            const name = profileName(profiles, participantId);
            return (
              <Pressable
                key={participantId}
                onPress={() => setPayer(participantId)}
                style={({ pressed }) => [
                  styles.personChip,
                  active && styles.personChipActive,
                  pressed && { opacity: 0.75 },
                ]}>
                <Avatar
                  name={name}
                  color={profileFor(participantId)?.color}
                  avatarUri={profileFor(participantId)?.avatarUri}
                  size={24}
                />
                <AppText
                  variant="smallStrong"
                  color={active ? palette.white : palette.ink}
                  style={styles.personChipText}>
                  {name}
                </AppText>
                {active ? <Ionicons name="checkmark" size={14} color={palette.lime} /> : null}
              </Pressable>
            );
          })}
          {participants.length === 0 ? (
            <AppText variant="small" color={palette.muted}>
              Сначала добавьте участников.
            </AppText>
          ) : null}
        </View>
      </View>

      <View style={styles.field}>
        <View style={styles.splitHeader}>
          <AppText variant="label" color={palette.muted}>
            Делим между
          </AppText>
          <Pressable
            onPress={() => setSplit(allSelected ? [] : participants)}
            hitSlop={8}>
            <AppText variant="caption" color={palette.ink} style={styles.allToggle}>
              {allSelected ? 'Снять всех' : 'Выбрать всех'}
            </AppText>
          </Pressable>
        </View>
        <View style={styles.wrap}>
          {participants.map((participantId) => {
            const active = split.includes(participantId);
            const name = profileName(profiles, participantId);
            return (
              <Pressable
                key={participantId}
                onPress={() => toggleSplit(participantId)}
                style={({ pressed }) => [
                  styles.splitChip,
                  active && styles.splitChipActive,
                  pressed && { opacity: 0.75 },
                ]}>
                <View style={[styles.checkCircle, active && styles.checkCircleActive]}>
                  {active ? <Ionicons name="checkmark" size={11} color={palette.onAccent} /> : null}
                </View>
                <AppText variant="smallStrong" color={active ? palette.ink : palette.muted}>
                  {name}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.preview}>
        <View style={styles.previewIcon}>
          <Ionicons name="calculator-outline" size={20} color={palette.onAccent} />
        </View>
        <View style={styles.previewText}>
          <AppText variant="small" color={palette.inkSoft}>
            {everyoneLabel} · {split.length} {pluralize(split.length, 'доля', 'доли', 'долей')}
          </AppText>
          <AppText style={styles.previewAmount}>
            {numericAmount > 0 && split.length > 0
              ? `По ${formatMoney(perPerson)} с человека`
              : 'Введите сумму, чтобы увидеть расчёт'}
          </AppText>
        </View>
      </View>

      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={15} color={palette.coral} />
          <AppText variant="small" color={palette.coral}>
            {error}
          </AppText>
        </View>
      ) : null}

      {participants.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hintScroll}>
          <AppText variant="caption" color={palette.muted}>
            Трата попадёт в общий расчёт сразу после добавления
          </AppText>
        </ScrollView>
      ) : null}
    </Sheet>
  );
}

export function ExpenseFormSheet(props: ExpenseFormSheetProps) {
  return <ExpenseFormSheetContent key={String(props.visible)} {...props} />;
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
  amountBlock: {
    backgroundColor: palette.surfaceMuted,
    borderRadius: Radii.lg,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 4,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: Fonts.extrabold,
    fontSize: 42,
    lineHeight: 50,
    letterSpacing: -1.8,
    color: palette.ink,
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  currency: {
    fontFamily: Fonts.extrabold,
    fontSize: 26,
    color: palette.muted,
  },
  amountUnderline: {
    height: 1,
    backgroundColor: palette.surfaceStrong,
    marginTop: 2,
  },
  field: {
    gap: 9,
  },
  textInput: {
    height: 52,
    borderRadius: Radii.md,
    backgroundColor: palette.surfaceMuted,
    paddingHorizontal: 16,
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: palette.ink,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    height: 38,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  categoryLabel: {
    fontSize: 12.5,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  personChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 40,
    paddingLeft: 5,
    paddingRight: 10,
    borderRadius: Radii.pill,
    backgroundColor: palette.surfaceMuted,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  personChipActive: {
    backgroundColor: palette.forest,
    borderColor: palette.forest,
  },
  personChipText: {
    fontSize: 12.5,
  },
  splitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  allToggle: {
    textDecorationLine: 'underline',
  },
  splitChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    backgroundColor: palette.surfaceMuted,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  splitChipActive: {
    backgroundColor: palette.limeSoft,
    borderColor: palette.limeDeep,
  },
  checkCircle: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: palette.surfaceStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
  },
  checkCircleActive: {
    backgroundColor: palette.lime,
    borderColor: palette.limeDeep,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: palette.limeSoft,
    borderRadius: Radii.md,
    padding: 14,
  },
  previewIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: palette.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewText: {
    flex: 1,
    gap: 1,
  },
  previewAmount: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: palette.ink,
    fontVariant: ['tabular-nums'],
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hintScroll: {
    maxHeight: 18,
  },
});
