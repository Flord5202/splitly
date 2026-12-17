import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

import { avatarColor } from '@/constants/theme';
import {
  AllDetails,
  Expense,
  Profile,
  Trip,
  TripDetails,
  generateInviteCode,
  isValidLogin,
  isValidUsername,
  normalizeInviteCode,
  normalizeLogin,
  normalizeUsername,
} from '@/data/storage';

// Cloud mode is enabled by setting these in `.env.local` (see `.env.example`).
// Without them the app keeps working as a local-only prototype.
const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

export const isCloudConfigured =
  /^https:\/\/.+\.supabase\.co\/?$/.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;

export const SUPABASE_PROJECT_URL = SUPABASE_URL;

export type CloudErrorCode =
  | 'network'
  | 'auth'
  | 'login_taken'
  | 'username_taken'
  | 'trip_not_found'
  | 'not_found'
  | 'forbidden'
  | 'unknown';

export class CloudError extends Error {
  code: CloudErrorCode;

  constructor(code: CloudErrorCode, message: string) {
    super(message);
    this.name = 'CloudError';
    this.code = code;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: string) => UUID_RE.test(value);

let client: SupabaseClient | null = null;

const fetchWithTimeout = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

export const getSupabase = (): SupabaseClient | null => {
  if (!isCloudConfigured) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
      global: {
        fetch: fetchWithTimeout,
      },
    });
  }
  return client;
};

// --- Rows and mappers ---

export type ProfileRow = {
  id: string;
  username: string;
  login: string | null;
  name: string;
  color: string;
  avatar_uri: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
};

export type TripRow = {
  id: string;
  owner_id: string;
  name: string;
  destination: string | null;
  emoji: string | null;
  status: string;
  completed_at: string | null;
  details: TripDetails | null;
  invite_code: string;
  created_at: string;
  updated_at: string;
};

export type SearchProfileRow = {
  id: string;
  username: string;
  name: string;
  color: string;
  avatar_uri: string | null;
};

const toMs = (value?: string | null) => (value ? Date.parse(value) : undefined);

export const rowToProfile = (row: ProfileRow): Profile => ({
  id: row.id,
  name: row.name,
  username: row.username,
  login: row.login ?? undefined,
  color: row.color,
  avatarUri: row.avatar_uri ?? undefined,
  phone: row.phone ?? undefined,
  email: row.email ?? undefined,
  createdAt: toMs(row.created_at),
  updatedAt: toMs(row.updated_at),
});

export const rowToTrip = (row: TripRow): Trip => ({
  id: row.id,
  ownerId: row.owner_id,
  name: row.name,
  destination: row.destination ?? undefined,
  emoji: row.emoji ?? undefined,
  status: row.status === 'completed' ? 'completed' : 'active',
  completedAt: toMs(row.completed_at),
  createdAt: toMs(row.created_at),
  updatedAt: toMs(row.updated_at),
  inviteCode: row.invite_code,
});

export const rowToDetails = (row: TripRow): TripDetails => {
  const details = row.details;
  return {
    participants: Array.isArray(details?.participants) ? details.participants : [],
    expenses: Array.isArray(details?.expenses) ? details.expenses : [],
  };
};

export const collectProfileIds = (details: TripDetails): string[] => {
  const ids = new Set<string>();
  details.participants.forEach((id) => ids.add(id));
  details.expenses.forEach((expense: Expense) => {
    if (expense.payer) ids.add(expense.payer);
    expense.participants.forEach((id) => ids.add(id));
  });
  return Array.from(ids);
};

// --- Error helpers ---

const isNetworkError = (error: { name?: string; message?: string } | null | undefined) => {
  if (!error) return false;
  const message = error.message ?? '';
  return (
    error.name === 'AbortError' ||
    error.name === 'TypeError' ||
    /failed to fetch|network request failed|networkerror|fetch failed|load failed|aborted/i.test(
      message,
    ) ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  );
};

type PostgrestLikeError = { code?: string; message?: string; name?: string } | null;

