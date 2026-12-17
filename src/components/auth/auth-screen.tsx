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
import {
  DEMO_LOGIN,
  DEMO_PASSWORD,
  displayUsername,
  isValidLogin,
  isValidUsername,
  normalizeLogin,
  normalizeUsername,
} from '@/data/storage';
import { useAppStore } from '@/store/app-store';
import { useTheme, useThemedStyles } from '@/theme/theme-provider';

type Mode = 'signin' | 'signup';

export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, toggle } = useTheme();
  const { palette, styles } = useThemedStyles(createStyles);
  const {
    signIn,
    signUp,
    migrateLegacyAccount,
    hasDemoAccount,
    cloudMode,
    legacyAccount,
  } = useAppStore();

  const [mode, setMode] = useState<Mode>('signin');
  const [legacyOpen, setLegacyOpen] = useState(true);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const legacyMode = cloudMode && legacyAccount !== null && legacyOpen;

  const switchMode = (next: Mode) => {
    setMode(next);
    setLegacyOpen(false);
    setError('');
    setLogin('');
    setPassword('');
    setConfirmPassword('');
  };

  const clearError = () => {
    if (error) setError('');
  };

  const submitSignIn = async () => {
    if (busy) return;
    setError('');
    if (!login.trim()) {
      setError('Введите логин.');
      return;
    }
    if (!password) {
      setError('Введите пароль.');
      return;
    }
    setBusy(true);
    try {
      const result = await signIn(login, password);
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const submitSignUp = async () => {
    if (busy) return;
    setError('');
    const trimmedName = name.trim();
    const normalizedUsername = normalizeUsername(username);
    const normalizedLogin = normalizeLogin(login);

    if (trimmedName.length < 2) {
      setError('Введите имя — хотя бы два символа.');
      return;
    }
    if (trimmedName.length > 60) {
      setError('Имя слишком длинное — до 60 символов.');
      return;
    }
    if (!isValidLogin(normalizedLogin)) {
      setError('Логин: 3–30 символов, латиница, цифры и «_».');
      return;
    }
    if (!isValidUsername(normalizedUsername)) {
      setError('Username: 3–20 символов, латиница, цифры и «_».');
      return;
    }
    if (password.length < 6) {
      setError('Пароль должен быть не короче 6 символов.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    setBusy(true);
    try {
      const result = await signUp({
        name: trimmedName,
        username: normalizedUsername,
        login: normalizedLogin,
        password,
      });
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const submitLegacy = async () => {
    if (busy) return;
    setError('');
    const normalizedLogin = normalizeLogin(login);
    if (!isValidLogin(normalizedLogin)) {
      setError('Логин: 3–30 символов, латиница, цифры и «_».');
      return;
    }
    if (password.length < 6) {
      setError('Пароль должен быть не короче 6 символов.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Пароли не совпадают.');
      return;
    }

    setBusy(true);
    try {
      const result = await migrateLegacyAccount(normalizedLogin, password);
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (legacyMode) {
      await submitLegacy();
    } else if (mode === 'signin') {
      await submitSignIn();
    } else {
      await submitSignUp();
    }
  };

  const loginDemo = async () => {
    if (busy) return;
    setError('');
    setLegacyOpen(false);
    setMode('signin');
    setLogin(DEMO_LOGIN);
    setPassword(DEMO_PASSWORD);
    setBusy(true);
    try {
      const result = await signIn(DEMO_LOGIN, DEMO_PASSWORD);
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const heroTitle = legacyMode
    ? 'Сохраните аккаунт'
    : mode === 'signup'
      ? 'Привет, Splitly'
      : 'С возвращением';

  const heroSubtitle = legacyMode
    ? 'На этом устройстве остался старый аккаунт без логина и пароля. Придумайте их — поездки, друзья и заявки сохранятся.'
    : mode === 'signup'
      ? cloudMode
        ? 'Создайте аккаунт с логином и паролем — поездки будут синхронизироваться между устройствами, а друзья найдут вас по @username.'
        : 'Создайте аккаунт с логином и паролем — и приглашайте друзей по @username.'
      : 'Войдите по логину и паролю, чтобы вернуться к поездкам, друзьям и расчётам.';

  const errorBox = error ? (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle" size={16} color={palette.coral} />
      <AppText variant="small" color={palette.coral} style={styles.errorText}>
        {error}
      </AppText>
    </View>
  ) : null;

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
              {heroTitle}
            </AppText>
            <AppText variant="body" color={palette.muted} style={styles.heroSubtitle}>
              {heroSubtitle}
            </AppText>
          </View>

          {legacyMode && legacyAccount ? (
            <View style={styles.formCard}>
              <View style={styles.legacyCard}>
                <View style={styles.legacyIcon}>
                  <Ionicons name="person-outline" size={20} color={palette.onAccent} />
                </View>
                <View style={styles.legacyText}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {legacyAccount.name}
                  </AppText>
                  <AppText variant="caption" color={palette.muted} numberOfLines={1}>
                    {displayUsername(legacyAccount.username) || 'без username'} · старый
                    аккаунт
                  </AppText>
                </View>
              </View>

              <TextField
                label="Логин"
                placeholder="Придумайте логин для входа"
                value={login}
                onChangeText={(value) => {
                  setLogin(value.replace(/\s+/g, '').toLocaleLowerCase('en-US'));
                  clearError();
                }}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                hint="3–30 символов: латиница, цифры и «_». По нему вы будете входить в аккаунт."
              />
              <TextField
                label="Пароль"
                placeholder="Минимум 6 символов"
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  clearError();
                }}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
              />
              <TextField
                label="Повторите пароль"
                placeholder="Ещё раз"
                value={confirmPassword}
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  clearError();
                }}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                onSubmitEditing={() => void submit()}
                returnKeyType="go"
              />

              {errorBox}

              <PrimaryButton
                label={busy ? 'Сохраняем…' : 'Сохранить и войти'}
                icon="shield-checkmark-outline"
                variant="lime"
                disabled={busy}
                onPress={() => void submit()}
              />

              <Pressable
                onPress={() => {
                  setLegacyOpen(false);
                  setMode('signin');
                  setError('');
                  setLogin('');
                  setPassword('');
                  setConfirmPassword('');
                }}
                style={({ pressed }) => [styles.modeLink, pressed && { opacity: 0.65 }]}>
                <AppText variant="smallStrong">
                  Войти в другой аккаунт или зарегистрироваться
                </AppText>
              </Pressable>
            </View>
          ) : (
            <View style={styles.formCard}>
              {mode === 'signup' ? (
                <>
                  <TextField
                    label="Имя"
                    placeholder="Как вас зовут"
                    value={name}
                    onChangeText={(value) => {
                      setName(value);
                      clearError();
                    }}
                    autoCapitalize="words"
                    autoComplete="name"
                  />
                  <TextField
                    label="Username"
                    placeholder="Username для поиска"
                    value={username}
                    onChangeText={(value) => {
                      setUsername(value.replace(/^@+/, '').toLocaleLowerCase('en-US'));
                      clearError();
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    hint="3–20 символов: латиница, цифры и «_». По нему вас будут искать друзья."
                  />
                  <TextField
                    label="Логин"
                    placeholder="Придумайте логин для входа"
                    value={login}
                    onChangeText={(value) => {
                      setLogin(value.replace(/\s+/g, '').toLocaleLowerCase('en-US'));
                      clearError();
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                    hint="Для входа. 3–30 символов: латиница, цифры и «_». Это не @username — логин видите только вы."
                  />
                </>
              ) : (
                <TextField
                  label="Логин"
                  placeholder="Логин для входа"
                  value={login}
                  onChangeText={(value) => {
                    setLogin(value.replace(/\s+/g, '').toLocaleLowerCase('en-US'));
                    clearError();
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username"
                  hint="Логин, который вы указали при регистрации."
                />
              )}

              <TextField
                label="Пароль"
                placeholder={mode === 'signin' ? 'Ваш пароль' : 'Минимум 6 символов'}
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  clearError();
                }}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                onSubmitEditing={() => {
                  if (mode === 'signin') void submit();
                }}
                returnKeyType={mode === 'signin' ? 'go' : 'next'}
              />

              {mode === 'signup' ? (
                <TextField
                  label="Повторите пароль"
                  placeholder="Ещё раз"
                  value={confirmPassword}
                  onChangeText={(value) => {
                    setConfirmPassword(value);
                    clearError();
                  }}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="new-password"
                  onSubmitEditing={() => void submit()}
                  returnKeyType="go"
                />
              ) : null}

              {errorBox}

              <PrimaryButton
                label={
                  busy
                    ? mode === 'signin'
                      ? 'Входим…'
                      : 'Создаём аккаунт…'
                    : mode === 'signin'
                      ? 'Войти'
                      : 'Создать аккаунт'
                }
                icon={mode === 'signin' ? 'log-in-outline' : 'person-add-outline'}
                variant="lime"
                disabled={busy}
                onPress={() => void submit()}
              />

              {mode === 'signin' ? (
                <>
                  <PrimaryButton
                    label="Зарегистрироваться"
                    icon="person-add-outline"
                    variant="light"
                    disabled={busy}
                    onPress={() => switchMode('signup')}
                  />
                  <AppText variant="caption" color={palette.muted} style={styles.modeHint}>
                    Нет аккаунта? Нажмите «Зарегистрироваться» — понадобятся имя, @username
                    для поиска, логин для входа и пароль.
                  </AppText>
                </>
              ) : (
                <>
                  <PrimaryButton
                    label="У меня уже есть аккаунт"
                    icon="log-in-outline"
                    variant="light"
                    disabled={busy}
                    onPress={() => switchMode('signin')}
                  />
                  <AppText variant="caption" color={palette.muted} style={styles.modeHint}>
                    Логин нужен для входа и не показывается другим. Username — для поиска:
                    по нему вас найдут друзья.
                  </AppText>
                </>
              )}
            </View>
          )}

          {!legacyMode && cloudMode && legacyAccount ? (
            <Pressable
              onPress={() => {
                setLegacyOpen(true);
                setError('');
                setPassword('');
                setConfirmPassword('');
              }}
              style={({ pressed }) => [styles.legacyLink, pressed && { opacity: 0.75 }]}>
              <Ionicons name="shield-checkmark-outline" size={17} color={palette.ink} />
              <View style={styles.legacyLinkText}>
                <AppText variant="smallStrong">Сохранить старый аккаунт</AppText>
                <AppText variant="caption" color={palette.muted} numberOfLines={1}>
                  {legacyAccount.name} · {displayUsername(legacyAccount.username) || 'без username'}
                </AppText>
              </View>
              <Ionicons name="arrow-forward" size={16} color={palette.ink} />
            </Pressable>
          ) : null}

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
                  логин {DEMO_LOGIN} · пароль {DEMO_PASSWORD}
                </AppText>
              </View>
              <Ionicons name="arrow-forward" size={17} color={palette.ink} />
            </Pressable>
          ) : null}

          {cloudMode ? (
            <View style={styles.localNote}>
              <Ionicons name="cloud-done-outline" size={14} color={palette.green} />
              <AppText variant="caption" color={palette.muted} style={styles.localNoteText}>
                Аккаунт синхронизируется между устройствами. При каждом запуске приложения
                нужно войти заново по логину и паролю.
              </AppText>
            </View>
          ) : (
            <View style={styles.localNote}>
              <Ionicons name="phone-portrait-outline" size={14} color={palette.muted} />
              <AppText variant="caption" color={palette.muted} style={styles.localNoteText}>
                Локальный прототип: аккаунты и данные хранятся только на этом устройстве.
                Вход — по логину и паролю.
              </AppText>
            </View>
          )}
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
    legacyCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      backgroundColor: palette.surfaceMuted,
      borderRadius: Radii.lg,
      padding: 12,
    },
    legacyIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: palette.lime,
      alignItems: 'center',
      justifyContent: 'center',
    },
    legacyText: {
      flex: 1,
      gap: 1,
    },
    legacyLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      backgroundColor: palette.surface,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: palette.line,
      paddingHorizontal: 13,
      paddingVertical: 11,
    },
    legacyLinkText: {
      flex: 1,
      gap: 1,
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
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 30,
      paddingHorizontal: 8,
    },
    modeHint: {
      textAlign: 'center',
      lineHeight: 17,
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
