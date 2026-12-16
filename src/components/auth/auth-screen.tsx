import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { PrimaryButton } from '@/components/ui/primary-button';
import { TextField } from '@/components/ui/text-field';
import { Fonts, Radii, type PaletteType } from '@/constants/theme';
import { DEMO_PASSWORD, DEMO_PHONE, DEMO_PHONE_DISPLAY } from '@/data/storage';
import { useAppStore } from '@/store/app-store';
import { useTheme, useThemedStyles } from '@/theme/theme-provider';

type Mode = 'signin' | 'signup';

export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, toggle } = useTheme();
  const { palette, styles } = useThemedStyles(createStyles);
  const { signIn, signUp, hasDemoAccount, cloudMode, onboardCloud } = useAppStore();

  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setPassword('');
    setConfirmPassword('');
  };

  const submit = async () => {
    if (busy) return;
    setError('');

    if (cloudMode) {
      setBusy(true);
      try {
        const result = await onboardCloud(name, username);
        if (!result.ok) setError(result.error);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    setBusy(true);
    try {
      const result =
        mode === 'signin'
          ? await signIn(username || phone, password)
          : await signUp({ name, username, phone, password });
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const loginDemo = async () => {
    if (busy) return;
    setError('');
    setMode('signin');
    setUsername(DEMO_PHONE);
    setPassword(DEMO_PASSWORD);
    setBusy(true);
    try {
      const result = await signIn(DEMO_PHONE, DEMO_PASSWORD);
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.root}>
      <View style={styles.glowTop} />
      <View style={styles.glowBottom} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          <View style={styles.topRow}>
            <View style={styles.brand}>
              <View style={styles.brandMark}>
                <View style={styles.brandDot} />
                <View style={styles.brandBar} />
              </View>
              <AppText style={styles.brandName}>splitly</AppText>
            </View>
            <IconButton
              icon={isDark ? 'sunny-outline' : 'moon-outline'}
              onPress={toggle}
              size={40}
              iconSize={19}
              backgroundColor={palette.surface}
              style={styles.themeButton}
              accessibilityLabel="Переключить тему"
            />
          </View>

          <View style={styles.hero}>
            <View style={styles.heroBadge}>
              <Ionicons name="sparkles" size={12} color={palette.onAccent} />
              <AppText variant="caption" color={palette.onAccent}>
                поездки без споров о деньгах
              </AppText>
            </View>
            <AppText variant="display" style={styles.heroTitle}>
              {cloudMode || mode === 'signup' ? 'Привет, Splitly' : 'С возвращением'}
            </AppText>
            <AppText variant="body" color={palette.muted} style={styles.heroSubtitle}>
              {cloudMode
                ? 'Придумайте имя и @username — поездки будут синхронизироваться между устройствами, а друзья найдут вас по нику.'
                : mode === 'signin'
                  ? 'Войдите, чтобы вернуться к поездкам, друзьям и расчётам.'
                  : 'Создайте аккаунт — и приглашайте друзей по @username.'}
            </AppText>
          </View>

          {cloudMode ? (
            <View style={styles.formCard}>
              <TextField
                label="Имя"
                placeholder="Как вас зовут"
                value={name}
                onChangeText={(value) => {
                  setName(value);
                  if (error) setError('');
                }}
                autoCapitalize="words"
                autoComplete="name"
              />
              <TextField
                label="Username"
                placeholder="anya_travels"
                value={username}
                onChangeText={(value) => {
                  setUsername(value.replace(/^@+/, '').toLocaleLowerCase('en-US'));
                  if (error) setError('');
                }}
                autoCapitalize="none"
                autoCorrect={false}
                hint="3–20 символов: латиница, цифры и «_». Друзья найдут вас по @username."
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

              <PrimaryButton
                label={busy ? 'Создаём профиль…' : 'Начать пользоваться'}
                icon="sparkles-outline"
                variant="lime"
                disabled={busy}
                onPress={() => void submit()}
              />

              <View style={styles.cloudNote}>
                <Ionicons name="cloud-done-outline" size={15} color={palette.green} />
                <AppText variant="caption" color={palette.muted} style={styles.localNoteText}>
                  Поездки, друзья и траты синхронизируются между устройствами. Аккаунт
                  создаётся автоматически и привязан к этому устройству — вход по email
                  добавим позже.
                </AppText>
              </View>
            </View>
          ) : (
          <View style={styles.formCard}>
            {mode === 'signup' ? (
              <>
                <TextField
                  label="Имя"
                  placeholder="Как вас зовут"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  autoComplete="name"
                />
                <TextField
                  label="Username"
                  placeholder="anya_travels"
                  value={username}
                  onChangeText={(value) =>
                    setUsername(value.replace(/^@+/, '').toLocaleLowerCase('en-US'))
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  hint="3–20 символов: латиница, цифры и «_». Друзья найдут вас по @username."
                />
                <TextField
                  label="Телефон"
                  placeholder="+7 999 000-00-00"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                />
              </>
            ) : (
              <TextField
                label="Телефон или @username"
                placeholder="+7 999 000-00-00"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
              />
            )}

            <TextField
              label="Пароль"
              placeholder="Минимум 6 символов"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              onSubmitEditing={() => void submit()}
              returnKeyType="go"
            />

            {mode === 'signup' ? (
              <TextField
                label="Повторите пароль"
                placeholder="Ещё раз"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                onSubmitEditing={() => void submit()}
                returnKeyType="go"
              />
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={palette.coral} />
                <AppText variant="small" color={palette.coral} style={styles.errorText}>
                  {error}
                </AppText>
              </View>
            ) : null}

            <PrimaryButton
              label={
                busy
                  ? 'Подождите…'
                  : mode === 'signin'
                    ? 'Войти'
                    : 'Создать аккаунт'
              }
              icon={mode === 'signin' ? 'log-in-outline' : 'person-add-outline'}
              variant="lime"
              disabled={busy}
              onPress={() => void submit()}
            />

            <Pressable
              onPress={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
              style={({ pressed }) => [styles.modeLink, pressed && { opacity: 0.65 }]}>
              <AppText variant="small" color={palette.muted}>
                {mode === 'signin' ? 'Ещё нет аккаунта?' : 'Уже есть аккаунт?'}{' '}
              </AppText>
              <AppText variant="smallStrong">
                {mode === 'signin' ? 'Создать' : 'Войти'}
              </AppText>
            </Pressable>
          </View>
          )}

          {!cloudMode && hasDemoAccount ? (
            <Pressable
              onPress={() => void loginDemo()}
              disabled={busy}
              style={({ pressed }) => [styles.demoCard, pressed && { opacity: 0.8 }]}>
              <View style={styles.demoIcon}>
                <Ionicons name="rocket-outline" size={19} color={palette.onAccent} />
              </View>
              <View style={styles.demoText}>
                <AppText variant="bodyStrong">Посмотреть демо</AppText>
                <AppText variant="caption" color={palette.muted}>
                  {DEMO_PHONE_DISPLAY} · пароль {DEMO_PASSWORD}
                </AppText>
              </View>
              <Ionicons name="arrow-forward" size={17} color={palette.ink} />
            </Pressable>
          ) : null}

          {!cloudMode ? (
            <View style={styles.localNote}>
              <Ionicons name="phone-portrait-outline" size={14} color={palette.muted} />
              <AppText variant="caption" color={palette.muted} style={styles.localNoteText}>
                Локальный прототип: аккаунты и данные хранятся только на этом устройстве.
                Настоящий вход по SMS и общий поиск людей появятся после подключения сервера.
              </AppText>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (palette: PaletteType) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: palette.canvas,
      // Decorative glows stick out past the edges; clip them so narrow
      // screens (320 px) don't get horizontal scrolling.
      overflow: 'hidden',
    },
    glowTop: {
      position: 'absolute',
      width: 260,
      height: 260,
      borderRadius: 130,
      backgroundColor: palette.limeSoft,
      top: -110,
      right: -90,
      opacity: 0.8,
    },
    glowBottom: {
      position: 'absolute',
      width: 220,
      height: 220,
      borderRadius: 110,
      backgroundColor: palette.surfaceMuted,
      bottom: -90,
      left: -80,
    },
    content: {
      flexGrow: 1,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    inner: {
      width: '100%',
      maxWidth: 440,
      gap: 22,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    brandMark: {
      width: 38,
      height: 38,
      borderRadius: 13,
      backgroundColor: palette.forest,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    brandDot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: palette.lime,
      position: 'absolute',
      left: 8,
      top: 8,
    },
    brandBar: {
      width: 20,
      height: 5,
      borderRadius: 3,
      backgroundColor: palette.white,
      position: 'absolute',
      right: 5,
      bottom: 9,
      transform: [{ rotate: '-38deg' }],
    },
    brandName: {
      fontFamily: Fonts.extrabold,
      fontSize: 22,
      letterSpacing: -0.9,
      color: palette.ink,
    },
    themeButton: {
      borderWidth: 1,
      borderColor: palette.line,
    },
    hero: {
      gap: 8,
    },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      alignSelf: 'flex-start',
      backgroundColor: palette.lime,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
      marginBottom: 4,
    },
    heroTitle: {
      fontSize: 38,
      lineHeight: 42,
    },
    heroSubtitle: {
      maxWidth: 360,
      lineHeight: 22,
    },
    formCard: {
      backgroundColor: palette.surface,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: palette.line,
      padding: 18,
      gap: 14,
      shadowColor: '#1A211C',
      shadowOpacity: 0.06,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
      elevation: 3,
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
    modeLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 30,
    },
    demoCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      padding: 13,
    },
    demoIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    demoText: {
      flex: 1,
      gap: 1,
    },
    localNote: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      paddingHorizontal: 6,
    },
    localNoteText: {
      flex: 1,
      lineHeight: 16,
    },
    cloudNote: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.md,
      paddingHorizontal: 11,
      paddingVertical: 9,
    },
  });