const fail = (error: PostgrestLikeError, fallback: string): never => {
  if (isNetworkError(error)) {
    throw new CloudError('network', 'Нет соединения с сервером.');
  }
  if (error?.code === '23505') {
    throw new CloudError('username_taken', error.message ?? fallback);
  }
  if (error?.code === '42501' || /row-level security/i.test(error?.message ?? '')) {
    throw new CloudError('forbidden', 'Недостаточно прав для этого действия.');
  }
  throw new CloudError('unknown', error?.message ?? fallback);
};

const sbOrThrow = (): SupabaseClient => {
  const sb = getSupabase();
  if (!sb) throw new CloudError('auth', 'Облачная синхронизация не настроена.');
  return sb;
};

const isMissingRowError = (error: PostgrestLikeError) =>
  error?.code === 'PGRST116' || /0 rows|no rows/i.test(error?.message ?? '');

// --- Auth ---

// Supabase Auth expects an email address for password accounts. Splitly has no
// email login: the user's login is mapped to a synthetic, non-routable address
// and is never shown. Supabase must have "Confirm email" turned off.
const LOGIN_EMAIL_DOMAIN = 'splitly.local';
const loginEmail = (login: string) => `${normalizeLogin(login)}@${LOGIN_EMAIL_DOMAIN}`;

const networkError = () => new CloudError('network', 'Нет соединения с сервером.');

const loginTakenError = (login: string) =>
  new CloudError('login_taken', `Логин «${login}» уже занят. Придумайте другой.`);

const usernameTakenError = (username: string) =>
  new CloudError('username_taken', `@${username} уже занят. Попробуйте другой.`);

const schemaOutdatedError = () =>
  new CloudError(
    'auth',
    'Схема Supabase устарела. Выполните supabase/schema.sql в SQL Editor и попробуйте снова.',
  );

export type CloudAuthUser = { id: string; isAnonymous: boolean };

export type CloudAuthResult = { profile: Profile; userId: string };

/** Reads the current Supabase session without creating a new one. */
export async function getCurrentCloudUser(): Promise<CloudAuthUser | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  return { id: user.id, isAnonymous: Boolean(user.is_anonymous) };
}

/**
 * Clears the local Supabase session. `scope: 'local'` removes the persisted
 * session before touching the network, so logout works offline; the timeout
 * keeps a slow server from blocking the UI.
 */
export async function clearCloudSession(scope: 'local' | 'global' = 'local'): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  try {
    await Promise.race([
      sb.auth.signOut({ scope }),
      new Promise<void>((resolve) => setTimeout(resolve, 500)),
    ]);
  } catch {
    // The local session is removed first; a failed revoke must not block logout.
  }
}

type RegistrationAvailability = 'ok' | 'login_taken' | 'username_taken';

async function checkRegistrationAvailability(
  sb: SupabaseClient,
  login: string,
  username: string,
): Promise<RegistrationAvailability> {
  const { data, error } = await sb.rpc('check_registration_availability', {
    p_login: login,
    p_username: username,
  });
  if (error) {
    if (isNetworkError(error)) throw networkError();
    if (
      error.code === 'PGRST202' ||
      /could not find the function|schema cache/i.test(error.message ?? '')
    ) {
      throw schemaOutdatedError();
    }
    throw new CloudError('auth', 'Не удалось проверить логин и username. Попробуйте ещё раз.');
  }
  if (data === 'login_taken' || data === 'username_taken') return data;
  return 'ok';
}

/**
 * Returns the profile for an authenticated Supabase user. New accounts get a
 * profile from the `on_auth_user_created` trigger; the insert below repairs
 * accounts created before that trigger was installed (or an interrupted signup).
 */
