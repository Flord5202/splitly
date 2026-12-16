import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { Trip, formatInviteCode, normalizeInviteCode } from '@/data/storage';
import { useThemedStyles } from '@/theme/theme-provider';

type InviteCardProps = {
  trip: Trip;
};

type WebNavigator = {
  clipboard?: { writeText: (text: string) => Promise<void> };
  share?: (data: { title?: string; text?: string }) => Promise<void>;
};

const getWebNavigator = (): WebNavigator | undefined => {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return undefined;
  return navigator as unknown as WebNavigator;
};

export function InviteCard({ trip }: InviteCardProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const [feedback, setFeedback] = useState<'copied' | 'manual' | ''>('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const code = normalizeInviteCode(trip.inviteCode ?? '');
  if (!code) return null;

  const web = getWebNavigator();
  const canNativeShare = Platform.OS !== 'web' || typeof web?.share === 'function';
  const message = `Присоединяйся к поездке «${trip.name}» в Splitly! Код приглашения: ${formatInviteCode(code)}`;

  const flash = (value: 'copied' | 'manual') => {
    setFeedback(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setFeedback(''), 2400);
  };

  const copyCode = async (): Promise<boolean> => {
    try {
      if (web?.clipboard) {
        await web.clipboard.writeText(code);
        return true;
      }
    } catch {
      // Clipboard can be blocked outside a secure context — fall through.
    }
    return false;
  };

  const share = async () => {
    if (Platform.OS !== 'web') {
      try {
        await Share.share({ message });
      } catch {
        // The user closed the system sheet; nothing to do.
      }
      return;
    }

    if (web?.share) {
      try {
        await web.share({ title: 'Splitly', text: message });
        return;
      } catch (error) {
        if ((error as { name?: string } | null)?.name === 'AbortError') return;
      }
    }

    const copied = await copyCode();
    flash(copied ? 'copied' : 'manual');
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.iconTile}>
          <Ionicons name="people-outline" size={19} color={palette.onAccent} />
        </View>
        <View style={styles.headText}>
          <AppText variant="bodyStrong">Пригласить друзей</AppText>
          <AppText variant="caption" color={palette.muted} style={styles.caption}>
            Введите этот код в Splitly на другом устройстве — поездка появится в списке.
          </AppText>
        </View>
      </View>

      <View style={styles.codeRow}>
        <Pressable
          onPress={() => void share()}
          accessibilityLabel={`Код приглашения ${code}`}
          style={({ pressed }) => [styles.codeChip, pressed && { opacity: 0.75 }]}>
          <Ionicons name="key-outline" size={15} color={palette.inkSoft} />
          <AppText style={styles.code}>{formatInviteCode(code)}</AppText>
        </Pressable>

        <Pressable
          onPress={() => void share()}
          accessibilityLabel={canNativeShare ? 'Поделиться кодом приглашения' : 'Скопировать код'}
          style={({ pressed }) => [styles.shareButton, pressed && { opacity: 0.85 }]}>
          <Ionicons
            name={canNativeShare ? 'share-outline' : 'copy-outline'}
            size={16}
            color={palette.white}
          />
          <AppText variant="smallStrong" color={palette.white}>
            {canNativeShare ? 'Поделиться' : 'Скопировать'}
          </AppText>
        </Pressable>
      </View>

      {feedback === 'copied' ? (
        <View style={styles.feedback}>
          <Ionicons name="checkmark-circle" size={14} color={palette.green} />
          <AppText variant="caption" color={palette.green}>
            Код скопирован
          </AppText>
        </View>
      ) : feedback === 'manual' ? (
        <View style={styles.feedback}>
          <Ionicons name="information-circle-outline" size={14} color={palette.muted} />
          <AppText variant="caption" color={palette.muted}>
            Буфер обмена недоступен — перепишите код вручную
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    card: {
      marginTop: 16,
      backgroundColor: palette.surface,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: palette.line,
      padding: 14,
      gap: 12,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    iconTile: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headText: {
      flex: 1,
      gap: 1,
    },
    caption: {
      lineHeight: 16,
    },
    codeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      flexWrap: 'wrap',
    },
    codeChip: {
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 44,
      paddingHorizontal: 14,
      borderRadius: Radii.md,
      backgroundColor: palette.surfaceMuted,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: palette.surfaceStrong,
    },
    code: {
      fontFamily: Fonts.extrabold,
      fontSize: 19,
      letterSpacing: 2.2,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
    shareButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      height: 44,
      paddingHorizontal: 15,
      borderRadius: Radii.md,
      backgroundColor: palette.forest,
    },
    feedback: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
  });
