import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { LeaderboardEntry, PlayerProgress, RaceModeId, TrackId } from '../types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

void testConnection();

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeDriverName(name: string): string {
  const trimmed = name.trim().slice(0, 32);
  return trimmed.length >= 2 ? trimmed : 'Street Racer';
}

function sanitizeId(id: string, fallback: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function clampInt(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export async function fetchCloudProfile(uid: string): Promise<PlayerProgress | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      driverName: String(data.driverName ?? 'Street Racer'),
      coins: Number(data.coins ?? 5000),
      selectedCarId: String(data.selectedCarId ?? 'vortex_gt'),
      ownedCarIds: Array.isArray(data.ownedCarIds) ? data.ownedCarIds : ['vortex_gt'],
      carCustomizations: (data.carCustomizations as PlayerProgress['carCustomizations']) ?? {},
      achievements: Array.isArray(data.achievements) ? data.achievements : [],
      careerWins: Number(data.careerWins ?? 0),
      totalRaces: Number(data.totalRaces ?? 0),
      totalWins: Number(data.totalWins ?? 0),
      totalDriftScore: Number(data.totalDriftScore ?? 0),
      bestTopSpeedKmh: Number(data.bestTopSpeedKmh ?? 0),
      dailyStreak: Number(data.dailyStreak ?? 0),
      lastDailyClaimDay: String(data.lastDailyClaimDay ?? ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProfile(uid: string, progress: PlayerProgress): Promise<void> {
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);

  const payload = {
    uid,
    driverName: sanitizeDriverName(progress.driverName),
    coins: clampInt(progress.coins, 0, 100000000),
    selectedCarId: sanitizeId(progress.selectedCarId, 'vortex_gt'),
    ownedCarIds: progress.ownedCarIds.slice(0, 24),
    carCustomizations: Object.fromEntries(
      Object.entries(progress.carCustomizations).slice(0, 24),
    ),
    achievements: progress.achievements.slice(0, 32),
    careerWins: clampInt(progress.careerWins, 0, 100000),
    totalRaces: clampInt(progress.totalRaces, 0, 1000000),
    totalWins: clampInt(progress.totalWins, 0, 1000000),
    totalDriftScore: clampInt(progress.totalDriftScore, 0, 100000000),
    bestTopSpeedKmh: clampInt(progress.bestTopSpeedKmh, 0, 700),
    dailyStreak: clampInt(progress.dailyStreak, 0, 3650),
    lastDailyClaimDay: String(progress.lastDailyClaimDay).slice(0, 16),
  };

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        driverName: payload.driverName,
        coins: payload.coins,
        selectedCarId: payload.selectedCarId,
        ownedCarIds: payload.ownedCarIds,
        carCustomizations: payload.carCustomizations,
        achievements: payload.achievements,
        careerWins: payload.careerWins,
        totalRaces: payload.totalRaces,
        totalWins: payload.totalWins,
        totalDriftScore: payload.totalDriftScore,
        bestTopSpeedKmh: payload.bestTopSpeedKmh,
        dailyStreak: payload.dailyStreak,
        lastDailyClaimDay: payload.lastDailyClaimDay,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitLeaderboardScore(
  uid: string,
  entry: Omit<LeaderboardEntry, 'id' | 'uid'>,
): Promise<void> {
  const entryId = sanitizeId(`${uid}_${entry.trackId}_${entry.mode}`, uid);
  const path = `leaderboard/${entryId}`;
  const docRef = doc(db, 'leaderboard', entryId);

  const sanitized = {
    uid,
    driverName: sanitizeDriverName(entry.driverName),
    trackId: sanitizeId(entry.trackId, 'city_highway'),
    mode: entry.mode,
    carId: sanitizeId(entry.carId, 'vortex_gt'),
    score: clampInt(entry.score, 0, 10000000),
    bestLapMs: clampInt(entry.bestLapMs, 0, 3600000),
    totalTimeMs: clampInt(entry.totalTimeMs, 0, 7200000),
    topSpeedKmh: clampInt(entry.topSpeedKmh, 0, 700),
    driftScore: clampInt(entry.driftScore, 0, 10000000),
  };

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevScore = Number(existing.data()?.score ?? 0);
      if (sanitized.score >= prevScore) {
        await updateDoc(docRef, {
          driverName: sanitized.driverName,
          carId: sanitized.carId,
          score: sanitized.score,
          bestLapMs: sanitized.bestLapMs,
          totalTimeMs: sanitized.totalTimeMs,
          topSpeedKmh: sanitized.topSpeedKmh,
          driftScore: sanitized.driftScore,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLeaderboard(
  trackFilter?: TrackId | 'all',
  modeFilter?: RaceModeId | 'all',
): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const constraints = [];
    if (trackFilter && trackFilter !== 'all') {
      constraints.push(where('trackId', '==', trackFilter));
    }
    if (modeFilter && modeFilter !== 'all') {
      constraints.push(where('mode', '==', modeFilter));
    }
    constraints.push(orderBy('score', 'desc'));
    constraints.push(limit(25));

    const q = query(collection(db, 'leaderboard'), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid ?? ''),
        driverName: String(data.driverName ?? 'Driver'),
        trackId: data.trackId as TrackId,
        mode: data.mode as RaceModeId,
        carId: String(data.carId ?? 'vortex_gt'),
        score: Number(data.score ?? 0),
        bestLapMs: Number(data.bestLapMs ?? 0),
        totalTimeMs: Number(data.totalTimeMs ?? 0),
        topSpeedKmh: Number(data.topSpeedKmh ?? 0),
        driftScore: Number(data.driftScore ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