async function ensureProfileForAuthUser(
  sb: SupabaseClient,
  user: User,
  fallback?: { name?: string; username?: string; login?: string },
): Promise<Profile> {
  const existing = await fetchProfileById(user.id);
  if (existing) return existing;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const emailPrefix = user.email?.split('@')[0] ?? '';
  const login = normalizeLogin(
    (typeof meta.login === 'string' ? meta.login : '') || fallback?.login || emailPrefix,
  );
  const username = normalizeUsername(
    (typeof meta.username === 'string' ? meta.username : '') || fallback?.username || '',
  );
  const name = ((typeof meta.name === 'string' ? meta.name : '') || fallback?.name || '').trim();

  if (!name || !username || !login || !isValidUsername(username) || !isValidLogin(login)) {
    throw new CloudError(
      'auth',
      'Профиль не найден. Зарегистрируйте аккаунт заново или обновите схему Supabase.',
    );
  }

  const metaColor = typeof meta.color === 'string' ? meta.color : '';
  const color = /^#[0-9a-f]{6}$/i.test(metaColor) ? metaColor : avatarColor(name);
  const { data, error } = await sb
    .from('profiles')
    .insert({ id: user.id, name, username, login, color })
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      if (/login/i.test(error.message ?? '')) throw loginTakenError(login);
      if (/username/i.test(error.message ?? '')) throw usernameTakenError(username);
    }
    if (error?.code === '42703' || /column .*login/i.test(error?.message ?? '')) {
      throw schemaOutdatedError();
    }
    if (isNetworkError(error)) throw networkError();
    if (error?.code === '42501' || /row-level security/i.test(error?.message ?? '')) {
      throw new CloudError('forbidden', 'Недостаточно прав для создания профиля.');
    }
    throw new CloudError('auth', 'Не удалось создать профиль. Попробуйте ещё раз.');
  }
  return rowToProfile(data as ProfileRow);
}

export async function registerCloudAccount(input: {
  name: string;
  username: string;
  login: string;
  password: string;
}): Promise<CloudAuthResult> {
  const sb = sbOrThrow();
  const name = input.name.trim();
  const username = normalizeUsername(input.username);
  const login = normalizeLogin(input.login);

  const availability = await checkRegistrationAvailability(sb, login, username);
  if (availability === 'login_taken') throw loginTakenError(login);
  if (availability === 'username_taken') throw usernameTakenError(username);

  const { data, error } = await sb.auth.signUp({
    email: loginEmail(login),
    password: input.password,
    options: {
      data: { login, username, name, color: avatarColor(name) },
    },
  });

  if (isNetworkError(error)) throw networkError();
  if (error) {
    // If the trigger or a unique index rejected the user, find out which field
    // is taken so the form can point at the right one.
    let recheck: RegistrationAvailability = 'ok';
    try {
      recheck = await checkRegistrationAvailability(sb, login, username);
    } catch {
      // Keep the original signup error below.
    }
    if (recheck === 'login_taken') throw loginTakenError(login);
    if (recheck === 'username_taken') throw usernameTakenError(username);
    if (/already|registered|exists/i.test(error.message ?? '')) throw loginTakenError(login);
    if (/database error saving new user/i.test(error.message ?? '')) {
      throw new CloudError(
        'auth',
        'Не удалось создать аккаунт: возможно, логин или @username уже заняты.',
      );
    }
    throw new CloudError('auth', 'Не удалось создать аккаунт. Попробуйте ещё раз.');
  }

  const user = data.user;
  if (!user) throw new CloudError('auth', 'Не удалось создать аккаунт. Попробуйте ещё раз.');
  if (!data.session) {
    if (!user.identities || user.identities.length === 0) throw loginTakenError(login);
    throw new CloudError(
      'auth',
      'Supabase требует подтвердить email. Отключите Confirm email в Authentication → Sign In / Providers → Email, удалите неподтверждённого пользователя в Authentication → Users и зарегистрируйтесь снова.',
    );
  }

  try {
    const profile = await ensureProfileForAuthUser(sb, user, { name, username, login });
    return { profile, userId: user.id };
  } catch (error) {
    await clearCloudSession('local');
    throw error;
  }
}

