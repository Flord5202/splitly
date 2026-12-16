import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';

import {
  AllDetails,
  Expense,
  ExpenseCategory,
  Profile,
  Trip,
  TripDetails,
  createSalt,
  findProfileByLogin,
  generateInviteCode,
  hashPassword,
  isValidPhone,
  isValidUsername,
  loadBootstrap,
  loadCachedState,
  normalizePhone,
  normalizeUsername,
  sameName,
  saveAllDetails,
  saveCurrentProfileId,
  saveProfiles,
  saveTrips,
  verifyPassword,
} from '@/data/storage';
import { avatarColor } from '@/constants/theme';
import {
  CloudError,
  collectProfileIds,
  createCloudProfile,
  deleteTripRow,
  fetchFriendships,
  fetchMyTrips,
  fetchProfileById,
  fetchProfilesByIds,
  fetchTripById,
  getSessionUserId,
  isCloudConfigured,
  isUuid,
  joinTripByCode,
  leaveTripRow,
  pushProfileRow,
  pushTripRow,
  removeFriendRow,
  respondFriendRequestRow,
  rowToDetails,
  rowToProfile,
  rowToTrip,
  searchProfiles as searchProfilesCloud,
  sendFriendRequestRow,
  subscribeToCloud,
  type ProfileRow,
  type TripRow,
} from '@/lib/cloud';
import {
  emptyPendingOps,
  hasPendingOps,
  loadPendingOps,
  savePendingOps,
  type PendingFriendOp,
  type PendingOps,
  type PendingTripOp,
} from '@/lib/sync-queue';

export type TripInput = {
  name: string;
  destination?: string;
  emoji?: string;
};

export type ExpenseInput = {
  /** Profile id of the payer. */
  payer: string;
  amount: number;
  description: string;
  /** Profile ids that share the expense. */
  participants: string[];
  category: ExpenseCategory;
};

export type AuthResult = { ok: true } | { ok: false; error: string };
export type JoinResult = { ok: true; tripId: string } | { ok: false; error: string };

export type SignUpInput = {
  name: string;
  username: string;
  phone: string;
  password: string;
  email?: string;
};

export type ProfileUpdateInput = {
  name: string;
  username: string;
  phone: string;
  email?: string;
  color: string;
  avatarUri?: string;
};

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline';

type AppStore = {
  hydrated: boolean;
  trips: Trip[];
  details: AllDetails;
  profiles: Profile[];
  currentProfileId: string | null;
  currentProfile: Profile | null;
  hasDemoAccount: boolean;
  cloudMode: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  syncError: string;
  createTrip: (input: TripInput) => Trip;
  updateTrip: (tripId: string, input: TripInput) => void;
  deleteTrip: (tripId: string) => void;
  completeTrip: (tripId: string) => void;
  reopenTrip: (tripId: string) => void;
  addParticipant: (tripId: string, profileId: string) => void;
  removeParticipant: (tripId: string, profileId: string) => void;
  addExpense: (tripId: string, input: ExpenseInput) => void;
  deleteExpense: (tripId: string, expenseId: number) => void;
  updateProfile: (profileId: string, input: ProfileUpdateInput) => boolean;
  /** Sends a friend request; accepts the incoming request instead if there is one. */
  sendFriendRequest: (profileId: string, knownProfile?: Profile) => void;
  acceptFriendRequest: (profileId: string) => void;
  declineFriendRequest: (profileId: string) => void;
  /** Removes an accepted friend or cancels an outgoing request. */
  removeFriend: (profileId: string) => void;
  searchProfiles: (query: string) => Promise<Profile[]>;
  joinTrip: (code: string) => Promise<JoinResult>;
  onboardCloud: (name: string, username: string) => Promise<AuthResult>;
  signIn: (login: string, password: string) => Promise<AuthResult>;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  signOut: () => void;
};

const AppStoreContext = createContext<AppStore | null>(null);

const emptyDetails = (): TripDetails => ({ participants: [], expenses: [] });

const makeId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const withId = (list: string[] | undefined, id: string) =>
  list?.includes(id) ? list : [...(list ?? []), id];

