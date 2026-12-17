import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

import { avatarColor } from '@/constants/theme';

// --- Storage keys ---
const TRIPS_KEY = '@splitbill/trips';
const DETAILS_KEY = '@splitbill/details';
const PROFILES_KEY = '@splitbill/profiles';
const SESSION_KEY = '@splitbill/session';
const LEGACY_CURRENT_PROFILE_KEY = '@splitbill/current-profile';
const INITIALIZED_KEY = '@splitbill/initialized';

// --- Demo account ---
/**
 * Local-only demo credentials. Real phone/OTP auth needs a backend, so this app
 * ships with one pre-seeded account that can be used to explore every feature.
 */
export const DEMO_LOGIN = 'anya';
export const DEMO_PASSWORD = 'splitly';
export const DEMO_PHONE = '+79990000001';
export const DEMO_PHONE_DISPLAY = '+7 999 000-00-01';
export const DEMO_USERNAME = 'anya';

// --- Types ---
export type ExpenseCategory = 'food' | 'transport' | 'stay' | 'activity' | 'other';

export type TripStatus = 'active' | 'completed';

export type Trip = {
  id: string;
  name: string;
  destination?: string;
  emoji?: string;
  createdAt?: number;
  status?: TripStatus;
  completedAt?: number;
  /** Cloud profile id of the trip creator. Cloud sync only. */
  ownerId?: string;
  /** Short code friends can use to join the trip. Cloud sync only. */
  inviteCode?: string;
  /** Last modification time, used to resolve sync conflicts. */
  updatedAt?: number;
};

// --- Invite codes ---
// 31 unambiguous characters (no 0/O, 1/I/L). 8 characters give ~8.5e11 codes.
const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const normalizeInviteCode = (value: string) =>
  value.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const formatInviteCode = (code: string) => {
  const clean = normalizeInviteCode(code);
  return clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
};

export const generateInviteCode = () => {
  let code = '';
  while (code.length < 8) {
    const bytes = Crypto.getRandomBytes(8);
    for (const byte of bytes) {
      if (byte < 248 && code.length < 8) {
        code += INVITE_ALPHABET[byte % INVITE_ALPHABET.length];
      }
    }
  }
  return code;
};

/** Profile id of a trip participant. Names are only used for display. */
export type Participant = string;

export type Expense = {
  id: number;
  /** Profile id of the person who paid. */
  payer: string;
  amount: number;
  description: string;
  splitAmount: number;
  /** Profile ids that share this expense. */
  participants: string[];
  category?: ExpenseCategory;
  date?: number;
};

export type TripDetails = {
  participants: Participant[];
  expenses: Expense[];
};

export type AllDetails = {
  [tripId: string]: TripDetails;
};

export type Profile = {
  id: string;
  name: string;
  email?: string;
  color: string;
  /** Data URI of the chosen gallery photo. */
  avatarUri?: string;
  /** Unique handle used to find the person, stored without the leading @. */
  username?: string;
  /** Unique sign-in name, separate from the public @username. */
  login?: string;
  /** Normalized phone number, e.g. +79990000001. */
  phone?: string;
  passwordHash?: string;
  passwordSalt?: string;
  /** Profile ids of accepted friends. */
  friendIds?: string[];
  /** Profile ids that sent the user a friend request and are waiting for an answer. */
  incomingRequestIds?: string[];
  /** Profile ids the user sent a friend request to; waiting for their answer. */
  outgoingRequestIds?: string[];
  createdAt?: number;
  /** Last modification time, used to resolve sync conflicts. */
  updatedAt?: number;
};

export type Bootstrap = {
  trips: Trip[];
  details: AllDetails;
  profiles: Profile[];
  currentProfileId: string | null;
  initialized: boolean;
  demoAvailable: boolean;
};

export type ProfileStats = {
  paid: number;
  share: number;
  net: number;
  tripCount: number;
  expenseCount: number;
};

// --- Helpers ---
const readJson = async <T,>(key: string, fallback: T): Promise<T> => {
  try {
    const json = await AsyncStorage.getItem(key);
    return json ? (JSON.parse(json) as T) : fallback;
  } catch (error) {
    console.error(`Ошибка чтения ${key}`, error);
    return fallback;
  }
};

