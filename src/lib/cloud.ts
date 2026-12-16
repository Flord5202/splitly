import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { avatarColor } from '@/constants/theme';
import {
  AllDetails,
  Expense,
  Profile,
  Trip,
  TripDetails,
  generateInviteCode,
  normalizeInviteCode,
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

export async function getSessionUserId(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Returns the current anonymous user, creating one on the first launch. */
export async function ensureAnonymousSession(): Promise<string> {
  const sb = sbOrThrow();
  const { data: sessionData } = await sb.auth.getSession();
  if (sessionData.session?.user) return sessionData.session.user.id;

  const { data, error } = await sb.auth.signInAnonymously();
  if (error || !data.user) {
    if (isNetworkError(error)) {
      throw new CloudError('network', 'Нет соединения с сервером.');
    }
    throw new CloudError(
      'auth',
      error?.message ?? 'Не удалось создать гостевой аккаунт.',
    );
  }
  return data.user.id;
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
    const { data, error } = await sb.from('profiles').select('*').in('id', chunk);
    if (error) fail(error, 'Не удалось загрузить профили.');
    ((data ?? []) as ProfileRow[]).forEach((row) => collected.push(rowToProfile(row)));
  }
  return collected;
}

export async function createCloudProfile(
  name: string,
  username: string,
): Promise<{ profile: Profile; userId: string }> {
  const sb = sbOrThrow();
  const userId = await ensureAnonymousSession();
  const { data, error } = await sb
    .from('profiles')
    .insert({
      id: userId,
      name,
      username,
      color: avatarColor(name),
    })
    .select('*')
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      if (/username/i.test(error.message ?? '')) {
        throw new CloudError('username_taken', `@${username} уже занят. Попробуйте другой.`);
      }
      throw new CloudError('username_taken', 'Профиль уже создан. Перезапустите приложение.');
    }
    fail(error, 'Не удалось создать профиль.');
  }
  return { profile: rowToProfile(data as ProfileRow), userId };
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