const withoutId = (list: string[] | undefined, id: string) =>
  (list ?? []).filter((item) => item !== id);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [details, setDetails] = useState<AllDetails>({});
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [currentProfileId, setCurrentProfileId] = useState<string | null>(null);
  const [hasDemoAccount, setHasDemoAccount] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isCloudConfigured ? 'syncing' : 'local',
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncError, setSyncError] = useState('');

  // Refs mirror the state so async sync code always reads the latest values.
  const tripsRef = useRef<Trip[]>([]);
  const detailsRef = useRef<AllDetails>({});
  const profilesRef = useRef<Profile[]>([]);
  const uidRef = useRef<string | null>(null);
  const pendingRef = useRef<PendingOps>(emptyPendingOps());
  const syncStatusRef = useRef<SyncStatus>(isCloudConfigured ? 'syncing' : 'local');
  const syncingRef = useRef(false);
  const syncAgainRef = useRef(false);
  const rerunScheduledRef = useRef(false);
  const unsubscribeRealtimeRef = useRef<(() => void) | null>(null);

  const updateTrips = useCallback((updater: Trip[] | ((prev: Trip[]) => Trip[])) => {
    const next = typeof updater === 'function' ? updater(tripsRef.current) : updater;
    tripsRef.current = next;
    setTrips(next);
  }, []);

  const updateDetails = useCallback((updater: AllDetails | ((prev: AllDetails) => AllDetails)) => {
    const next = typeof updater === 'function' ? updater(detailsRef.current) : updater;
    detailsRef.current = next;
    setDetails(next);
  }, []);

  const updateProfiles = useCallback((updater: Profile[] | ((prev: Profile[]) => Profile[])) => {
    const next = typeof updater === 'function' ? updater(profilesRef.current) : updater;
    profilesRef.current = next;
    setProfiles(next);
  }, []);

  const setStatus = useCallback((status: SyncStatus) => {
    syncStatusRef.current = status;
    setSyncStatus(status);
  }, []);

  const mergeProfilesIn = useCallback(
    (incoming: Profile[]) => {
      if (incoming.length === 0) return;
      updateProfiles((prev) => {
        const incomingById = new Map(incoming.map((profile) => [profile.id, profile]));
        const next = prev.map((existing) => {
          const item = incomingById.get(existing.id);
          if (!item) return existing;
          incomingById.delete(existing.id);
          // Friend lists and requests come from the friendships table, so keep
          // the local lists when a profile row arrives without them.
          return {
            ...existing,
            ...item,
            friendIds: item.friendIds ?? existing.friendIds,
            incomingRequestIds: item.incomingRequestIds ?? existing.incomingRequestIds,
            outgoingRequestIds: item.outgoingRequestIds ?? existing.outgoingRequestIds,
          };
        });
        incomingById.forEach((item) => next.push(item));
        return next;
      });
    },
    [updateProfiles],
  );

  const ensureProfilesForDetails = useCallback(
    async (tripDetails: TripDetails) => {
      const missing = collectProfileIds(tripDetails).filter(
        (id) => isUuid(id) && !profilesRef.current.some((profile) => profile.id === id),
      );
      if (missing.length === 0) return;
      try {
        const list = await fetchProfilesByIds(missing);
        mergeProfilesIn(list);
      } catch (error) {
        console.warn('[Splitly] не удалось загрузить профили участников', error);
      }
    },
    [mergeProfilesIn],
  );

  const clearPending = useCallback(
    (target: {
      profile?: object | null;
      trip?: { id: string; snapshot: PendingTripOp };
      friendship?: { id: string; snapshot: { op: PendingFriendOp } };
    }) => {
      const current = pendingRef.current;
      const next: PendingOps = {
        profile: current.profile,
        trips: { ...current.trips },
        friendships: { ...current.friendships },
      };
      let changed = false;
      if (target.profile && next.profile === target.profile) {
        next.profile = null;
        changed = true;
      }
      if (target.trip && next.trips[target.trip.id] === target.trip.snapshot) {
        delete next.trips[target.trip.id];
        changed = true;
      }
      if (
        target.friendship &&
        next.friendships[target.friendship.id] === target.friendship.snapshot
      ) {
        delete next.friendships[target.friendship.id];
        changed = true;
      }
      if (changed) {
        pendingRef.current = next;
        void savePendingOps(next);
      }
    },
    [],
  );

  // --- Sync engine ---

  const flushPending = useCallback(async () => {
    const uid = uidRef.current;
    if (!uid) return;

    // 1. Own profile.
    const profileSnapshot = pendingRef.current.profile;
    if (profileSnapshot) {
      const me = profilesRef.current.find((profile) => profile.id === uid);
      if (!me) {
        clearPending({ profile: profileSnapshot });
      } else {
        try {
          const saved = await pushProfileRow(me);
          clearPending({ profile: profileSnapshot });
          if (pendingRef.current.profile === null) {
            updateProfiles((prev) =>
              prev.map((profile) =>
                profile.id === uid
                  ? {
                      ...profile,
                      createdAt: saved.createdAt ?? profile.createdAt,
                      updatedAt: saved.updatedAt ?? profile.updatedAt,
                    }
                  : profile,
              ),
            );
          }
        } catch (error) {
          if (error instanceof CloudError && error.code === 'network') throw error;
          clearPending({ profile: profileSnapshot });
          if (error instanceof CloudError && error.code === 'username_taken') {
            setSyncError(error.message);
            // Restore the server version so the local profile matches the cloud.
            try {
              const remote = await fetchProfileById(uid);
              if (remote) mergeProfilesIn([remote]);
            } catch {
              // The next pull will reconcile the profile.
            }
          }
        }
      }
    }

    // 2. Friendships.
    for (const [friendId, snapshot] of Object.entries(pendingRef.current.friendships)) {
      if (!isUuid(friendId)) {
        clearPending({ friendship: { id: friendId, snapshot } });
        continue;
      }
      try {
        if (snapshot.op === 'add') await sendFriendRequestRow(friendId);
        else if (snapshot.op === 'accept') await respondFriendRequestRow(friendId, true);
        else if (snapshot.op === 'decline') await respondFriendRequestRow(friendId, false);
        else await removeFriendRow(friendId);
        clearPending({ friendship: { id: friendId, snapshot } });
      } catch (error) {
        if (error instanceof CloudError && error.code === 'network') throw error;
        clearPending({ friendship: { id: friendId, snapshot } });
      }
    }

    // 3. Trips.
    for (const [tripId, snapshot] of Object.entries(pendingRef.current.trips)) {
      if (snapshot.kind === 'delete') {
        try {
          if (snapshot.owner) await deleteTripRow(tripId);
          else await leaveTripRow(tripId, uid);
          clearPending({ trip: { id: tripId, snapshot } });
        } catch (error) {
          if (error instanceof CloudError && error.code === 'network') throw error;
          clearPending({ trip: { id: tripId, snapshot } });
        }
        continue;
      }

      const trip = tripsRef.current.find((item) => item.id === tripId);
      if (!trip) {
        clearPending({ trip: { id: tripId, snapshot } });
        continue;
      }
      const localDetails = detailsRef.current[tripId] ?? emptyDetails();
      const pushedFromUpdatedAt = trip.updatedAt;
      try {
        const saved = await pushTripRow(trip, localDetails, uid);
        clearPending({ trip: { id: tripId, snapshot } });
        if (!pendingRef.current.trips[tripId]) {
          updateTrips((prev) =>
            prev.map((item) =>
              item.id === tripId && item.updatedAt === pushedFromUpdatedAt
                ? {
                    ...item,
                    ownerId: saved.trip.ownerId ?? item.ownerId,
                    inviteCode: saved.trip.inviteCode ?? item.inviteCode,
                    createdAt: saved.trip.createdAt ?? item.createdAt,
                    updatedAt: saved.trip.updatedAt ?? item.updatedAt,
                  }
                : item,
            ),
          );
        }
      } catch (error) {
        if (error instanceof CloudError && error.code === 'network') throw error;
        // Deleted remotely or access revoked: stop pushing, the pull below
        // reconciles the local state.
        clearPending({ trip: { id: tripId, snapshot } });
      }
    }
  }, [clearPending, mergeProfilesIn, updateProfiles, updateTrips]);

  const pullAll = useCallback(async () => {
    const uid = uidRef.current;
    if (!uid) return;

    const [remoteTrips, friendOverview, remoteMe] = await Promise.all([
      fetchMyTrips(),
      fetchFriendships(uid),
      fetchProfileById(uid),
    ]);
    if (!remoteMe) return;

    const referenced = new Set<string>();
    remoteTrips.forEach(({ details: remoteDetails }) => {
      collectProfileIds(remoteDetails).forEach((id) => referenced.add(id));
    });
    friendOverview.friends.forEach((id) => referenced.add(id));
    friendOverview.incoming.forEach((id) => referenced.add(id));
    friendOverview.outgoing.forEach((id) => referenced.add(id));
    const neededIds = Array.from(referenced).filter((id) => isUuid(id) && id !== uid);
    const fetched = await fetchProfilesByIds(neededIds);

    const me: Profile = {
      ...remoteMe,
      friendIds: friendOverview.friends,
      incomingRequestIds: friendOverview.incoming,
      outgoingRequestIds: friendOverview.outgoing,
    };
    const incoming: Profile[] = [me, ...fetched];
    updateProfiles((prev) => {
      const incomingById = new Map(incoming.map((profile) => [profile.id, profile]));
      const next = prev.map((existing) => {
        const item = incomingById.get(existing.id);
        if (!item) return existing;
        incomingById.delete(existing.id);
        return {
          ...existing,
          ...item,
          friendIds: item.id === uid ? friendOverview.friends : existing.friendIds,
          incomingRequestIds:
            item.id === uid ? friendOverview.incoming : existing.incomingRequestIds,
          outgoingRequestIds:
            item.id === uid ? friendOverview.outgoing : existing.outgoingRequestIds,
        };
      });
      incomingById.forEach((item) => next.push(item));
      return next;
    });

    const pendingTrips = pendingRef.current.trips;
    const remoteById = new Map(remoteTrips.map((item) => [item.trip.id, item]));

    updateTrips((prev) => {
      const next: Trip[] = [];
      prev.forEach((local) => {
        if (pendingTrips[local.id]) {
          next.push(local);
          return;
        }
        const remote = remoteById.get(local.id);
        if (remote) next.push({ ...local, ...remote.trip });
      });
      remoteTrips.forEach(({ trip }) => {
        if (pendingTrips[trip.id]) return;
        if (!next.some((item) => item.id === trip.id)) next.push(trip);
      });
      return next;
    });

    const nextDetails: AllDetails = {};
    tripsRef.current.forEach((localTrip) => {
      const remote = remoteById.get(localTrip.id);
      if (pendingTrips[localTrip.id] || !remote) {
        nextDetails[localTrip.id] = detailsRef.current[localTrip.id] ?? emptyDetails();
      } else {
        nextDetails[localTrip.id] = remote.details;
      }
    });
    updateDetails(() => nextDetails);
  }, [updateDetails, updateProfiles, updateTrips]);

  const runSyncRef = useRef<() => Promise<void>>(async () => {});

  const runSync = useCallback(async () => {
    const uid = uidRef.current;
    if (!isCloudConfigured || !uid) return;
    if (syncingRef.current) {
      syncAgainRef.current = true;
      return;
    }

    syncingRef.current = true;
    try {
      setStatus('syncing');
      setSyncError('');
      let rounds = 0;
      do {
        syncAgainRef.current = false;
        await flushPending();
        rounds += 1;
      } while (syncAgainRef.current && rounds < 6);

      await pullAll();

      if (!hasPendingOps(pendingRef.current)) {
        setLastSyncedAt(Date.now());
        setStatus('synced');
      } else {
        syncAgainRef.current = true;
      }
    } catch (error) {
      if (!(error instanceof CloudError && error.code === 'network')) {
        console.warn('[Splitly] sync failed', error);
      }
      setStatus('offline');
    } finally {
      syncingRef.current = false;
      if (syncAgainRef.current && !rerunScheduledRef.current) {
        rerunScheduledRef.current = true;
        setTimeout(() => {
          rerunScheduledRef.current = false;
          void runSyncRef.current();
        }, 50);
      }
    }
  }, [flushPending, pullAll, setStatus]);

  // --- Realtime ---

  const handleRealtimeTrip = useCallback(
    (row: TripRow, event: 'INSERT' | 'UPDATE' | 'DELETE', oldId?: string) => {
      if (!isCloudConfigured) return;

      if (event === 'DELETE') {
        const id = oldId;
        if (!id || pendingRef.current.trips[id]) return;
        if (!tripsRef.current.some((trip) => trip.id === id)) return;
        updateTrips((prev) => prev.filter((trip) => trip.id !== id));
        updateDetails((prev) => {
          if (!(id in prev)) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
        return;
      }

      if (!row?.id) return;
      // Local edits win until they are pushed; the pull after the push brings
      // back the latest server state.
      if (pendingRef.current.trips[row.id]) return;

      const remoteTrip = rowToTrip(row);
      const remoteDetails = rowToDetails(row);
      const local = tripsRef.current.find((trip) => trip.id === remoteTrip.id);
      if (
        local &&
        local.updatedAt === remoteTrip.updatedAt &&
        local.inviteCode === remoteTrip.inviteCode
      ) {
        return;
      }

      updateTrips((prev) =>
        prev.some((trip) => trip.id === remoteTrip.id)
          ? prev.map((trip) => (trip.id === remoteTrip.id ? { ...trip, ...remoteTrip } : trip))
          : [...prev, remoteTrip],
      );
      updateDetails((prev) => ({ ...prev, [remoteTrip.id]: remoteDetails }));
      void ensureProfilesForDetails(remoteDetails);
    },
    [ensureProfilesForDetails, updateDetails, updateTrips],
  );

  const handleMembershipInsert = useCallback(
    (tripId: string) => {
      if (!isCloudConfigured) return;
      if (pendingRef.current.trips[tripId]) return;
      void (async () => {
        try {
          const remote = await fetchTripById(tripId);
          if (!remote || pendingRef.current.trips[tripId]) return;
          updateTrips((prev) =>
            prev.some((trip) => trip.id === tripId)
              ? prev.map((trip) => (trip.id === tripId ? { ...trip, ...remote.trip } : trip))
              : [...prev, remote.trip],
          );
          updateDetails((prev) => ({ ...prev, [tripId]: remote.details }));
          await ensureProfilesForDetails(remote.details);
        } catch (error) {
          console.warn('[Splitly] не удалось загрузить поездку по приглашению', error);
        }
      })();
    },
    [ensureProfilesForDetails, updateDetails, updateTrips],
  );

  const handleProfileChange = useCallback(
    (row: ProfileRow) => {
      if (!isCloudConfigured) return;
      const uid = uidRef.current;
      if (row.id === uid && pendingRef.current.profile) return;
      // Profiles are globally readable; only track people we already know.
      if (!profilesRef.current.some((profile) => profile.id === row.id)) return;
      if (row.id === uid) return;
      mergeProfilesIn([rowToProfile(row)]);
    },
    [mergeProfilesIn],
  );

  const handleConnected = useCallback(() => {
    void runSyncRef.current();
  }, []);

  const handleTripRef = useRef(handleRealtimeTrip);
  const handleMembershipRef = useRef(handleMembershipInsert);
  const handleProfileRef = useRef(handleProfileChange);
  const handleConnectedRef = useRef(handleConnected);

  useEffect(() => {
    runSyncRef.current = runSync;
  }, [runSync]);
  useEffect(() => {
    handleTripRef.current = handleRealtimeTrip;
  }, [handleRealtimeTrip]);
  useEffect(() => {
    handleMembershipRef.current = handleMembershipInsert;
  }, [handleMembershipInsert]);
  useEffect(() => {
    handleProfileRef.current = handleProfileChange;
  }, [handleProfileChange]);
  useEffect(() => {
    handleConnectedRef.current = handleConnected;
  }, [handleConnected]);

  const startRealtime = useCallback((uid: string) => {
    unsubscribeRealtimeRef.current?.();
    unsubscribeRealtimeRef.current = subscribeToCloud(uid, {
      onTripChange: (row, event, oldId) => handleTripRef.current(row, event, oldId),
      onMembershipInsert: (tripId) => handleMembershipRef.current(tripId),
      onProfileChange: (row) => handleProfileRef.current(row),
      // Incoming requests, accepts and removals arrive as friendship changes.
      onFriendChange: () => {
        void runSyncRef.current();
      },
      onConnected: () => handleConnectedRef.current(),
    });
  }, []);

  // --- Hydration ---

  useEffect(() => {
    let cancelled = false;

    const hydrateLocal = async () => {
      const bootstrap = await loadBootstrap();
      if (cancelled) return;
      tripsRef.current = bootstrap.trips;
      detailsRef.current = bootstrap.details;
      profilesRef.current = bootstrap.profiles;
      setTrips(bootstrap.trips);
      setDetails(bootstrap.details);
      setProfiles(bootstrap.profiles);
      setCurrentProfileId(bootstrap.currentProfileId);
      setHasDemoAccount(bootstrap.demoAvailable);
      setHydrated(true);
    };

    const hydrateCloud = async () => {
      const uid = await getSessionUserId();
      if (!uid) {
        // No anonymous session yet: onboarding will create one on submit.
        if (!cancelled) setHydrated(true);
        return;
      }
      uidRef.current = uid;

      const [cached, pending] = await Promise.all([loadCachedState(), loadPendingOps()]);
      pendingRef.current = pending;

      let profile = cached.profiles.find((item) => item.id === uid) ?? null;
      let cachedProfiles = cached.profiles;
      if (!profile) {
        // Cache was cleared or sign-up was interrupted: try the server profile.
        try {
          const remote = await fetchProfileById(uid);
          if (remote) {
            profile = remote;
            cachedProfiles = [remote];
          }
        } catch (error) {
          console.warn('[Splitly] не удалось загрузить профиль', error);
        }
      }

      if (cancelled) return;
      if (!profile) {
        uidRef.current = null;
        setHydrated(true);
        return;
      }

      const hasCache = cached.profiles.some((item) => item.id === uid);
      tripsRef.current = hasCache ? cached.trips : [];
      detailsRef.current = hasCache ? cached.details : {};
      profilesRef.current = cachedProfiles;
      setTrips(tripsRef.current);
      setDetails(detailsRef.current);
      setProfiles(cachedProfiles);
      setCurrentProfileId(uid);
      setHydrated(true);

      startRealtime(uid);
      void runSyncRef.current();
    };

    const hydrate = async () => {
      try {
        if (isCloudConfigured) {
          await hydrateCloud();
        } else {
          await hydrateLocal();
        }
      } catch (error) {
        console.warn('[Splitly] hydration failed', error);
        if (!cancelled) {
          if (isCloudConfigured) setStatus('offline');
          setHydrated(true);
        }
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
      unsubscribeRealtimeRef.current?.();
      unsubscribeRealtimeRef.current = null;
    };
  }, [setStatus, startRealtime]);

  // Retry sync when the app returns to the foreground or the network is back.
  useEffect(() => {
    if (!isCloudConfigured) return;

    const requestSync = () => {
      if (!uidRef.current) return;
      void runSyncRef.current();
    };

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') requestSync();
    });
    const onOnline = () => requestSync();
    const hasWindow = Platform.OS === 'web' && typeof window !== 'undefined';
    if (hasWindow) window.addEventListener('online', onOnline);

    const timer = setInterval(() => {
      if (!uidRef.current) return;
      if (hasPendingOps(pendingRef.current) || syncStatusRef.current === 'offline') {
        requestSync();
      }
    }, 20000);

    return () => {
      appStateSub.remove();
      if (hasWindow) window.removeEventListener('online', onOnline);
      clearInterval(timer);
    };
  }, []);

  // Local cache persistence (works in both local and cloud mode).
  useEffect(() => {
    if (hydrated) void saveTrips(trips);
  }, [trips, hydrated]);

  useEffect(() => {
    if (hydrated) void saveAllDetails(details);
  }, [details, hydrated]);

  useEffect(() => {
    if (hydrated) void saveProfiles(profiles);
  }, [profiles, hydrated]);

  useEffect(() => {
    if (hydrated) void saveCurrentProfileId(currentProfileId);
  }, [currentProfileId, hydrated]);

  const currentProfile = useMemo(
    () => profiles.find((profile) => profile.id === currentProfileId) ?? null,
    [profiles, currentProfileId],
  );

  // --- Pending-op markers ---

  const markTripOp = useCallback((tripId: string, op: PendingTripOp) => {
    if (!isCloudConfigured || !uidRef.current) return;
    pendingRef.current = {
      ...pendingRef.current,
      trips: { ...pendingRef.current.trips, [tripId]: op },
    };
    void savePendingOps(pendingRef.current);
    void runSyncRef.current();
  }, []);

  const markTripUpsert = useCallback(
    (tripId: string) => markTripOp(tripId, { kind: 'upsert' }),
    [markTripOp],
  );

  const markProfile = useCallback(() => {
    if (!isCloudConfigured || !uidRef.current) return;
    pendingRef.current = { ...pendingRef.current, profile: {} };
    void savePendingOps(pendingRef.current);
    void runSyncRef.current();
  }, []);

  const markFriendship = useCallback((friendId: string, op: PendingFriendOp) => {
    if (!isCloudConfigured || !uidRef.current) return;
    pendingRef.current = {
      ...pendingRef.current,
      friendships: { ...pendingRef.current.friendships, [friendId]: { op } },
    };
    void savePendingOps(pendingRef.current);
    void runSyncRef.current();
  }, []);

  // --- Trip mutations ---

  const createTrip = useCallback(
    (input: TripInput) => {
      const now = Date.now();
      const trip: Trip = {
        id: makeId('trip'),
        name: input.name.trim(),
        destination: input.destination?.trim() || undefined,
        emoji: input.emoji || '🧳',
        createdAt: now,
        updatedAt: now,
        status: 'active',
        ownerId: currentProfile?.id,
        inviteCode: isCloudConfigured ? generateInviteCode() : undefined,
      };

      updateTrips((previous) => [...previous, trip]);
      updateDetails((previous) => ({
        ...previous,
        [trip.id]: {
          participants: currentProfile ? [currentProfile.id] : [],
          expenses: [],
        },
      }));
      markTripUpsert(trip.id);
      return trip;
    },
    [currentProfile, markTripUpsert, updateDetails, updateTrips],
  );

  const updateTrip = useCallback(
    (tripId: string, input: TripInput) => {
      updateTrips((previous) =>
        previous.map((trip) =>
          trip.id === tripId
            ? {
                ...trip,
                name: input.name.trim() || trip.name,
                destination: input.destination?.trim() || undefined,
                emoji: input.emoji || trip.emoji,
                updatedAt: Date.now(),
              }
            : trip,
        ),
      );
      markTripUpsert(tripId);
    },
    [markTripUpsert, updateTrips],
  );

  const deleteTrip = useCallback(
    (tripId: string) => {
      const trip = tripsRef.current.find((item) => item.id === tripId);
      updateTrips((previous) => previous.filter((item) => item.id !== tripId));
      updateDetails((previous) => {
        const next = { ...previous };
        delete next[tripId];
        return next;
      });
      if (isCloudConfigured) {
        // Only the owner deletes the shared trip; members leave it instead.
        const owner = !trip?.ownerId || trip.ownerId === uidRef.current;
        markTripOp(tripId, { kind: 'delete', owner });
      }
    },
    [markTripOp, updateDetails, updateTrips],
  );

  const completeTrip = useCallback(
    (tripId: string) => {
      const now = Date.now();
      updateTrips((previous) =>
        previous.map((trip) =>
          trip.id === tripId
            ? { ...trip, status: 'completed', completedAt: now, updatedAt: now }
            : trip,
        ),
      );
      markTripUpsert(tripId);
    },
    [markTripUpsert, updateTrips],
  );

  const reopenTrip = useCallback(
    (tripId: string) => {
      updateTrips((previous) =>
        previous.map((trip) =>
          trip.id === tripId
            ? { ...trip, status: 'active', completedAt: undefined, updatedAt: Date.now() }
            : trip,
        ),
      );
      markTripUpsert(tripId);
    },
    [markTripUpsert, updateTrips],
  );

  const addParticipant = useCallback(
    (tripId: string, profileId: string) => {
      const activeId = isCloudConfigured ? uidRef.current : currentProfileId;
      const activeProfile = profilesRef.current.find((profile) => profile.id === activeId);
      if (!profileId || !activeProfile) return;

      const allowed =
        profileId === activeProfile.id || (activeProfile.friendIds ?? []).includes(profileId);
      if (!allowed) return;

      const current = detailsRef.current[tripId] ?? emptyDetails();
      if (current.participants.includes(profileId)) return;

      updateDetails((previous) => {
        const base = previous[tripId] ?? emptyDetails();
        if (base.participants.includes(profileId)) return previous;
        return {
          ...previous,
          [tripId]: { ...base, participants: [...base.participants, profileId] },
        };
      });
      updateTrips((previous) =>
        previous.map((trip) =>
          trip.id === tripId ? { ...trip, updatedAt: Date.now() } : trip,
        ),
      );
      markTripUpsert(tripId);
    },
    [currentProfileId, markTripUpsert, updateDetails, updateTrips],
  );

  const removeParticipant = useCallback(
    (tripId: string, profileId: string) => {
      const current = detailsRef.current[tripId];
      if (!current || !current.participants.includes(profileId)) return;
      updateDetails((previous) => {
        const base = previous[tripId];
        if (!base) return previous;
        return {
          ...previous,
          [tripId]: {
            ...base,
            participants: base.participants.filter((participant) => participant !== profileId),
          },
        };
      });
      updateTrips((previous) =>
        previous.map((trip) =>
          trip.id === tripId ? { ...trip, updatedAt: Date.now() } : trip,
        ),
      );
      markTripUpsert(tripId);
    },
    [markTripUpsert, updateDetails, updateTrips],
  );

  const addExpense = useCallback(
    (tripId: string, input: ExpenseInput) => {
      const participants = Array.from(new Set(input.participants));
      if (participants.length === 0 || input.amount <= 0) return;

      const expense: Expense = {
        id: Date.now(),
        payer: input.payer,
        amount: Math.round(input.amount * 100) / 100,
        description: input.description.trim() || 'Без описания',
        participants,
        splitAmount: Math.round((input.amount / participants.length) * 100) / 100,
        category: input.category,
        date: Date.now(),
      };

      updateDetails((previous) => {
        const current = previous[tripId] ?? emptyDetails();
        return {
          ...previous,
          [tripId]: { ...current, expenses: [expense, ...current.expenses] },
        };
      });
      updateTrips((previous) =>
        previous.map((trip) =>
          trip.id === tripId ? { ...trip, updatedAt: Date.now() } : trip,
        ),
      );
      markTripUpsert(tripId);
    },
    [markTripUpsert, updateDetails, updateTrips],
  );

  const deleteExpense = useCallback(
    (tripId: string, expenseId: number) => {
      const current = detailsRef.current[tripId];
      if (!current || !current.expenses.some((expense) => expense.id === expenseId)) return;
      updateDetails((previous) => {
        const base = previous[tripId];
        if (!base) return previous;
        return {
          ...previous,
          [tripId]: {
            ...base,
            expenses: base.expenses.filter((expense) => expense.id !== expenseId),
          },
        };
      });
      updateTrips((previous) =>
        previous.map((trip) =>
          trip.id === tripId ? { ...trip, updatedAt: Date.now() } : trip,
        ),
      );
      markTripUpsert(tripId);
    },
    [markTripUpsert, updateDetails, updateTrips],
  );

  // --- Profile and friends ---

  const updateProfile = useCallback(
    (profileId: string, input: ProfileUpdateInput) => {
      const previousProfile = profilesRef.current.find((profile) => profile.id === profileId);
      const nextName = input.name.trim();
      const username = normalizeUsername(input.username);
      const phone = normalizePhone(input.phone);
      if (!previousProfile || !nextName) return false;
      if (
        profilesRef.current.some(
          (profile) => profile.id !== profileId && sameName(profile.name, nextName),
        )
      ) {
        return false;
      }
      if (!isValidUsername(username)) return false;
      // Cloud accounts start without a phone number; it stays optional there.
      if (!(isCloudConfigured && phone === '') && !isValidPhone(phone)) return false;
      if (
        profilesRef.current.some(
          (profile) =>
            profile.id !== profileId &&
            profile.username &&
            normalizeUsername(profile.username) === username,
        )
      ) {
        return false;
      }
      if (
        phone !== '' &&
        profilesRef.current.some(
          (profile) => profile.id !== profileId && profile.phone === phone,
        )
      ) {
        return false;
      }

      updateProfiles((previous) =>
        previous.map((profile) =>
          profile.id === profileId
            ? {
                ...profile,
                name: nextName,
                username,
                phone: phone || undefined,
                email: input.email?.trim() || undefined,
                color: input.color,
                avatarUri: input.avatarUri,
                updatedAt: Date.now(),
              }
            : profile,
        ),
      );
      if (isCloudConfigured && profileId === currentProfileId) markProfile();
      return true;
    },
    [currentProfileId, markProfile, updateProfiles],
  );

  // In cloud mode the lists are updated optimistically and then pushed as
  // friendship RPCs; the next pull reconciles them with the server. In local
  // mode both profiles on this device are updated so switching accounts shows
  // the request and the answer.
  const sendFriendRequest = useCallback(
    (profileId: string, knownProfile?: Profile) => {
      const activeId = isCloudConfigured ? uidRef.current : currentProfileId;
      if (!activeId || !profileId || profileId === activeId) return;
      if (knownProfile && !profilesRef.current.some((profile) => profile.id === knownProfile.id)) {
        mergeProfilesIn([knownProfile]);
      }
      const active = profilesRef.current.find((profile) => profile.id === activeId);
      if (!active) return;
      if ((active.friendIds ?? []).includes(profileId)) return;
      if ((active.outgoingRequestIds ?? []).includes(profileId)) return;

      // The other person already sent a request: adding them accepts it.
      if ((active.incomingRequestIds ?? []).includes(profileId)) {
        updateProfiles((previous) =>
          previous.map((profile) => {
            if (profile.id === activeId) {
              return {
                ...profile,
                friendIds: withId(profile.friendIds, profileId),
                incomingRequestIds: withoutId(profile.incomingRequestIds, profileId),
              };
            }
            if (!isCloudConfigured && profile.id === profileId) {
              return {
                ...profile,
                friendIds: withId(profile.friendIds, activeId),
                outgoingRequestIds: withoutId(profile.outgoingRequestIds, activeId),
              };
            }
            return profile;
          }),
        );
        markFriendship(profileId, 'accept');
        return;
      }

      updateProfiles((previous) =>
        previous.map((profile) => {
          if (profile.id === activeId) {
            return {
              ...profile,
              outgoingRequestIds: withId(profile.outgoingRequestIds, profileId),
            };
          }
          if (!isCloudConfigured && profile.id === profileId) {
            return {
              ...profile,
              incomingRequestIds: withId(profile.incomingRequestIds, activeId),
            };
          }
          return profile;
        }),
      );
      markFriendship(profileId, 'add');
    },
    [currentProfileId, markFriendship, mergeProfilesIn, updateProfiles],
  );

  const acceptFriendRequest = useCallback(
    (profileId: string) => {
      const activeId = isCloudConfigured ? uidRef.current : currentProfileId;
      if (!activeId || !profileId || profileId === activeId) return;
      updateProfiles((previous) =>
        previous.map((profile) => {
          if (profile.id === activeId) {
            return {
              ...profile,
              friendIds: withId(profile.friendIds, profileId),
              incomingRequestIds: withoutId(profile.incomingRequestIds, profileId),
              outgoingRequestIds: withoutId(profile.outgoingRequestIds, profileId),
            };
          }
          if (!isCloudConfigured && profile.id === profileId) {
            return {
              ...profile,
              friendIds: withId(profile.friendIds, activeId),
              outgoingRequestIds: withoutId(profile.outgoingRequestIds, activeId),
              incomingRequestIds: withoutId(profile.incomingRequestIds, activeId),
            };
          }
          return profile;
        }),
      );
      markFriendship(profileId, 'accept');
    },
    [currentProfileId, markFriendship, updateProfiles],
  );

  const declineFriendRequest = useCallback(
    (profileId: string) => {
      const activeId = isCloudConfigured ? uidRef.current : currentProfileId;
      if (!activeId || !profileId) return;
      updateProfiles((previous) =>
        previous.map((profile) => {
          if (profile.id === activeId) {
            return {
              ...profile,
              incomingRequestIds: withoutId(profile.incomingRequestIds, profileId),
            };
          }
          if (!isCloudConfigured && profile.id === profileId) {
            return {
              ...profile,
              outgoingRequestIds: withoutId(profile.outgoingRequestIds, activeId),
            };
          }
          return profile;
        }),
      );
      markFriendship(profileId, 'decline');
    },
    [currentProfileId, markFriendship, updateProfiles],
  );

  const removeFriend = useCallback(
    (profileId: string) => {
      const activeId = isCloudConfigured ? uidRef.current : currentProfileId;
      if (!activeId) return;
      updateProfiles((previous) =>
        previous.map((profile) => {
          if (profile.id === activeId) {
            return {
              ...profile,
              friendIds: withoutId(profile.friendIds, profileId),
              outgoingRequestIds: withoutId(profile.outgoingRequestIds, profileId),
            };
          }
          if (!isCloudConfigured && profile.id === profileId) {
            return {
              ...profile,
              friendIds: withoutId(profile.friendIds, activeId),
              incomingRequestIds: withoutId(profile.incomingRequestIds, activeId),
            };
          }
          return profile;
        }),
      );
      markFriendship(profileId, 'remove');
    },
    [currentProfileId, markFriendship, updateProfiles],
  );

  const searchProfiles = useCallback(async (query: string): Promise<Profile[]> => {
    if (!isCloudConfigured) return [];
    if (query.trim().length < 2) return [];
    try {
      return await searchProfilesCloud(query);
    } catch (error) {
      console.warn('[Splitly] поиск профилей недоступен', error);
      return [];
    }
  }, []);

  // --- Cloud onboarding and joining ---

  const onboardCloud = useCallback(
    async (rawName: string, rawUsername: string): Promise<AuthResult> => {
      if (!isCloudConfigured) {
        return { ok: false, error: 'Облачная синхронизация не настроена.' };
      }
      const name = rawName.trim();
      const username = normalizeUsername(rawUsername);

      if (name.length < 2) {
        return { ok: false, error: 'Введите имя — хотя бы два символа.' };
      }
      if (name.length > 60) {
        return { ok: false, error: 'Имя слишком длинное — до 60 символов.' };
      }
      if (!isValidUsername(username)) {
        return { ok: false, error: 'Username: 3–20 символов, латиница, цифры и «_».' };
      }

      try {
        const { profile, userId } = await createCloudProfile(name, username);
        uidRef.current = userId;

        // Cloud accounts start clean: demo data from local mode is not uploaded.
        const pending: PendingOps = { profile: {}, trips: {}, friendships: {} };
        pendingRef.current = pending;
        updateTrips(() => []);
        updateDetails(() => ({}));
        updateProfiles(() => [profile]);
        setCurrentProfileId(profile.id);
        setHasDemoAccount(false);
        setSyncError('');
        await Promise.all([
          saveTrips([]),
          saveAllDetails({}),
          saveProfiles([profile]),
          saveCurrentProfileId(profile.id),
          savePendingOps(pending),
        ]);

        startRealtime(userId);
        void runSyncRef.current();
        return { ok: true };
      } catch (error) {
        if (error instanceof CloudError) {
          if (error.code === 'username_taken') return { ok: false, error: error.message };
          if (error.code === 'network') {
            return {
              ok: false,
              error: 'Нет соединения с сервером. Проверьте интернет и попробуйте снова.',
            };
          }
          if (error.code === 'auth') {
            return {
              ok: false,
              error: 'Не удалось создать аккаунт. Проверьте, что в Supabase включён вход Anonymous sign-ins.',
            };
          }
          return { ok: false, error: error.message };
        }
        return { ok: false, error: 'Не удалось создать профиль. Попробуйте ещё раз.' };
      }
    },
    [startRealtime, updateDetails, updateProfiles, updateTrips],
  );

  const joinTrip = useCallback(
    async (rawCode: string): Promise<JoinResult> => {
      if (!isCloudConfigured) {
        return { ok: false, error: 'Присоединение по коду работает только с облачной синхронизацией.' };
      }
      if (!uidRef.current) {
        return { ok: false, error: 'Сначала создайте профиль.' };
      }
      try {
        const remote = await joinTripByCode(rawCode);
        updateTrips((previous) =>
          previous.some((trip) => trip.id === remote.trip.id)
            ? previous.map((trip) =>
                trip.id === remote.trip.id ? { ...trip, ...remote.trip } : trip,
              )
            : [...previous, remote.trip],
        );
        updateDetails((previous) => ({ ...previous, [remote.trip.id]: remote.details }));
        await ensureProfilesForDetails(remote.details);
        return { ok: true, tripId: remote.trip.id };
      } catch (error) {
        if (error instanceof CloudError) return { ok: false, error: error.message };
        return { ok: false, error: 'Не удалось присоединиться к поездке. Попробуйте ещё раз.' };
      }
    },
    [ensureProfilesForDetails, updateDetails, updateTrips],
  );

  // --- Local prototype auth (used only without cloud configuration) ---

  const signIn = useCallback(
    async (login: string, password: string): Promise<AuthResult> => {
      if (isCloudConfigured) {
        return { ok: false, error: 'Вход по паролю доступен только в локальном режиме.' };
      }
      const profile = findProfileByLogin(profilesRef.current, login);
      if (!profile) {
        return {
          ok: false,
          error: 'Аккаунт не найден. Проверьте телефон или @username.',
        };
      }
      if (!(await verifyPassword(profile, password))) {
        return { ok: false, error: 'Неверный пароль. Попробуйте ещё раз.' };
      }
      setCurrentProfileId(profile.id);
      return { ok: true };
    },
    [],
  );

  const signUp = useCallback(
    async (input: SignUpInput): Promise<AuthResult> => {
      if (isCloudConfigured) {
        return { ok: false, error: 'В облачном режиме используйте создание профиля.' };
      }
      const existing = profilesRef.current;
      const name = input.name.trim();
      const username = normalizeUsername(input.username);
      const phone = normalizePhone(input.phone);

      if (name.length < 2) {
        return { ok: false, error: 'Введите имя — хотя бы два символа.' };
      }
      if (existing.some((profile) => sameName(profile.name, name))) {
        return {
          ok: false,
          error: 'На этом устройстве уже есть аккаунт с таким именем. Добавьте фамилию.',
        };
      }
      if (!isValidUsername(username)) {
        return {
          ok: false,
          error: 'Username: 3–20 символов, латиница, цифры и «_».',
        };
      }
      if (existing.some((profile) => normalizeUsername(profile.username ?? '') === username)) {
        return { ok: false, error: `@${username} уже занят. Попробуйте другой.` };
      }
      if (!isValidPhone(phone)) {
        return { ok: false, error: 'Введите номер телефона полностью.' };
      }
      if (existing.some((profile) => profile.phone === phone)) {
        return { ok: false, error: 'Этот номер уже привязан к другому аккаунту.' };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'Пароль должен быть не короче 6 символов.' };
      }

      const passwordSalt = createSalt();
      const passwordHash = await hashPassword(input.password, passwordSalt);
      const profile: Profile = {
        id: makeId('profile'),
        name,
        username,
        phone,
        passwordHash,
        passwordSalt,
        email: input.email?.trim() || undefined,
        color: avatarColor(name),
        friendIds: [],
        createdAt: Date.now(),
      };

      updateProfiles((previous) => [...previous, profile]);
      setCurrentProfileId(profile.id);
      return { ok: true };
    },
    [updateProfiles],
  );

  const signOut = useCallback(() => {
    if (isCloudConfigured) return;
    setCurrentProfileId(null);
  }, []);

  const value = useMemo<AppStore>(
    () => ({
      hydrated,
      trips,
      details,
      profiles,
      currentProfileId,
      currentProfile,
      hasDemoAccount,
      cloudMode: isCloudConfigured,
      syncStatus,
      lastSyncedAt,
      syncError,
      createTrip,
      updateTrip,
      deleteTrip,
      completeTrip,
      reopenTrip,
      addParticipant,
      removeParticipant,
      addExpense,
      deleteExpense,
      updateProfile,
      sendFriendRequest,
      acceptFriendRequest,
      declineFriendRequest,
      removeFriend,
      searchProfiles,
      joinTrip,
      onboardCloud,
      signIn,
      signUp,
      signOut,
    }),
    [
      hydrated,
      trips,
      details,
      profiles,
      currentProfileId,
      currentProfile,
      hasDemoAccount,
      syncStatus,
      lastSyncedAt,
      syncError,
      createTrip,
      updateTrip,
      deleteTrip,
      completeTrip,
      reopenTrip,
      addParticipant,
      removeParticipant,
      addExpense,
      deleteExpense,
      updateProfile,
      sendFriendRequest,
      acceptFriendRequest,
      declineFriendRequest,
      removeFriend,
      searchProfiles,
      joinTrip,
      onboardCloud,
      signIn,
      signUp,
      signOut,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore() {
  const store = useContext(AppStoreContext);
  if (!store) {
    throw new Error('useAppStore must be used inside AppProvider');
  }
  return store;
}
