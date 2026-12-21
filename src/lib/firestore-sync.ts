import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe
} from 'firebase/firestore';
import { getFirebaseDb, isLeaderEmail } from './firebase';
import {
  clearActivePunishment,
  clearAllActivePunishments,
  createInitialState,
  getDailyProgress,
  getLocalDateKey,
  normalizeState,
  type ActivityLogEntry,
  type Habit,
  type ImtinanState,
  type LeaderNote,
  type PunishmentRecord
} from './imtinan-logic';

export type UserRole = 'leader' | 'member';

export interface TodaySummarySnapshot {
  dateKey: string;
  completionPercentage: number;
  completedCount: number;
  totalCount: number;
  habits: Habit[];
  activePunishments: PunishmentRecord[];
  coffeeBanUntil: number | null;
  leaderNotes: LeaderNote[];
  lastActivityText: string;
  lastActivityAt: number;
}

export interface UserProfileDoc {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  createdAtMs: number;
  updatedAtMs: number;
  todayKey?: string;
  todaySummary?: TodaySummarySnapshot;
}

export interface DayDocument {
  dateKey: string;
  habits: Habit[];
  punishments: string[];
  activePunishments: PunishmentRecord[];
  coffeeBanUntil: number | null;
  leaderNotes: LeaderNote[];
  lastActivityText: string;
  lastActivityAt: number;
  settings: { soundEnabled: boolean };
  progress: { completed: number; total: number; percentage: number };
  updatedAtMs: number;
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function buildTodaySummary(state: ImtinanState, dateKey: string): TodaySummarySnapshot {
  const progress = getDailyProgress(state.habits);
  return {
    dateKey,
    completionPercentage: progress.percentage,
    completedCount: progress.completed,
    totalCount: progress.total,
    habits: state.habits,
    activePunishments: state.activePunishments || [],
    coffeeBanUntil: state.coffeeBanUntil ?? null,
    leaderNotes: state.leaderNotes || [],
    lastActivityText: state.lastActivityText || 'متصل في امتنان ✨',
    lastActivityAt: state.lastActivityAt || Date.now()
  };
}

export async function upsertUserProfile(params: {
  uid: string;
  name: string;
  email: string;
}): Promise<UserProfileDoc> {
  const db = getFirebaseDb();
  const now = Date.now();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim() || cleanEmail.split('@')[0] || 'مشتركة امتنان';

  if (!db) {
    return {
      uid: params.uid,
      name: cleanName,
      email: cleanEmail,
      role: isLeaderEmail(cleanEmail) ? 'leader' : 'member',
      createdAtMs: now,
      updatedAtMs: now
    };
  }

  const userRef = doc(db, 'users', params.uid);
  const existingSnap = await getDoc(userRef);
  const existingData = existingSnap.exists() ? (existingSnap.data() as Partial<UserProfileDoc>) : null;

  const resolvedRole: UserRole =
    isLeaderEmail(cleanEmail) || existingData?.role === 'leader' ? 'leader' : 'member';

  const profilePayload: UserProfileDoc = {
    uid: params.uid,
    name: cleanName || existingData?.name || 'مشتركة امتنان',
    email: cleanEmail || existingData?.email || '',
    role: resolvedRole,
    createdAtMs: existingData?.createdAtMs || now,
    updatedAtMs: now
  };

  await setDoc(
    userRef,
    {
      ...profilePayload,
      createdAt: existingSnap.exists() ? existingData?.createdAtMs || serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  return profilePayload;
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfileDoc | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) {
    onData(null);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Partial<UserProfileDoc>;
      const email = data.email || '';
      const role: UserRole =
        data.role === 'leader' || isLeaderEmail(email) ? 'leader' : 'member';
      onData({
        uid: snap.id,
        name: data.name || 'مشتركة امتنان',
        email,
        role,
        createdAtMs: data.createdAtMs || Date.now(),
        updatedAtMs: data.updatedAtMs || Date.now(),
        todayKey: data.todayKey,
        todaySummary: data.todaySummary
      });
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeTodayDayState(
  uid: string,
  dateKey: string,
  onData: (state: ImtinanState | null, updatedAtMs: number) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) {
    onData(null, 0);
    return () => {};
  }

  const dayRef = doc(db, 'users', uid, 'days', dateKey);
  return onSnapshot(
    dayRef,
    (snap) => {
      if (!snap.exists()) {
        onData(null, 0);
        return;
      }
      const raw = snap.data() as Partial<DayDocument>;
      const normalized = normalizeState(
        {
          version: 2,
          lastActiveDate: raw.dateKey || dateKey,
          habits: raw.habits,
          punishments: raw.punishments,
          activePunishments: raw.activePunishments,
          coffeeBanUntil: raw.coffeeBanUntil ?? null,
          leaderNotes: raw.leaderNotes || [],
          lastActivityText: raw.lastActivityText,
          lastActivityAt: raw.lastActivityAt,
          settings: raw.settings
        },
        Date.now()
      );
      onData(normalized, raw.updatedAtMs || 0);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function syncDayStateToCloud(
  uid: string,
  state: ImtinanState,
  logEntry?: Omit<ActivityLogEntry, 'createdAtMs'>
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const now = Date.now();
  const dateKey = state.lastActiveDate || getLocalDateKey(now);
  const progress = getDailyProgress(state.habits);
  const summary = buildTodaySummary(state, dateKey);

  const dayPayload = stripUndefined({
    dateKey,
    habits: state.habits,
    punishments: state.punishments,
    activePunishments: state.activePunishments || [],
    coffeeBanUntil: state.coffeeBanUntil ?? null,
    leaderNotes: state.leaderNotes || [],
    lastActivityText: state.lastActivityText || 'تحديث المهام ✨',
    lastActivityAt: state.lastActivityAt || now,
    settings: state.settings,
    progress,
    updatedAtMs: now
  });

  const dayRef = doc(db, 'users', uid, 'days', dateKey);
  const userRef = doc(db, 'users', uid);

  const writes: Promise<unknown>[] = [
    setDoc(
      dayRef,
      {
        ...dayPayload,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    ),
    setDoc(
      userRef,
      {
        todayKey: dateKey,
        todaySummary: stripUndefined(summary),
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    )
  ];

  if (logEntry) {
    const logsRef = collection(db, 'users', uid, 'logs');
    writes.push(
      addDoc(logsRef, {
        ...stripUndefined(logEntry),
        createdAtMs: now,
        createdAt: serverTimestamp()
      })
    );
  }

  await Promise.all(writes);
}

export function subscribeAllMembers(
  onData: (members: UserProfileDoc[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) {
    onData([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, 'users'),
    (snap) => {
      const list: UserProfileDoc[] = snap.docs.map((d) => {
        const data = d.data() as Partial<UserProfileDoc>;
        const email = data.email || '';
        const role: UserRole =
          data.role === 'leader' || isLeaderEmail(email) ? 'leader' : 'member';
        return {
          uid: d.id,
          name: data.name || 'مشتركة امتنان',
          email,
          role,
          createdAtMs: data.createdAtMs || Date.now(),
          updatedAtMs: data.updatedAtMs || Date.now(),
          todayKey: data.todayKey,
          todaySummary: data.todaySummary
        };
      });
      list.sort((a, b) => (b.todaySummary?.lastActivityAt || b.updatedAtMs) - (a.todaySummary?.lastActivityAt || a.updatedAtMs));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeMemberLogs(
  uid: string,
  onData: (logs: ActivityLogEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) {
    onData([]);
    return () => {};
  }

  const q = query(collection(db, 'users', uid, 'logs'), orderBy('createdAtMs', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const entries: ActivityLogEntry[] = snap.docs.map((d) => {
        const data = d.data() as Partial<ActivityLogEntry>;
        return {
          id: d.id,
          action: data.action || 'activity',
          habitId: data.habitId ?? null,
          habitName: data.habitName ?? null,
          message: data.message || '',
          punishmentText: data.punishmentText ?? null,
          createdAtMs: data.createdAtMs || Date.now()
        };
      });
      onData(entries);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

async function readOrInitMemberTodayState(uid: string, dateKey: string): Promise<ImtinanState> {
  const db = getFirebaseDb();
  if (!db) return createInitialState();

  const dayRef = doc(db, 'users', uid, 'days', dateKey);
  const snap = await getDoc(dayRef);
  if (snap.exists()) {
    const raw = snap.data() as Partial<DayDocument>;
    return normalizeState(
      {
        version: 2,
        lastActiveDate: raw.dateKey || dateKey,
        habits: raw.habits,
        punishments: raw.punishments,
        activePunishments: raw.activePunishments,
        coffeeBanUntil: raw.coffeeBanUntil ?? null,
        leaderNotes: raw.leaderNotes || [],
        lastActivityText: raw.lastActivityText,
        lastActivityAt: raw.lastActivityAt,
        settings: raw.settings
      },
      Date.now()
    );
  }

  const userSnap = await getDoc(doc(db, 'users', uid));
  if (userSnap.exists()) {
    const userData = userSnap.data() as Partial<UserProfileDoc>;
    if (userData.todaySummary?.habits?.length) {
      return normalizeState(
        {
          version: 2,
          lastActiveDate: dateKey,
          habits: userData.todaySummary.habits,
          activePunishments: userData.todaySummary.activePunishments || [],
          coffeeBanUntil: userData.todaySummary.coffeeBanUntil ?? null,
          leaderNotes: userData.todaySummary.leaderNotes || [],
          lastActivityText: userData.todaySummary.lastActivityText,
          lastActivityAt: userData.todaySummary.lastActivityAt
        },
        Date.now()
      );
    }
  }

  return createInitialState();
}

export async function leaderClearMemberPunishment(
  memberUid: string,
  punishmentId: string | 'ALL',
  leaderName: string
): Promise<void> {
  const now = Date.now();
  const dateKey = getLocalDateKey(now);
  const current = await readOrInitMemberTodayState(memberUid, dateKey);

  const updated =
    punishmentId === 'ALL'
      ? clearAllActivePunishments(current)
      : clearActivePunishment(current, punishmentId);

  const message =
    punishmentId === 'ALL'
      ? `قام الليدر (${leaderName}) بتصفير جميع العقوبات النشطة ✨`
      : `قام الليدر (${leaderName}) بإزالة عقوبة من السجل ✓`;

  const nextState: ImtinanState = {
    ...updated,
    lastActivityText: message,
    lastActivityAt: now
  };

  await syncDayStateToCloud(memberUid, nextState, {
    action: punishmentId === 'ALL' ? 'leader_reset_punishments' : 'leader_clear_punishment',
    message
  });
}

export async function leaderAddMemberNote(
  memberUid: string,
  noteText: string,
  leader: { name: string; email: string }
): Promise<void> {
  const trimmed = noteText.trim();
  if (!trimmed) return;

  const now = Date.now();
  const dateKey = getLocalDateKey(now);
  const current = await readOrInitMemberTodayState(memberUid, dateKey);

  const newNote: LeaderNote = {
    id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
    text: trimmed,
    authorName: leader.name || 'الليدر',
    authorEmail: leader.email || '',
    createdAt: now
  };

  const message = `ملاحظة من الليدر (${leader.name}): ${trimmed}`;
  const nextState: ImtinanState = {
    ...current,
    leaderNotes: [newNote, ...(current.leaderNotes || [])].slice(0, 20),
    lastActivityText: message,
    lastActivityAt: now
  };

  await syncDayStateToCloud(memberUid, nextState, {
    action: 'leader_note',
    message
  });
}
