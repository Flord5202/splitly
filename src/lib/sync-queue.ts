import AsyncStorage from '@react-native-async-storage/async-storage';

// Pending local edits that still have to be pushed to Supabase. Entries are
// objects so the sync loop can tell whether an edit was queued again while a
// push was in flight (a new edit replaces the entry with a new object).

const PENDING_KEY = '@splitbill/pending-ops';

// Cloud accounts can be switched on the same device, so each profile keeps
// its own unsent operations.
const pendingKey = (ownerId?: string | null) =>
  ownerId ? `${PENDING_KEY}:${ownerId}` : PENDING_KEY;

export type PendingTripOp =
  | { kind: 'upsert' }
  | { kind: 'delete'; owner: boolean };

export type PendingFriendOp = 'add' | 'remove' | 'accept' | 'decline';

export type PendingOps = {
  profile: object | null;
  trips: Record<string, PendingTripOp>;
  friendships: Record<string, { op: PendingFriendOp }>;
};

export const emptyPendingOps = (): PendingOps => ({
  profile: null,
  trips: {},
  friendships: {},
});

export const hasPendingOps = (ops: PendingOps) =>
  ops.profile !== null ||
  Object.keys(ops.trips).length > 0 ||
  Object.keys(ops.friendships).length > 0;

export const loadPendingOps = async (ownerId?: string | null): Promise<PendingOps> => {
  try {
    const raw = await AsyncStorage.getItem(pendingKey(ownerId));
    if (!raw) return emptyPendingOps();
    const parsed = JSON.parse(raw) as Partial<PendingOps>;
    return {
      profile: parsed.profile ?? null,
      trips: parsed.trips ?? {},
      friendships: parsed.friendships ?? {},
    };
  } catch (error) {
    console.error('Ошибка чтения очереди синхронизации', error);
    return emptyPendingOps();
  }
};

export const savePendingOps = async (ops: PendingOps, ownerId?: string | null) => {
  try {
    await AsyncStorage.setItem(pendingKey(ownerId), JSON.stringify(ops));
  } catch (error) {
    console.error('Ошибка сохранения очереди синхронизации', error);
  }
};