const writeJson = async (key: string, value: unknown) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Ошибка сохранения ${key}`, error);
  }
};

export const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('ru-RU') === b.trim().toLocaleLowerCase('ru-RU');

export const profileById = (profiles: Profile[], id: string) =>
  profiles.find((profile) => profile.id === id);

/** Display name for a profile id. Missing profiles stay readable after sync. */
export const profileName = (profiles: Profile[], id: string) =>
  profileById(profiles, id)?.name ?? 'Участник';

export const normalizeUsername = (value: string) =>
  value.trim().replace(/^@+/, '').toLocaleLowerCase('en-US');

export const isValidUsername = (value: string) =>
  /^[a-z0-9_]{3,20}$/.test(normalizeUsername(value));

export const normalizeLogin = (value: string) =>
  value.trim().toLocaleLowerCase('en-US');

export const isValidLogin = (value: string) =>
  /^[a-z0-9_]{3,30}$/.test(normalizeLogin(value));

export const displayUsername = (value?: string) =>
  value ? `@${normalizeUsername(value)}` : '';

export const normalizePhone = (value: string) => {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return `+7${digits}`;
  if (digits.length === 11 && digits.startsWith('8')) return `+7${digits.slice(1)}`;
  if (digits.length === 11 && digits.startsWith('7')) return `+${digits}`;
  if (digits.length === 12 && digits.startsWith('7')) return `+${digits.slice(1)}`;
  return digits.length > 0 ? `+${digits}` : '';
};

export const isValidPhone = (value: string) => {
  const normalized = normalizePhone(value);
  return normalized.length >= 11 && normalized.length <= 16;
};

export const formatPhone = (value?: string) => {
  if (!value) return '';
  const digits = normalizePhone(value).replace('+', '');
  if (digits.length === 11) {
    return `+${digits[0]} ${digits.slice(1, 4)} ${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9)}`;
  }
  return value;
};

export const createSalt = () => {
  const bytes = Crypto.getRandomBytes(16);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

export const hashPassword = (password: string, salt: string) =>
  Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${password}`,
    { encoding: Crypto.CryptoEncoding.HEX },
  );

export const verifyPassword = async (profile: Profile, password: string) => {
  if (!profile.passwordHash || !profile.passwordSalt) return false;
  const hash = await hashPassword(password, profile.passwordSalt);
  return hash === profile.passwordHash;
};

export const findProfileByLogin = (profiles: Profile[], login: string) => {
  const normalized = normalizeLogin(login);
  if (!normalized) return undefined;
  return profiles.find(
    (profile) => profile.login && normalizeLogin(profile.login) === normalized,
  );
};

export const expenseShare = (expense: Expense) =>
  expense.splitAmount || (expense.participants.length > 0 ? expense.amount / expense.participants.length : 0);

export const computeProfileStats = (
  profileId: string,
  trips: Trip[],
  details: AllDetails,
): ProfileStats => {
  let paid = 0;
  let share = 0;
  let tripCount = 0;
  let expenseCount = 0;

  trips.forEach((trip) => {
    const tripDetails = details[trip.id];
    if (!tripDetails) return;

    const inTrip = tripDetails.participants.includes(profileId);
    if (inTrip) tripCount += 1;

    tripDetails.expenses.forEach((expense) => {
      if (expense.payer === profileId) {
        paid += expense.amount;
        expenseCount += 1;
      }
      expense.participants.forEach((participant) => {
        if (participant === profileId) share += expenseShare(expense);
      });
    });
  });

  return { paid, share, net: paid - share, tripCount, expenseCount };
};

const makeUsername = (name: string, id: string, taken: Set<string>) => {
  const base = normalizeUsername(name)
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 16);
  const suffix = id.replace(/[^a-z0-9]/gi, '').slice(-4).toLocaleLowerCase('en-US');
  let candidate = base.length >= 3 ? base : `user_${suffix || 'splitly'}`;
  let index = 0;
  while (taken.has(candidate)) {
    index += 1;
    candidate = `${base || 'user'}_${index}`.slice(0, 20);
  }
  taken.add(candidate);
  return candidate;
};

// --- Seed for a first launch that already looks alive ---
const daysAgo = (days: number) => Date.now() - days * 24 * 60 * 60 * 1000;