export async function loginCloudAccount(
  loginInput: string,
  password: string,
): Promise<CloudAuthResult> {
  const sb = sbOrThrow();
  const login = normalizeLogin(loginInput);
  const { data, error } = await sb.auth.signInWithPassword({
    email: loginEmail(login),
    password,
  });

  if (error || !data.user || !data.session) {
    if (isNetworkError(error)) throw networkError();
    const message = error?.message ?? '';
    const code = (error as { code?: string } | null)?.code;
    if (/invalid login credentials/i.test(message) || code === 'invalid_credentials') {
      throw new CloudError('auth', 'Неверный логин или пароль.');
    }
    if (/email not confirmed/i.test(message) || code === 'email_not_confirmed') {
      throw new CloudError(
        'auth',
        'В Supabase включено подтверждение email. Отключите Confirm email в Authentication → Sign In / Providers → Email.',
      );
    }
    throw new CloudError('auth', 'Не удалось войти. Попробуйте ещё раз.');
  }

  try {
    const profile = await ensureProfileForAuthUser(sb, data.user, { login });
    return { profile, userId: data.user.id };
  } catch (error) {
    await clearCloudSession('local');
    throw error;
  }
}

/**
 * One-time upgrade for accounts created by older builds: converts the current
 * anonymous Supabase session into a permanent login + password account without
 * losing its id, trips, friends or friend requests.
 */
export async function upgradeLegacyCloudAccount(
  loginInput: string,
  password: string,
): Promise<CloudAuthResult> {
  const sb = sbOrThrow();
  const { data: sessionData } = await sb.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) {
    throw new CloudError('auth', 'Старый аккаунт не найден. Войдите или зарегистрируйтесь заново.');
  }
  if (!user.is_anonymous) {
    throw new CloudError('auth', 'Этот аккаунт уже защищён паролем. Войдите с логином и паролем.');
  }

  const login = normalizeLogin(loginInput);
  const profile = await fetchProfileById(user.id);
  if (!profile) throw new CloudError('auth', 'Профиль старого аккаунта не найден.');

  const previousLogin = profile.login ?? null;
  let updatedProfile = profile;
  if (normalizeLogin(previousLogin ?? '') !== login) {
    const availability = await checkRegistrationAvailability(sb, login, '');
    if (availability === 'login_taken') throw loginTakenError(login);

    // Save login first: the unique index protects against a race with another
    // signup while the auth user is being upgraded.
    const { data: updatedRow, error: profileError } = await sb
      .from('profiles')
      .update({ login })
      .eq('id', user.id)
      .select('*')
      .single();
    if (profileError || !updatedRow) {
      if (profileError?.code === '23505') throw loginTakenError(login);
      if (profileError?.code === '42703') throw schemaOutdatedError();
      if (isNetworkError(profileError)) throw networkError();
      throw new CloudError('auth', 'Не удалось сохранить логин. Попробуйте ещё раз.');
    }
    updatedProfile = rowToProfile(updatedRow as ProfileRow);
  }

  const rollbackLogin = () =>
    sb
      .from('profiles')
      .update({ login: previousLogin })
      .eq('id', user.id)
      .then(
        () => undefined,
        () => undefined,
      );

  const { data: updated, error: authError } = await sb.auth.updateUser({
    email: loginEmail(login),
    password,
    data: { login, username: profile.username ?? '', name: profile.name },
  });

  if (authError || !updated.user) {
    await rollbackLogin();
    if (isNetworkError(authError)) throw networkError();
    const message = authError?.message ?? '';
    const code = (authError as { code?: string } | null)?.code;
    if (/already|registered|exists/i.test(message) || code === 'email_exists') {
      throw loginTakenError(login);
    }
    if (/confirm/i.test(message) || code === 'email_not_confirmed') {
      throw new CloudError(
        'auth',
        'В Supabase включено подтверждение email. Отключите Confirm email в Authentication → Sign In / Providers → Email и попробуйте снова.',
      );
    }
    throw new CloudError('auth', 'Не удалось обновить старый аккаунт. Попробуйте ещё раз.');
  }

  // With Confirm email enabled, the user stays anonymous until the address is
  // confirmed. Roll back the profile login so the user can retry after fixing
  // the Supabase setting.
  if (updated.user.is_anonymous) {
    await rollbackLogin();
    throw new CloudError(
      'auth',
      'Supabase требует подтвердить email. Отключите Confirm email в Authentication → Sign In / Providers → Email и попробуйте снова.',
    );
  }

  return { profile: updatedProfile, userId: user.id };
}

