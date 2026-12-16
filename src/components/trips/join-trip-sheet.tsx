import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { Radii, type PaletteType } from '@/constants/theme';
import { formatInviteCode, normalizeInviteCode } from '@/data/storage';
import { useAppStore } from '@/store/app-store';
import { useThemedStyles } from '@/theme/theme-provider';

type JoinTripSheetProps = {
  visible: boolean;
  onClose: () => void;
  onJoined: (tripId: string) => void;
};

function JoinTripSheetContent({ visible, onClose, onJoined }: JoinTripSheetProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const { joinTrip } = useAppStore();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setError('');
    if (code.length < 4) {
      setError('Введите код приглашения из 8 символов.');
      return;
    }
    setBusy(true);
    try {
      const result = await joinTrip(code);
      if (result.ok) {
        onJoined(result.tripId);
      } else {
        setError(result.error);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Присоединиться к поездке"
      subtitle="Введите код приглашения из 8 символов. Его покажет тот, кто уже создал поездку в Splitly."
      footer={
        <PrimaryButton
          label={busy ? 'Присоединяемся…' : 'Присоединиться'}
          icon="enter-outline"
          variant="lime"
          disabled={busy}
          onPress={() => void submit()}
        />
      }>
      <TextField
        label="Код приглашения"
        placeholder="ABCD-EFGH"
        value={formatInviteCode(code)}
        onChangeText={(value) => {
          setCode(normalizeInviteCode(value).slice(0, 8));
          if (error) setError('');
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={9}
        style={styles.input}
        onSubmitEditing={() => void submit()}
        returnKeyType="go"
      />

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={16} color={palette.coral} />
          <AppText variant="small" color={palette.coral} style={styles.errorText}>
            {error}
          </AppText>
        </View>
      ) : null}

      <View style={styles.hint}>
        <Ionicons name="information-circle-outline" size={16} color={palette.inkSoft} />
        <AppText variant="caption" color={palette.inkSoft} style={styles.hintText}>
          После присоединения поездка, участники и траты синхронизируются на всех
          устройствах.
        </AppText>
      </View>
    </Sheet>
  );
}

export function JoinTripSheet(props: JoinTripSheetProps) {
  return <JoinTripSheetContent key={String(props.visible)} {...props} />;
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    input: {
      textTransform: 'uppercase',
      letterSpacing: 1.6,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      backgroundColor: palette.coralSoft,
      borderRadius: Radii.md,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    errorText: {
      flex: 1,
      lineHeight: 17,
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