const createSeed = async (): Promise<Omit<Bootstrap, 'initialized'>> => {
  const trips: Trip[] = [
    {
      id: 'demo-barcelona',
      name: 'Барселона',
      destination: 'Испания',
      emoji: '🌊',
      createdAt: daysAgo(12),
      status: 'active',
    },
    {
      id: 'demo-sochi',
      name: 'Сочи',
      destination: 'Россия',
      emoji: '⛰️',
      createdAt: daysAgo(38),
      status: 'completed',
      completedAt: daysAgo(31),
    },
  ];

  const details: AllDetails = {
    'demo-barcelona': {
      participants: ['profile-anya', 'profile-mark', 'profile-lena', 'profile-igor'],
      expenses: [
        {
          id: 101,
          payer: 'profile-anya',
          amount: 64800,
          description: 'Отель Casa Bonay',
          splitAmount: 16200,
          participants: ['profile-anya', 'profile-mark', 'profile-lena', 'profile-igor'],
          category: 'stay',
          date: daysAgo(11),
        },
        {
          id: 102,
          payer: 'profile-mark',
          amount: 48200,
          description: 'Авиабилеты туда-обратно',
          splitAmount: 12050,
          participants: ['profile-anya', 'profile-mark', 'profile-lena', 'profile-igor'],
          category: 'transport',
          date: daysAgo(10),
        },
        {
          id: 103,
          payer: 'profile-lena',
          amount: 12400,
          description: 'Ужин в Готическом квартале',
          splitAmount: 3100,
          participants: ['profile-anya', 'profile-mark', 'profile-lena', 'profile-igor'],
          category: 'food',
          date: daysAgo(9),
        },
        {
          id: 104,
          payer: 'profile-igor',
          amount: 3200,
          description: 'Такси из аэропорта',
          splitAmount: 800,
          participants: ['profile-anya', 'profile-mark', 'profile-lena', 'profile-igor'],
          category: 'transport',
          date: daysAgo(8),
        },
        {
          id: 105,
          payer: 'profile-mark',
          amount: 6800,
          description: 'Сангрия и тапас',
          splitAmount: 1700,
          participants: ['profile-anya', 'profile-mark', 'profile-lena', 'profile-igor'],
          category: 'food',
          date: daysAgo(7),
        },
        {
          id: 106,
          payer: 'profile-anya',
          amount: 8400,
          description: 'Аквапарк PortAventura',
          splitAmount: 2100,
          participants: ['profile-anya', 'profile-mark', 'profile-lena', 'profile-igor'],
          category: 'activity',
          date: daysAgo(5),
        },
      ],
    },
    'demo-sochi': {
      participants: ['profile-anya', 'profile-mark', 'profile-lena'],
      expenses: [
        {
          id: 201,
          payer: 'profile-lena',
          amount: 36000,
          description: 'Глэмпинг у моря',
          splitAmount: 12000,
          participants: ['profile-anya', 'profile-mark', 'profile-lena'],
          category: 'stay',
          date: daysAgo(36),
        },
        {
          id: 202,
          payer: 'profile-anya',
          amount: 9000,
          description: 'Джиппинг в горах',
          splitAmount: 3000,
          participants: ['profile-anya', 'profile-mark', 'profile-lena'],
          category: 'activity',
          date: daysAgo(34),
        },
        {
          id: 203,
          payer: 'profile-mark',
          amount: 4200,
          description: 'Завтраки на набережной',
          splitAmount: 1400,
          participants: ['profile-anya', 'profile-mark', 'profile-lena'],
          category: 'food',
          date: daysAgo(33),
        },
      ],
    },
  };

  const passwordSalt = createSalt();
  const passwordHash = await hashPassword(DEMO_PASSWORD, passwordSalt);

  const profiles: Profile[] = [
    {
      id: 'profile-anya',
      name: 'Аня',
      username: DEMO_USERNAME,
      login: DEMO_LOGIN,
      phone: DEMO_PHONE,
      passwordHash,
      passwordSalt,
      email: 'anya@splitly.app',
      color: '#F4D77C',
      friendIds: ['profile-mark', 'profile-lena', 'profile-igor'],
      createdAt: daysAgo(60),
    },
    {
      id: 'profile-mark',
      name: 'Марк',
      username: 'mark',
      email: 'mark@splitly.app',
      color: '#A9C8F8',
      createdAt: daysAgo(59),
    },
    {
      id: 'profile-lena',
      name: 'Лена',
      username: 'lena',
      email: 'lena@splitly.app',
      color: '#F0B8D3',
      createdAt: daysAgo(58),
    },
    {
      id: 'profile-igor',
      name: 'Игорь',
      username: 'igor',
      email: 'igor@splitly.app',
      color: '#9EE3CF',
      createdAt: daysAgo(57),
    },
    {
      id: 'profile-dima',
      name: 'Дима',
      username: 'dima',
      email: 'dima@splitly.app',
      color: '#C6B7FB',
      createdAt: daysAgo(56),
    },
    {
      id: 'profile-sonya',
      name: 'Соня',
      username: 'sonya',
      email: 'sonya@splitly.app',
      color: '#F3A88F',
      createdAt: daysAgo(55),
    },
  ];

  return {
    trips,
    details,
    profiles,
    currentProfileId: null,
    demoAvailable: true,
  };
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Older builds stored participant names inside trips and expenses. Convert them
 * to profile ids so renaming a profile never breaks the calculation. Names that
 * have no profile yet get a new profile. Already-migrated data passes through
 * unchanged.
 */
const withMigratedDetails = (
  details: AllDetails,
  profiles: Profile[],
): { details: AllDetails; changed: boolean } => {
  let changed = false;
  const byName = new Map<string, string>();
  profiles.forEach((profile) => {
    byName.set(profile.name.trim().toLocaleLowerCase('ru-RU'), profile.id);
  });

  const resolve = (value: string) => {
    const raw = typeof value === 'string' ? value.trim() : '';
    if (!raw) return value;
    if (profiles.some((profile) => profile.id === raw)) return raw;
    // A cloud profile that has not been loaded yet — do not invent a local one.
    if (UUID_RE.test(raw)) return raw;

    const key = raw.toLocaleLowerCase('ru-RU');
    const existing = byName.get(key);
    if (existing) {
      changed = true;
      return existing;
    }

    const profile: Profile = {
      id: `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: raw,
      color: avatarColor(raw),
      createdAt: Date.now(),
    };
    profiles.push(profile);
    byName.set(key, profile.id);
    changed = true;
    return profile.id;
  };

  const next: AllDetails = {};
  Object.entries(details).forEach(([tripId, tripDetails]) => {
    next[tripId] = {
      participants: (tripDetails.participants ?? []).map(resolve),
      expenses: (tripDetails.expenses ?? []).map((expense) => ({
        ...expense,
        payer: resolve(expense.payer),
        participants: (expense.participants ?? []).map(resolve),
      })),
    };
  });

  return { details: next, changed };
};

// --- Bootstrap ---
export const loadBootstrap = async (): Promise<Bootstrap> => {
  const [
    trips,
    details,
    storedProfiles,
    sessionProfileId,
    legacyCurrentProfileId,
    initialized,
  ] = await Promise.all([
    readJson<Trip[]>(TRIPS_KEY, []),
    readJson<AllDetails>(DETAILS_KEY, {}),
    readJson<Profile[]>(PROFILES_KEY, []),
    AsyncStorage.getItem(SESSION_KEY),
    AsyncStorage.getItem(LEGACY_CURRENT_PROFILE_KEY),
    AsyncStorage.getItem(INITIALIZED_KEY),
  ]);

  if (!initialized && trips.length === 0 && storedProfiles.length === 0) {
    const seed = await createSeed();
    await Promise.all([
      writeJson(TRIPS_KEY, seed.trips),
      writeJson(DETAILS_KEY, seed.details),
      writeJson(PROFILES_KEY, seed.profiles),
      AsyncStorage.setItem(INITIALIZED_KEY, '1'),
    ]);
    return { ...seed, initialized: true };
  }

  const profiles: Profile[] = [...storedProfiles];

  // Participants and payers are stored as profile ids. Older local data used
  // names, so convert it once and save the result.
  const migrated = withMigratedDetails(details, profiles);
  const migratedDetails = migrated.details;
  const detailsChanged = migrated.changed;

  // Every profile needs a unique @username so people can be found by handle.
  let changed = profiles.length !== storedProfiles.length;
  const taken = new Set(
    profiles
      .map((profile) => profile.username)
      .filter((username): username is string => Boolean(username))
      .map((username) => normalizeUsername(username)),
  );
  profiles.forEach((profile) => {
    if (!profile.username) {
      profile.username = makeUsername(profile.name, profile.id, taken);
      changed = true;
    } else {
      taken.add(normalizeUsername(profile.username));
    }
  });

  // Old installations have no credentials. Turn the previously selected local
  // profile into the demo account so existing trips are not lost.
  const hasPassword = profiles.some((profile) => profile.passwordHash);
  if (!hasPassword && profiles.length > 0) {
    const candidate =
      profiles.find((profile) => profile.id === legacyCurrentProfileId) ??
      profiles.find((profile) => profile.id === sessionProfileId) ??
      profiles[0];
    const phoneTaken = profiles.some(
      (profile) => profile.id !== candidate.id && profile.phone === DEMO_PHONE,
    );
    if (!phoneTaken) {
      const salt = createSalt();
      candidate.phone = DEMO_PHONE;
      candidate.passwordSalt = salt;
      candidate.passwordHash = await hashPassword(DEMO_PASSWORD, salt);
      candidate.username = candidate.username ?? DEMO_USERNAME;
      candidate.friendIds =
        candidate.friendIds ??
        profiles.filter((profile) => profile.id !== candidate.id).map((profile) => profile.id);
      changed = true;
    }
  }

  // Sign-in uses a separate login. Existing local accounts with a password get
  // their old username as a login so they can keep signing in after the update.
  const takenLogins = new Set(
    profiles
      .map((profile) => profile.login)
      .filter((login): login is string => Boolean(login))
      .map((login) => normalizeLogin(login)),
  );
  profiles.forEach((profile) => {
    if (!profile.login && profile.passwordHash) {
      const base = normalizeUsername(profile.username ?? '');
      let candidate = isValidLogin(base) && !takenLogins.has(base) ? base : '';
      if (!candidate) {
        const suffix =
          profile.id.replace(/[^a-z0-9]/gi, '').slice(-6).toLocaleLowerCase('en-US') || 'user';
        const stem = base.slice(0, 20) || 'user';
        candidate = `${stem}_${suffix}`.slice(0, 30);
        let index = 1;
        while (!isValidLogin(candidate) || takenLogins.has(candidate)) {
          candidate = `${stem.slice(0, 24)}_${suffix}${index}`.slice(0, 30);
          index += 1;
        }
      }
      profile.login = candidate;
      takenLogins.add(candidate);
      changed = true;
    }
  });

  if (changed || !initialized) {
    await writeJson(PROFILES_KEY, profiles);
    await AsyncStorage.setItem(INITIALIZED_KEY, '1');
  }
  if (detailsChanged) {
    await writeJson(DETAILS_KEY, migratedDetails);
  }
  // Sessions are no longer restored: the user signs in on every app launch.
  if (sessionProfileId) await AsyncStorage.removeItem(SESSION_KEY);

  return {
    trips,
    details: migratedDetails,
    profiles,
    currentProfileId: null,
    initialized: true,
    demoAvailable: profiles.some(
      (profile) => normalizeLogin(profile.login ?? '') === DEMO_LOGIN && Boolean(profile.passwordHash),
    ),
  };
};

/** Reads the local cache as-is, without seeding demo data. Used in cloud mode. */
export const loadCachedState = async (): Promise<{
  trips: Trip[];
  details: AllDetails;
  profiles: Profile[];
  currentProfileId: string | null;
}> => {
  const [trips, details, profiles] = await Promise.all([
    readJson<Trip[]>(TRIPS_KEY, []),
    readJson<AllDetails>(DETAILS_KEY, {}),
    readJson<Profile[]>(PROFILES_KEY, []),
  ]);

  return {
    trips,
    details,
    profiles,
    currentProfileId: null,
  };
};

export const saveTrips = (trips: Trip[]) => writeJson(TRIPS_KEY, trips);
export const saveAllDetails = (details: AllDetails) => writeJson(DETAILS_KEY, details);
export const saveProfiles = (profiles: Profile[]) => writeJson(PROFILES_KEY, profiles);