// --- Profiles ---

export async function fetchProfileById(profileId: string): Promise<Profile | null> {
  const sb = sbOrThrow();
  const { data, error } = await sb.from('profiles').select('*').eq('id', profileId).maybeSingle();
  if (error) {
    if (isMissingRowError(error)) return null;
    fail(error, 'Не удалось загрузить профиль.');
  }
  return data ? rowToProfile(data as ProfileRow) : null;
}

export async function fetchProfilesByIds(ids: string[]): Promise<Profile[]> {
  const sb = sbOrThrow();
  const uuids = Array.from(new Set(ids.filter(isUuid)));
  if (uuids.length === 0) return [];

  const collected: Profile[] = [];
  for (let offset = 0; offset < uuids.length; offset += 100) {
    const chunk = uuids.slice(offset, offset + 100);
    // Login is a private credential; never download other people's logins.
    const { data, error } = await sb
      .from('profiles')
      .select('id, username, name, color, avatar_uri, phone, email, created_at, updated_at')
      .in('id', chunk);
    if (error) fail(error, 'Не удалось загрузить профили.');
    ((data ?? []) as ProfileRow[]).forEach((row) => collected.push(rowToProfile(row)));
  }
  return collected;
}

export async function pushProfileRow(profile: Profile): Promise<Profile> {
  const sb = sbOrThrow();
  const { data, error } = await sb
    .from('profiles')
    .update({
      name: profile.name,
      username: profile.username,
      color: profile.color,
      avatar_uri: profile.avatarUri ?? null,
      phone: profile.phone ?? null,
      email: profile.email ?? null,
    })
    .eq('id', profile.id)
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23505' && /username/i.test(error.message ?? '')) {
      throw new CloudError(
        'username_taken',
        `@${profile.username} уже занят другим пользователем.`,
      );
    }
    fail(error, 'Не удалось сохранить профиль.');
  }
  return rowToProfile(data as ProfileRow);
}

export async function searchProfiles(query: string): Promise<Profile[]> {
  const sb = sbOrThrow();
  const { data, error } = await sb.rpc('search_profiles', { p_query: query });
  if (error) fail(error, 'Не удалось выполнить поиск.');
  return ((data ?? []) as SearchProfileRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    username: row.username,
    color: row.color,
    avatarUri: row.avatar_uri ?? undefined,
  }));
}

// --- Friendships and friend requests ---

export type FriendOverview = {
  /** Accepted friends. */
  friends: string[];
  /** People who sent the current user a request. */
  incoming: string[];
  /** People the current user sent a request to. */
  outgoing: string[];
};

type FriendshipRow = {
  owner_id: string;
  friend_id: string;
  status: string;
};

/**
 * Reads every friendship row involving the user. Pending rows are requests:
 * owner_id → friend_id. Accepted pairs are stored in both directions.
 */
export async function fetchFriendships(userId: string): Promise<FriendOverview> {
  const sb = sbOrThrow();
  const { data, error } = await sb
    .from('friendships')
    .select('owner_id, friend_id, status')
    .or(`owner_id.eq.${userId},friend_id.eq.${userId}`);
  if (error) fail(error, 'Не удалось загрузить друзей.');

  const friends = new Set<string>();
  const incoming = new Set<string>();
  const outgoing = new Set<string>();

  ((data ?? []) as FriendshipRow[]).forEach((row) => {
    if (row.owner_id === userId && row.friend_id === userId) return;
    if (row.status === 'accepted') {
      friends.add(row.owner_id === userId ? row.friend_id : row.owner_id);
    } else if (row.owner_id === userId) {
      outgoing.add(row.friend_id);
    } else if (row.friend_id === userId) {
      incoming.add(row.owner_id);
    }
  });

  return {
    friends: Array.from(friends),
    incoming: Array.from(incoming).filter((id) => !friends.has(id)),
    outgoing: Array.from(outgoing).filter((id) => !friends.has(id)),
  };
}

