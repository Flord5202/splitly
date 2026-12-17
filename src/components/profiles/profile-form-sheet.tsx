import { Ionicons } from '@expo/vector-icons';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Profile, displayUsername, isValidPhone, isValidUsername, normalizePhone, normalizeUsername, sameName } from '@/data/storage';
import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { AVATAR_COLORS, Fonts, Radii, type PaletteType } from '@/constants/theme';
import { formatMoney, pluralize } from '@/lib/money';
import { getTripTheme } from '@/lib/trip-themes';
import { useThemedStyles } from '@/theme/theme-provider';

export type ProfileFormValues = {
  name: string;
  username: string;
  phone: string;
  email: string;
  color: string;
  avatarUri?: string;
};

export type ProfileTripSummary = {
  id: string;
  name: string;
  destination?: string;
  emoji?: string;
  total: number;
  participants: number;
};

type ProfileFormSheetProps = {
  visible: boolean;
  initial: Profile | null;
  profiles: Profile[];
  trips?: ProfileTripSummary[];
  onOpenTrip?: (tripId: string) => void;
  onClose: () => void;
  onSubmit: (values: ProfileFormValues) => boolean;
  /** Phone is optional personal info and is not used to sign in. */
  phoneOptional?: boolean;
};

function ProfileFormSheetContent({
  visible,
  initial,
  profiles,
  trips = [],
  onOpenTrip,
  onClose,
  onSubmit,
  phoneOptional = true,
}: ProfileFormSheetProps) {
  const { palette, styles } = useThemedStyles(createStyles);
  const [name, setName] = useState(initial?.name ?? '');
  const [username, setUsername] = useState(normalizeUsername(initial?.username ?? ''));
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [color, setColor] = useState<string>(initial?.color ?? AVATAR_COLORS[0]);
  const [avatarUri, setAvatarUri] = useState<string | undefined>(initial?.avatarUri);
  const [nameError, setNameError] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [picking, setPicking] = useState(false);

  const submit = () => {
    const trimmedName = name.trim();
    const normalizedUsername = normalizeUsername(username);
    const normalizedPhone = normalizePhone(phone);
    let valid = true;

    setNameError('');
    setUsernameError('');
    setPhoneError('');
    setSaveError('');

    if (trimmedName.length < 2) {
      setNameError('Введите имя — хотя бы два символа.');
      valid = false;
    } else if (
      profiles.some(
        (profile) => profile.id !== initial?.id && sameName(profile.name, trimmedName),
      )
    ) {
      setNameError('Это имя уже занято. Добавьте фамилию или измените имя.');
      valid = false;
    }
    if (!isValidUsername(normalizedUsername)) {
      setUsernameError('3–20 символов: латиница, цифры и «_».');
      valid = false;
    } else if (
      profiles.some(
        (profile) =>
          profile.id !== initial?.id &&
          normalizeUsername(profile.username ?? '') === normalizedUsername,
      )
    ) {
      setUsernameError(`@${normalizedUsername} уже занят.`);
      valid = false;
    }
    if (phoneOptional && normalizedPhone === '') {
      // Phone is optional; sign-in uses the separate login.
    } else if (!isValidPhone(normalizedPhone)) {
      setPhoneError('Введите номер телефона полностью.');
      valid = false;
    } else if (
      profiles.some(
        (profile) => profile.id !== initial?.id && profile.phone === normalizedPhone,
      )
    ) {
      setPhoneError('Этот номер уже привязан к другому аккаунту.');
      valid = false;
    }

    if (!valid) return;

    const saved = onSubmit({
      name: trimmedName,
      username: normalizedUsername,
      phone: normalizedPhone,
      email: email.trim(),
      color,
      avatarUri,
    });
    if (!saved) setSaveError('Не удалось сохранить профиль. Проверьте данные.');
  };

  const pickAvatar = async () => {
    if (picking) return;
    setPicking(true);
    setPhotoError('');
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setPhotoError('Разрешите доступ к галерее в настройках');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
        base64: Platform.OS === 'web',
      });

      const asset = result.canceled ? undefined : result.assets[0];
      if (!asset) return;

      const source =
        Platform.OS === 'web' && asset.base64
          ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`
          : asset.uri;

      const context = ImageManipulator.manipulate(source);
      context.resize({ width: 320 });
      const image = await context.renderAsync();
      const saved = await image.saveAsync({
        compress: 0.72,
        format: SaveFormat.JPEG,
        base64: true,
      });

      if (saved.base64) {
        setAvatarUri(`data:image/jpeg;base64,${saved.base64}`);
      }
    } catch (pickError) {
      console.error('Ошибка выбора фото', pickError);
      setPhotoError('Не удалось загрузить фото. Попробуйте другое.');
    } finally {
      setPicking(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Мой профиль"
      subtitle="Имя и фото видны друзьям в поездках и расчётах."
      footer={
        <PrimaryButton
          label="Сохранить профиль"
          icon="checkmark"
          onPress={submit}
        />
      }>
      <View style={styles.preview}>
        <Pressable
          onPress={() => void pickAvatar()}
          accessibilityLabel="Выбрать фото профиля"
          style={({ pressed }) => [styles.avatarButton, pressed && { opacity: 0.8 }]}>
          <Avatar
            name={name || initial?.name || '?'}
            color={color}
            avatarUri={avatarUri}
            size={76}
            ringColor={palette.surfaceStrong}
          />
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={14} color={palette.onAccent} />
          </View>
        </Pressable>
        <View style={styles.previewText}>
          <AppText variant="subheading">{name || 'Ваше имя'}</AppText>
          <AppText variant="small" color={palette.muted}>
            {displayUsername(username) || '@username'}
          </AppText>
          <View style={styles.currentPill}>
            <Ionicons name="checkmark-circle" size={12} color={palette.onAccent} />
            <AppText variant="caption" color={palette.onAccent}>
              это ваш аккаунт
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.photoActions}>
        <Pressable
          onPress={() => void pickAvatar()}
          disabled={picking}
          style={({ pressed }) => [
            styles.photoButton,
            pressed && { opacity: 0.7 },
            picking && { opacity: 0.5 },
          ]}>
          <Ionicons name="images-outline" size={16} color={palette.ink} />
          <AppText variant="smallStrong">
            {picking ? 'Загружаем фото…' : avatarUri ? 'Сменить фото' : 'Выбрать из галереи'}
          </AppText>
        </Pressable>
        {avatarUri ? (
          <Pressable
            onPress={() => setAvatarUri(undefined)}
            style={({ pressed }) => [styles.removePhoto, pressed && { opacity: 0.6 }]}>
            <Ionicons name="close-circle-outline" size={15} color={palette.coral} />
            <AppText variant="smallStrong" color={palette.coral}>
              Убрать
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {photoError ? (
        <AppText variant="caption" color={palette.coral}>
          {photoError}
        </AppText>
      ) : null}

      {trips.length > 0 ? (
        <View style={styles.tripsBlock}>
          <View style={styles.tripsHeader}>
            <AppText variant="label" color={palette.muted}>
              Мои поездки
            </AppText>
            <View style={styles.tripsBadge}>
              <AppText variant="caption" color={palette.inkSoft}>
                {trips.length}
              </AppText>
            </View>
          </View>

          <View style={styles.tripList}>
            {trips.map((trip) => {
              const theme = getTripTheme(trip.id);
              return (
                <Pressable
                  key={trip.id}
                  onPress={() => onOpenTrip?.(trip.id)}
                  accessibilityLabel={`Открыть поездку ${trip.name}`}
                  style={({ pressed }) => [styles.tripRow, pressed && { opacity: 0.7 }]}>
                  <View style={[styles.tripEmoji, { backgroundColor: theme.softAccent }]}>
                    <AppText style={styles.tripEmojiText}>{trip.emoji || '🧳'}</AppText>
                  </View>
                  <View style={styles.tripText}>
                    <AppText variant="bodyStrong" numberOfLines={1}>
                      {trip.name}
                    </AppText>
                    <AppText variant="caption" color={palette.muted} numberOfLines={1}>
                      {trip.destination || 'Без направления'} · {trip.participants}{' '}
                      {pluralize(trip.participants, 'участник', 'участника', 'участников')}
                    </AppText>
                  </View>
                  <View style={styles.tripRight}>
                    <AppText style={styles.tripTotal}>{formatMoney(trip.total)}</AppText>
                    <Ionicons name="arrow-forward" size={13} color={palette.muted} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.field}>
        <AppText variant="label" color={palette.muted}>
          Цвет аватара
        </AppText>
        <View style={styles.swatches}>
          {AVATAR_COLORS.map((swatch) => {
            const active = color === swatch;
            return (
              <Pressable
                key={swatch}
                onPress={() => setColor(swatch)}
                style={({ pressed }) => [
                  styles.swatch,
                  { backgroundColor: swatch },
                  active && styles.swatchActive,
                  pressed && { opacity: 0.75 },
                ]}
                accessibilityLabel={`Выбрать цвет ${swatch}`}>
                {active ? <Ionicons name="checkmark" size={16} color={palette.onAccent} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <TextField
        label="Имя"
        placeholder="Как вас зовут"
        value={name}
        onChangeText={(value) => {
          setName(value);
          if (nameError) setNameError('');
        }}
        error={nameError}
      />
      <TextField
        label="Username"
        placeholder="Username для поиска"
        value={username}
        onChangeText={(value) => {
          setUsername(value.replace(/^@+/, '').toLocaleLowerCase('en-US'));
          if (usernameError) setUsernameError('');
        }}
        autoCapitalize="none"
        autoCorrect={false}
        error={usernameError}
        hint={usernameError ? undefined : 'По нему вас будут искать друзья.'}
      />
      <TextField
        label="Телефон"
        placeholder={phoneOptional ? 'Можно указать позже' : '+7 999 000-00-00'}
        value={phone}
        onChangeText={(value) => {
          setPhone(value);
          if (phoneError) setPhoneError('');
        }}
        keyboardType="phone-pad"
        error={phoneError}
        hint={phoneOptional && !phoneError ? 'Необязательно. Не используется для входа.' : undefined}
      />
      <TextField
        label="Почта"
        placeholder="Можно указать позже"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        hint="Необязательно. Не используется для входа."
      />

      {saveError ? (
        <View style={styles.saveError}>
          <Ionicons name="alert-circle-outline" size={15} color={palette.coral} />
          <AppText variant="caption" color={palette.coral}>
            {saveError}
          </AppText>
        </View>
      ) : null}
    </Sheet>
  );
}

export function ProfileFormSheet(props: ProfileFormSheetProps) {
  return (
    <ProfileFormSheetContent
      key={`${props.visible}-${props.initial?.id ?? 'empty'}`}
      {...props}
    />
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    preview: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      padding: 16,
    },
    avatarButton: {
      borderRadius: 38,
    },
    cameraBadge: {
      position: 'absolute',
      right: -1,
      bottom: -1,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: palette.lime,
      borderWidth: 2,
      borderColor: palette.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewText: {
      flex: 1,
      gap: 2,
    },
    currentPill: {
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
    photoActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    photoButton: {
      flex: 1,
      height: 42,
      borderRadius: Radii.md,
      backgroundColor: palette.surfaceMuted,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
    },
    removePhoto: {
      height: 42,
      paddingHorizontal: 12,
      borderRadius: Radii.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    field: {
      gap: 9,
    },
    tripsBlock: {
      gap: 9,
    },
    tripsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    tripsBadge: {
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.pill,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    tripList: {
      gap: 6,
    },
    tripRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.md,
      paddingVertical: 8,
      paddingLeft: 8,
      paddingRight: 11,
    },
    tripEmoji: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tripEmojiText: {
      fontSize: 18,
      lineHeight: 23,
    },
    tripText: {
      flex: 1,
      gap: 1,
    },
    tripRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    tripTotal: {
      fontFamily: Fonts.bold,
      fontSize: 12.5,
      letterSpacing: -0.2,
      color: palette.ink,
      fontVariant: ['tabular-nums'],
    },
    swatches: {
      flexDirection: 'row',
      gap: 7,
    },
    swatch: {
      flex: 1,
      aspectRatio: 1,
      maxWidth: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    swatchActive: {
      borderColor: palette.ink,
    },
    saveError: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
  });
