import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Trip } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { Radii, type PaletteType } from '@/constants/theme';
import { useThemedStyles } from '@/theme/theme-provider';

const EMOJIS = ['🌊', '⛰️', '🏙️', '🏝️', '🚗', '🎿', '🛳️', '🏕️', '🎡', '🗺️'];

type TripFormValues = {
  name: string;
  destination: string;
  emoji: string;
};

type TripFormSheetProps = {
  visible: boolean;
  initial?: Trip | null;
  onClose: () => void;
  onSubmit: (values: TripFormValues) => void;
};

function TripFormSheetContent({ visible, initial, onClose, onSubmit }: TripFormSheetProps) {
  const { styles } = useThemedStyles(createStyles);
  const [name, setName] = useState(initial?.name ?? '');
  const [destination, setDestination] = useState(initial?.destination ?? '');
  const [emoji, setEmoji] = useState(initial?.emoji ?? EMOJIS[0]);
  const [error, setError] = useState('');

  const submit = () => {
    if (!name.trim()) {
      setError('Дайте поездке название');
      return;
    }
    onSubmit({ name: name.trim(), destination: destination.trim(), emoji });
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={initial ? 'Редактировать поездку' : 'Новая поездка'}
      subtitle="Название и настроение — всё остальное посчитаем сами."
      footer={
        <PrimaryButton
          label={initial ? 'Сохранить изменения' : 'Создать поездку'}
          icon={initial ? 'checkmark' : 'add'}
          variant="dark"
          onPress={submit}
        />
      }>
      <View style={styles.emojiGrid}>
        {EMOJIS.map((item) => (
          <Pressable
            key={item}
            onPress={() => setEmoji(item)}
            style={({ pressed }) => [
              styles.emojiButton,
              emoji === item && styles.emojiButtonActive,
              pressed && { opacity: 0.75 },
            ]}>
            <AppText style={styles.emoji}>{item}</AppText>
          </Pressable>
        ))}
      </View>

      <TextField
        label="Название"
        placeholder="Например, Барселона"
        value={name}
        onChangeText={(value) => {
          setName(value);
          if (error) setError('');
        }}
        error={error}
        returnKeyType="next"
      />
      <TextField
        label="Направление"
        placeholder="Испания, выходные с друзьями…"
        value={destination}
        onChangeText={setDestination}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
    </Sheet>
  );
}

export function TripFormSheet(props: TripFormSheetProps) {
  return (
    <TripFormSheetContent
      key={`${props.visible}-${props.initial?.id ?? 'new'}`}
      {...props}
    />
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    emojiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    emojiButton: {
      width: 48,
      height: 48,
      borderRadius: Radii.md,
      backgroundColor: palette.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    emojiButtonActive: {
      backgroundColor: palette.limeSoft,
      borderColor: palette.ink,
    },
    emoji: {
      fontSize: 22,
      lineHeight: 28,
    },
  });