/** Sends a friend request; the server accepts both sides if the request already exists. */
export async function sendFriendRequestRow(friendId: string): Promise<'pending' | 'accepted'> {
  const sb = sbOrThrow();
  const { data, error } = await sb.rpc('send_friend_request', { p_friend: friendId });
  if (error) fail(error, 'Не удалось отправить заявку в друзья.');
  return data === 'accepted' ? 'accepted' : 'pending';
}

export async function respondFriendRequestRow(
  requesterId: string,
  accept: boolean,
): Promise<void> {
  const sb = sbOrThrow();
  const { error } = await sb.rpc('respond_friend_request', {
    p_requester: requesterId,
    p_accept: accept,
  });
  if (error) fail(error, 'Не удалось ответить на заявку в друзья.');
}

/** Removes an accepted friend or cancels an outgoing request. */
export async function removeFriendRow(friendId: string): Promise<void> {
  const sb = sbOrThrow();
  const { error } = await sb.rpc('remove_friend', { p_friend: friendId });
  if (error) fail(error, 'Не удалось удалить друга.');
}

// --- Trips ---

export type RemoteTrip = { trip: Trip; details: TripDetails };

export async function fetchMyTrips(): Promise<RemoteTrip[]> {
  const sb = sbOrThrow();
  const { data, error } = await sb.from('trips').select('*').order('updated_at', { ascending: true });
  if (error) fail(error, 'Не удалось загрузить поездки.');
  return ((data ?? []) as TripRow[]).map((row) => ({
    trip: rowToTrip(row),
    details: rowToDetails(row),
  }));
}

export async function fetchTripById(tripId: string): Promise<RemoteTrip | null> {
  const sb = sbOrThrow();
  const { data, error } = await sb.from('trips').select('*').eq('id', tripId).maybeSingle();
  if (error) {
    if (isMissingRowError(error)) return null;
    fail(error, 'Не удалось загрузить поездку.');
  }
  if (!data) return null;
  return { trip: rowToTrip(data as TripRow), details: rowToDetails(data as TripRow) };
}

const tripFields = (trip: Trip, details: TripDetails) => ({
  name: trip.name,
  destination: trip.destination ?? null,
  emoji: trip.emoji ?? null,
  status: trip.status ?? 'active',
  completed_at: trip.completedAt ? new Date(trip.completedAt).toISOString() : null,
  details,
});

/**
 * Creates or updates a trip row. Tries an update first so both the owner and
 * invited members can edit; falls back to insert for trips created on this
 * device. `updated_at` is assigned by the database trigger.
 */
export async function pushTripRow(
  trip: Trip,
  details: TripDetails,
  userId: string,
): Promise<RemoteTrip> {
  const sb = sbOrThrow();
  const fields = tripFields(trip, details);

  const { data: updated, error: updateError } = await sb
    .from('trips')
    .update(fields)
    .eq('id', trip.id)
    .select('*');
  if (updateError) fail(updateError, 'Не удалось сохранить поездку.');

  const updatedRow = ((updated ?? []) as TripRow[])[0];
  if (updatedRow) {
    return { trip: rowToTrip(updatedRow), details: rowToDetails(updatedRow) };
  }

  // No row was updated: either the trip is new, or it was deleted on another
  // device / access was revoked. Insert with a fresh invite code.
  let inviteCode = normalizeInviteCode(trip.inviteCode || '') || generateInviteCode();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { data: inserted, error: insertError } = await sb
      .from('trips')
      .insert({
        id: trip.id,
        owner_id: userId,
        invite_code: inviteCode,
        ...fields,
      })
      .select('*')
      .single();

    if (!insertError && inserted) {
      return { trip: rowToTrip(inserted as TripRow), details: rowToDetails(inserted as TripRow) };
    }
    if (insertError?.code === '23505' && /invite_code/i.test(insertError.message ?? '')) {
      inviteCode = generateInviteCode();
      continue;
    }
    if (insertError?.code === '23505') {
      throw new CloudError('not_found', 'Поездка больше недоступна.');
    }
    if (insertError?.code === '42501' || /row-level security/i.test(insertError?.message ?? '')) {
      throw new CloudError('forbidden', 'Поездка больше недоступна.');
    }
    fail(insertError, 'Не удалось сохранить поездку.');
  }
  throw new CloudError('unknown', 'Не удалось подобрать свободный код поездки.');
}

export async function deleteTripRow(tripId: string): Promise<void> {
  const sb = sbOrThrow();
  const { error } = await sb.from('trips').delete().eq('id', tripId);
  if (error) fail(error, 'Не удалось удалить поездку.');
}

/** Removes the current user from a shared trip (the trip stays for others). */
export async function leaveTripRow(tripId: string, userId: string): Promise<void> {
  const sb = sbOrThrow();
  const { error } = await sb
    .from('trip_members')
    .delete()
    .eq('trip_id', tripId)
    .eq('profile_id', userId);
  if (error) fail(error, 'Не удалось покинуть поездку.');
}

export async function joinTripByCode(rawCode: string): Promise<RemoteTrip> {
  const sb = sbOrThrow();
  const code = normalizeInviteCode(rawCode);
  if (code.length < 4) {
    throw new CloudError('trip_not_found', 'Проверьте код приглашения — он состоит из 8 символов.');
  }

  const { data, error } = await sb.rpc('join_trip', { p_code: code });
  if (error) {
    const message = error.message ?? '';
    if (message.includes('TRIP_NOT_FOUND')) {
      throw new CloudError(
        'trip_not_found',
        'Поездка с таким кодом не найдена. Проверьте код и попробуйте снова.',
      );
    }
    if (message.includes('PROFILE_REQUIRED') || message.includes('AUTH_REQUIRED')) {
      throw new CloudError('auth', 'Сессия истекла. Перезапустите приложение.');
    }
    fail(error, 'Не удалось присоединиться к поездке.');
  }

  const row = (Array.isArray(data) ? data[0] : data) as TripRow | undefined;
  if (!row) {
    throw new CloudError('trip_not_found', 'Поездка с таким кодом не найдена.');
  }
  return { trip: rowToTrip(row), details: rowToDetails(row) };
}

// --- Realtime ---

export type RealtimeHandlers = {
  onTripChange: (row: TripRow, event: 'INSERT' | 'UPDATE' | 'DELETE', oldId?: string) => void;
  onMembershipInsert: (tripId: string) => void;
  onProfileChange: (row: ProfileRow) => void;
  onFriendChange: () => void;
  onConnected: () => void;
};

export function subscribeToCloud(userId: string, handlers: RealtimeHandlers): () => void {
  const sb = getSupabase();
  if (!sb) return () => {};

  let connectedOnce = false;
  const channel = sb
    .channel(`splitly:${userId}:${Date.now()}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'trips' }, (payload) => {
      const row = payload.new as unknown as TripRow;
      if (row?.id) handlers.onTripChange(row, 'INSERT');
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'trips' }, (payload) => {
      const row = payload.new as unknown as TripRow;
      if (row?.id) handlers.onTripChange(row, 'UPDATE');
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'trips' }, (payload) => {
      const oldRow = payload.old as unknown as { id?: string };
      if (oldRow?.id) handlers.onTripChange({} as TripRow, 'DELETE', oldRow.id);
    })
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'trip_members' },
      (payload) => {
        const row = payload.new as unknown as { trip_id?: string; profile_id?: string };
        if (row?.profile_id === userId && row.trip_id) handlers.onMembershipInsert(row.trip_id);
      },
    )
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, (payload) => {
      const row = payload.new as unknown as ProfileRow;
      if (row?.id) handlers.onProfileChange(row);
    })
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'friendships',
        filter: `owner_id=eq.${userId}`,
      },
      () => handlers.onFriendChange(),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'friendships',
        filter: `friend_id=eq.${userId}`,
      },
      () => handlers.onFriendChange(),
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        // Also fires after an automatic reconnect: catch up on missed changes.
        if (connectedOnce) handlers.onConnected();
        connectedOnce = true;
      }
    });

  return () => {
    void sb.removeChannel(channel);
  };
}

export type { AllDetails };
