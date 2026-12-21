export type HabitType = 'water' | 'coffee' | 'study' | 'sleep' | 'custom';
export type HabitStatus = 'idle' | 'active' | 'completed' | 'expired';
export type SleepStage = 'bedtime' | 'sleeping' | 'completed' | 'expired';
export type HabitIconKey =
  | 'study'
  | 'coffee'
  | 'water'
  | 'sleep'
  | 'sparkles'
  | 'heart'
  | 'flower'
  | 'fitness';

export interface Habit {
  id: string;
  type: HabitType;
  name: string;
  subtitle: string;
  icon: HabitIconKey | string;
  isCore: boolean;
  // Duration / target schedule
  mode?: 'duration' | 'targetTime';
  durationHours?: number;
  durationMinutes?: number;
  targetTime?: string;
  // Water specific
  dailyGoal?: number;
  cupsToday?: number;
  lastCupAt?: number | null;
  // Coffee specific
  dailyLimit?: number;
  // Study specific
  sessionsToday?: number;
  // Sleep specific
  minSleepHours?: number;
  minSleepMinutes?: number;
  stage?: SleepStage;
  sleepStartedAt?: number | null;
  sleepGoalTimestamp?: number | null;
  sleepGoalMs?: number;
  // Common timing & status
  startedAt: number | null;
  targetTimestamp: number | null;
  totalDurationMs: number;
  status: HabitStatus;
  completedAt?: number | null;
  warningNotified: boolean;
  punishmentTriggered?: boolean;
}

export interface PunishmentRecord {
  id: string;
  habitId: string | null;
  habitName: string;
  text: string;
  createdAt: number;
}

export interface LeaderNote {
  id: string;
  text: string;
  authorName: string;
  authorEmail: string;
  createdAt: number;
}

export interface ActivityLogEntry {
  id?: string;
  action: string;
  habitId?: string | null;
  habitName?: string | null;
  message: string;
  punishmentText?: string | null;
  createdAtMs: number;
}

export interface ImtinanSettings {
  soundEnabled: boolean;
}

export interface ImtinanState {
  version: number;
  lastActiveDate: string;
  habits: Habit[];
  punishments: string[];
  activePunishments: PunishmentRecord[];
  coffeeBanUntil: number | null;
  leaderNotes: LeaderNote[];
  points: number;
  lastActivityText: string;
  lastActivityAt: number;
  settings: ImtinanSettings;
}

export interface HabitEvaluation {
  phase: 'idle' | 'active' | 'warning' | 'completed' | 'expired' | 'banned' | 'sleeping' | 'auto_complete';
  stage?: SleepStage;
  remainingMs: number;
  elapsedMs?: number;
  progressRatio: number;
  isWarning: boolean;
  isExpired: boolean;
  isBanned?: boolean;
  canCompleteNow?: boolean;
  unlockWindow?: number;
  goalReached?: boolean;
  thresholdMs?: number;
}

export interface DailyProgress {
  completed: number;
  total: number;
  percentage: number;
}

export interface HabitTemplate {
  id?: string;
  type: HabitType;
  name: string;
  subtitle?: string;
  icon?: HabitIconKey | string;
  isCore?: boolean;
  mode?: 'duration' | 'targetTime';
  durationHours?: number;
  durationMinutes?: number;
  targetTime?: string;
  dailyGoal?: number;
  dailyLimit?: number;
  minSleepHours?: number;
  minSleepMinutes?: number;
}

export const STORAGE_KEY = 'imtinan_app_state_v2';
export const TEN_MINUTES_MS = 10 * 60 * 1000;
export const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
export const WARNING_RATIO = 0.15;
export const MIN_WARNING_MS = 5 * 1000;
export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export const DEFAULT_PUNISHMENTS: string[] = [
  'عدم شرب القهوة لمدة 3 أيام ☕🚫',
  'الشخص المفضل يختار لكِ تسريحة شعر للجامعة 💇‍♀️✨',
  'الشخص المفضل يختار لكِ لبس تلبسينه للجامعة 👗👜'
];

export const CORE_HABIT_TEMPLATES: HabitTemplate[] = [
  {
    id: 'study',
    type: 'study',
    name: 'المذاكرة',
    icon: 'study',
    subtitle: 'جلسة تركيز محمية لمدة ساعة',
    durationHours: 1,
    durationMinutes: 0,
    isCore: true
  },
  {
    id: 'coffee',
    type: 'coffee',
    name: 'القهوة',
    icon: 'coffee',
    subtitle: 'كوب واحد فقط يومياً',
    targetTime: '18:00',
    dailyLimit: 1,
    isCore: true
  },
  {
    id: 'water',
    type: 'water',
    name: 'الماء',
    icon: 'water',
    subtitle: 'كوب ماء كل ساعة بانتظام',
    durationHours: 1,
    durationMinutes: 0,
    dailyGoal: 8,
    isCore: true
  },
  {
    id: 'sleep',
    type: 'sleep',
    name: 'النوم',
    icon: 'sleep',
    subtitle: 'النوم قبل 1:30 ص لمدة 8 ساعات',
    targetTime: '01:30',
    minSleepHours: 8,
    minSleepMinutes: 0,
    isCore: true
  }
];

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function durationToMs(hours?: number, minutes?: number): number {
  const safeHours = Math.max(0, Math.min(99, Number(hours) || 0));
  const safeMinutes = Math.max(0, Math.min(59, Number(minutes) || 0));
  return (safeHours * 60 + safeMinutes) * 60 * 1000;
}

export function computeTargetFromTimeOfDay(
  timeStr: string,
  nowMs: number
): { targetTimestamp: number; totalDurationMs: number } {
  const parts = String(timeStr || '23:00').split(':');
  const hours = Math.max(0, Math.min(23, parseInt(parts[0], 10) || 0));
  const minutes = Math.max(0, Math.min(59, parseInt(parts[1], 10) || 0));

  const target = new Date(nowMs);
  target.setHours(hours, minutes, 0, 0);

  if (target.getTime() <= nowMs + 1000) {
    target.setDate(target.getDate() + 1);
  }

  const targetTimestamp = target.getTime();
  const totalDurationMs = Math.max(1000, targetTimestamp - nowMs);
  return { targetTimestamp, totalDurationMs };
}

export function getWarningThresholdMs(totalDurationMs: number, preferredMs?: number): number {
  const total = Math.max(1000, Number(totalDurationMs) || 60000);
  const cap = typeof preferredMs === 'number' ? preferredMs : TEN_MINUTES_MS;
  if (total >= cap * 1.5) {
    return cap;
  }
  return Math.max(MIN_WARNING_MS, Math.min(cap, Math.round(total * WARNING_RATIO)));
}

export function getStudyUnlockWindowMs(totalDurationMs: number): number {
  const total = Math.max(1000, Number(totalDurationMs) || 60000);
  return total >= 5 * 60 * 1000 ? 60 * 1000 : Math.min(10 * 1000, Math.round(total * 0.2));
}

export function createHabit(template: HabitTemplate, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  const type = template.type || 'custom';

  if (type === 'water') {
    const intervalMs = Math.max(60 * 1000, durationToMs(template.durationHours, template.durationMinutes));
    return {
      id: template.id || 'water',
      type: 'water',
      name: template.name || 'الماء',
      subtitle: template.subtitle || 'كوب ماء كل ساعة بانتظام',
      icon: template.icon || 'water',
      isCore: Boolean(template.isCore),
      durationHours: Number(template.durationHours) || 0,
      durationMinutes: Number(template.durationMinutes) || 0,
      dailyGoal: Math.max(1, Number(template.dailyGoal) || 8),
      cupsToday: 0,
      lastCupAt: null,
      startedAt: now,
      targetTimestamp: now + intervalMs,
      totalDurationMs: intervalMs,
      status: 'active',
      warningNotified: false
    };
  }

  if (type === 'coffee') {
    const deadline = computeTargetFromTimeOfDay(template.targetTime || '18:00', now);
    return {
      id: template.id || 'coffee',
      type: 'coffee',
      name: template.name || 'القهوة',
      subtitle: template.subtitle || 'كوب واحد فقط يومياً',
      icon: template.icon || 'coffee',
      isCore: Boolean(template.isCore),
      targetTime: template.targetTime || '18:00',
      dailyLimit: 1,
      cupsToday: 0,
      startedAt: now,
      targetTimestamp: deadline.targetTimestamp,
      totalDurationMs: deadline.totalDurationMs,
      status: 'active',
      completedAt: null,
      warningNotified: false,
      punishmentTriggered: false
    };
  }

  if (type === 'study') {
    const totalMs = Math.max(60 * 1000, durationToMs(template.durationHours, template.durationMinutes));
    return {
      id: template.id || 'study',
      type: 'study',
      name: template.name || 'المذاكرة',
      subtitle: template.subtitle || 'جلسة تركيز محمية لمدة ساعة',
      icon: template.icon || 'study',
      isCore: Boolean(template.isCore),
      durationHours: Number(template.durationHours) || 0,
      durationMinutes: Number(template.durationMinutes) || 0,
      sessionsToday: 0,
      startedAt: null,
      targetTimestamp: null,
      totalDurationMs: totalMs,
      status: 'idle',
      completedAt: null,
      warningNotified: false,
      punishmentTriggered: false
    };
  }

  if (type === 'sleep') {
    const bedtime = computeTargetFromTimeOfDay(template.targetTime || '01:30', now);
    const minH = typeof template.minSleepHours === 'number' ? template.minSleepHours : 8;
    const minM = typeof template.minSleepMinutes === 'number' ? template.minSleepMinutes : 0;
    return {
      id: template.id || 'sleep',
      type: 'sleep',
      name: template.name || 'النوم',
      subtitle: template.subtitle || 'النوم قبل 1:30 ص لمدة 8 ساعات',
      icon: template.icon || 'sleep',
      isCore: Boolean(template.isCore),
      targetTime: template.targetTime || '01:30',
      minSleepHours: minH,
      minSleepMinutes: minM,
      stage: 'bedtime',
      startedAt: now,
      targetTimestamp: bedtime.targetTimestamp,
      totalDurationMs: bedtime.totalDurationMs,
      sleepStartedAt: null,
      sleepGoalTimestamp: null,
      sleepGoalMs: Math.max(60 * 1000, durationToMs(minH, minM)),
      status: 'active',
      completedAt: null,
      warningNotified: false,
      punishmentTriggered: false
    };
  }

  const mode = template.mode === 'targetTime' ? 'targetTime' : 'duration';
  const sched =
    mode === 'targetTime'
      ? computeTargetFromTimeOfDay(template.targetTime || '20:00', now)
      : (() => {
          const ms = Math.max(60 * 1000, durationToMs(template.durationHours, template.durationMinutes));
          return { targetTimestamp: now + ms, totalDurationMs: ms };
        })();

  return {
    id: template.id || 'custom_' + Math.random().toString(36).slice(2, 9),
    type: 'custom',
    name: template.name,
    subtitle: template.subtitle || 'عادة يومية مخصصة',
    icon: template.icon || 'sparkles',
    isCore: false,
    mode,
    durationHours: Number(template.durationHours) || 0,
    durationMinutes: Number(template.durationMinutes) || 0,
    targetTime: template.targetTime || '20:00',
    startedAt: now,
    targetTimestamp: sched.targetTimestamp,
    totalDurationMs: sched.totalDurationMs,
    status: 'active',
    completedAt: null,
    warningNotified: false,
    punishmentTriggered: false
  };
}

export function createInitialState(nowMs: number = Date.now()): ImtinanState {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  return {
    version: 2,
    lastActiveDate: getLocalDateKey(now),
    habits: CORE_HABIT_TEMPLATES.map((tpl) => createHabit(tpl, now)),
    punishments: DEFAULT_PUNISHMENTS.slice(),
    activePunishments: [],
    coffeeBanUntil: null,
    leaderNotes: [],
    points: 0,
    lastActivityText: 'بدء يوم جديد في امتنان ✨',
    lastActivityAt: now,
    settings: {
      soundEnabled: true
    }
  };
}

export function isCoffeeBanPunishment(text: string): boolean {
  return typeof text === 'string' && text.includes('القهوة');
}

export function isCoffeeBanned(
  state: Pick<ImtinanState, 'coffeeBanUntil'> | null | undefined,
  nowMs: number = Date.now()
): boolean {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  return Boolean(state && state.coffeeBanUntil && now < state.coffeeBanUntil);
}

export function evaluateHabit(
  habit: Habit,
  nowMs: number = Date.now(),
  state?: Pick<ImtinanState, 'coffeeBanUntil'> | null
): HabitEvaluation {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();

  if (habit.type === 'water') {
    const remainingMs = Math.max(0, (habit.targetTimestamp ?? now) - now);
    const total = Math.max(1000, habit.totalDurationMs);
    if (remainingMs === 0) {
      return {
        phase: 'expired',
        remainingMs: 0,
        progressRatio: 0,
        isWarning: false,
        isExpired: true
      };
    }
    const thresholdMs = getWarningThresholdMs(total, TEN_MINUTES_MS);
    const isWarning = remainingMs <= thresholdMs;
    return {
      phase: isWarning ? 'warning' : 'active',
      remainingMs,
      progressRatio: Math.max(0, Math.min(1, remainingMs / total)),
      isWarning,
      isExpired: false,
      thresholdMs
    };
  }

  if (habit.type === 'coffee') {
    if (isCoffeeBanned(state, now)) {
      const banRemainingMs = Math.max(0, (state?.coffeeBanUntil ?? now) - now);
      return {
        phase: 'banned',
        remainingMs: banRemainingMs,
        progressRatio: 0,
        isWarning: false,
        isExpired: false,
        isBanned: true
      };
    }
    if (habit.status === 'completed' || (habit.cupsToday ?? 0) >= 1) {
      return {
        phase: 'completed',
        remainingMs: 0,
        progressRatio: 1,
        isWarning: false,
        isExpired: false
      };
    }
    if (habit.status === 'expired') {
      return {
        phase: 'expired',
        remainingMs: 0,
        progressRatio: 0,
        isWarning: false,
        isExpired: true
      };
    }
    const remainingMs = Math.max(0, (habit.targetTimestamp ?? now) - now);
    if (remainingMs === 0) {
      return {
        phase: 'expired',
        remainingMs: 0,
        progressRatio: 0,
        isWarning: false,
        isExpired: true
      };
    }
    const total = Math.max(1000, habit.totalDurationMs);
    const thresholdMs = getWarningThresholdMs(total, TEN_MINUTES_MS);
    const isWarning = remainingMs <= thresholdMs;
    return {
      phase: isWarning ? 'warning' : 'active',
      remainingMs,
      progressRatio: Math.max(0, Math.min(1, remainingMs / total)),
      isWarning,
      isExpired: false,
      thresholdMs
    };
  }

  if (habit.type === 'study') {
    const total = Math.max(
      60 * 1000,
      habit.totalDurationMs || durationToMs(habit.durationHours, habit.durationMinutes)
    );
    if (habit.status === 'idle') {
      return {
        phase: 'idle',
        remainingMs: total,
        progressRatio: 1,
        isWarning: false,
        isExpired: false,
        canCompleteNow: false
      };
    }
    if (habit.status === 'completed') {
      return {
        phase: 'completed',
        remainingMs: 0,
        progressRatio: 1,
        isWarning: false,
        isExpired: false,
        canCompleteNow: false
      };
    }
    if (habit.status === 'expired') {
      return {
        phase: 'expired',
        remainingMs: 0,
        progressRatio: 0,
        isWarning: false,
        isExpired: true,
        canCompleteNow: false
      };
    }
    const remainingMs = Math.max(0, (habit.targetTimestamp ?? now) - now);
    const unlockWindow = getStudyUnlockWindowMs(total);
    const canCompleteNow = remainingMs <= unlockWindow;
    if (remainingMs === 0) {
      return {
        phase: 'auto_complete',
        remainingMs: 0,
        progressRatio: 0,
        isWarning: false,
        isExpired: false,
        canCompleteNow: true
      };
    }
    return {
      phase: 'active',
      remainingMs,
      progressRatio: Math.max(0, Math.min(1, remainingMs / total)),
      isWarning: false,
      isExpired: false,
      canCompleteNow,
      unlockWindow
    };
  }

  if (habit.type === 'sleep') {
    if (habit.stage === 'completed' || habit.status === 'completed') {
      return {
        phase: 'completed',
        stage: 'completed',
        remainingMs: 0,
        progressRatio: 1,
        isWarning: false,
        isExpired: false
      };
    }
    if (habit.stage === 'expired' || habit.status === 'expired') {
      return {
        phase: 'expired',
        stage: 'expired',
        remainingMs: 0,
        progressRatio: 0,
        isWarning: false,
        isExpired: true
      };
    }
    if (habit.stage === 'sleeping') {
      const goalMs = Math.max(
        60 * 1000,
        habit.sleepGoalMs || durationToMs(habit.minSleepHours ?? 8, habit.minSleepMinutes ?? 0)
      );
      const elapsedMs = Math.max(0, now - (habit.sleepStartedAt || now));
      const remainingMs = Math.max(0, (habit.sleepGoalTimestamp || now) - now);
      const goalReached = remainingMs === 0;
      const progressRatio = Math.max(0, Math.min(1, elapsedMs / goalMs));
      return {
        phase: 'sleeping',
        stage: 'sleeping',
        elapsedMs,
        remainingMs,
        goalReached,
        progressRatio,
        isWarning: false,
        isExpired: false
      };
    }

    const remainingMs = Math.max(0, (habit.targetTimestamp ?? now) - now);
    if (remainingMs === 0) {
      return {
        phase: 'expired',
        stage: 'bedtime',
        remainingMs: 0,
        progressRatio: 0,
        isWarning: false,
        isExpired: true
      };
    }
    const total = Math.max(1000, habit.totalDurationMs);
    const thresholdMs = getWarningThresholdMs(total, FIFTEEN_MINUTES_MS);
    const isWarning = remainingMs <= thresholdMs;
    return {
      phase: isWarning ? 'warning' : 'active',
      stage: 'bedtime',
      remainingMs,
      progressRatio: Math.max(0, Math.min(1, remainingMs / total)),
      isWarning,
      isExpired: false,
      thresholdMs
    };
  }

  // Custom habit
  if (habit.status === 'completed') {
    return { phase: 'completed', remainingMs: 0, progressRatio: 1, isWarning: false, isExpired: false };
  }
  if (habit.status === 'expired') {
    return { phase: 'expired', remainingMs: 0, progressRatio: 0, isWarning: false, isExpired: true };
  }
  const remainingMs = Math.max(0, (habit.targetTimestamp ?? now) - now);
  if (remainingMs === 0) {
    return { phase: 'expired', remainingMs: 0, progressRatio: 0, isWarning: false, isExpired: true };
  }
  const total = Math.max(1000, habit.totalDurationMs || 1000);
  const thresholdMs = getWarningThresholdMs(total, TEN_MINUTES_MS);
  const isWarning = remainingMs <= thresholdMs;
  return {
    phase: isWarning ? 'warning' : 'active',
    remainingMs,
    progressRatio: Math.max(0, Math.min(1, remainingMs / total)),
    isWarning,
    isExpired: false,
    thresholdMs
  };
}

export function completeWaterCup(habit: Habit, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  const intervalMs = Math.max(
    60 * 1000,
    habit.totalDurationMs || durationToMs(habit.durationHours, habit.durationMinutes)
  );
  return {
    ...habit,
    cupsToday: (habit.cupsToday || 0) + 1,
    lastCupAt: now,
    startedAt: now,
    targetTimestamp: now + intervalMs,
    totalDurationMs: intervalMs,
    status: 'active',
    warningNotified: false
  };
}

export function resetWaterCycle(habit: Habit, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  const intervalMs = Math.max(60 * 1000, durationToMs(habit.durationHours, habit.durationMinutes));
  return {
    ...habit,
    startedAt: now,
    targetTimestamp: now + intervalMs,
    totalDurationMs: intervalMs,
    status: 'active',
    warningNotified: false
  };
}

export function logDailyCoffee(
  state: Pick<ImtinanState, 'coffeeBanUntil'>,
  habit: Habit,
  nowMs: number = Date.now()
): { ok: true; habit: Habit } | { ok: false; reason: 'banned' | 'limit_reached'; habit: Habit } {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  if (isCoffeeBanned(state, now)) {
    return { ok: false, reason: 'banned', habit };
  }
  if ((habit.cupsToday || 0) >= 1 || habit.status === 'completed') {
    return { ok: false, reason: 'limit_reached', habit };
  }
  return {
    ok: true,
    habit: {
      ...habit,
      cupsToday: 1,
      status: 'completed',
      completedAt: now,
      warningNotified: false
    }
  };
}

export function startStudySession(habit: Habit, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  const totalMs = Math.max(60 * 1000, durationToMs(habit.durationHours, habit.durationMinutes));
  return {
    ...habit,
    startedAt: now,
    targetTimestamp: now + totalMs,
    totalDurationMs: totalMs,
    status: 'active',
    completedAt: null,
    warningNotified: false,
    punishmentTriggered: false
  };
}

export function completeStudySession(habit: Habit, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  return {
    ...habit,
    status: 'completed',
    completedAt: now,
    sessionsToday: (habit.sessionsToday || 0) + 1,
    warningNotified: false
  };
}

export function abortStudySession(habit: Habit): Habit {
  return {
    ...habit,
    status: 'expired',
    punishmentTriggered: true
  };
}

export function startSleepDuration(habit: Habit, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  const goalMs = Math.max(60 * 1000, durationToMs(habit.minSleepHours ?? 8, habit.minSleepMinutes ?? 0));
  return {
    ...habit,
    stage: 'sleeping',
    status: 'active',
    sleepStartedAt: now,
    sleepGoalMs: goalMs,
    sleepGoalTimestamp: now + goalMs,
    warningNotified: false,
    punishmentTriggered: false
  };
}

export function completeSleepGoal(habit: Habit, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  return {
    ...habit,
    stage: 'completed',
    status: 'completed',
    completedAt: now,
    warningNotified: false
  };
}

export function failSleepEarly(habit: Habit): Habit {
  return {
    ...habit,
    stage: 'expired',
    status: 'expired',
    punishmentTriggered: true
  };
}

export function markHabitDone(habit: Habit, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  return {
    ...habit,
    status: 'completed',
    completedAt: now,
    warningNotified: false
  };
}

export function resetHabitCycle(habit: Habit, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  if (habit.type === 'water') {
    return resetWaterCycle(habit, now);
  }
  if (habit.type === 'coffee') {
    const deadline = computeTargetFromTimeOfDay(habit.targetTime || '18:00', now);
    return {
      ...habit,
      startedAt: now,
      targetTimestamp: deadline.targetTimestamp,
      totalDurationMs: deadline.totalDurationMs,
      cupsToday: 0,
      status: 'active',
      completedAt: null,
      warningNotified: false,
      punishmentTriggered: false
    };
  }
  if (habit.type === 'study') {
    const totalMs = Math.max(60 * 1000, durationToMs(habit.durationHours, habit.durationMinutes));
    return {
      ...habit,
      startedAt: null,
      targetTimestamp: null,
      totalDurationMs: totalMs,
      status: 'idle',
      completedAt: null,
      warningNotified: false,
      punishmentTriggered: false
    };
  }
  if (habit.type === 'sleep') {
    const bedtime = computeTargetFromTimeOfDay(habit.targetTime || '01:30', now);
    const goalMs = Math.max(60 * 1000, durationToMs(habit.minSleepHours ?? 8, habit.minSleepMinutes ?? 0));
    return {
      ...habit,
      stage: 'bedtime',
      status: 'active',
      startedAt: now,
      targetTimestamp: bedtime.targetTimestamp,
      totalDurationMs: bedtime.totalDurationMs,
      sleepStartedAt: null,
      sleepGoalTimestamp: null,
      sleepGoalMs: goalMs,
      completedAt: null,
      warningNotified: false,
      punishmentTriggered: false
    };
  }

  const mode = habit.mode === 'targetTime' ? 'targetTime' : 'duration';
  const sched =
    mode === 'targetTime'
      ? computeTargetFromTimeOfDay(habit.targetTime || '20:00', now)
      : (() => {
          const ms = Math.max(60 * 1000, durationToMs(habit.durationHours, habit.durationMinutes));
          return { targetTimestamp: now + ms, totalDurationMs: ms };
        })();

  return {
    ...habit,
    startedAt: now,
    targetTimestamp: sched.targetTimestamp,
    totalDurationMs: sched.totalDurationMs,
    status: 'active',
    completedAt: null,
    warningNotified: false,
    punishmentTriggered: false
  };
}

export function updateHabitSchedule(habit: Habit, updates: Partial<Habit>, nowMs: number = Date.now()): Habit {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  return resetHabitCycle({ ...habit, ...updates }, now);
}

export function isHabitCompletedForDay(habit: Habit): boolean {
  if (habit.type === 'water') {
    return (habit.cupsToday || 0) >= (habit.dailyGoal || 8);
  }
  if (habit.type === 'study') {
    return habit.status === 'completed' || (habit.sessionsToday || 0) >= 1;
  }
  if (habit.type === 'sleep') {
    return habit.stage === 'completed' || habit.status === 'completed';
  }
  return habit.status === 'completed';
}

export function getDailyProgress(habits: Habit[] | null | undefined): DailyProgress {
  const total = Array.isArray(habits) ? habits.length : 0;
  const completed = Array.isArray(habits) ? habits.filter(isHabitCompletedForDay).length : 0;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { completed, total, percentage };
}

export function applyDailyRollover(state: ImtinanState, nowMs: number = Date.now()): ImtinanState {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  const today = getLocalDateKey(now);
  let nextCoffeeBanUntil = state.coffeeBanUntil || null;
  if (nextCoffeeBanUntil && now >= nextCoffeeBanUntil) {
    nextCoffeeBanUntil = null;
  }

  if (state.lastActiveDate === today && nextCoffeeBanUntil === (state.coffeeBanUntil || null)) {
    return state;
  }
  if (state.lastActiveDate === today) {
    return { ...state, coffeeBanUntil: nextCoffeeBanUntil };
  }

  const updatedHabits = state.habits.map((habit) => {
    if (habit.type === 'sleep' && habit.stage === 'sleeping') {
      return habit;
    }
    if (habit.type === 'water') {
      return { ...resetWaterCycle(habit, now), cupsToday: 0 };
    }
    if (habit.type === 'study') {
      if (habit.status === 'active' && (habit.targetTimestamp ?? 0) > now) {
        return { ...habit, sessionsToday: 0 };
      }
      return { ...resetHabitCycle(habit, now), sessionsToday: 0 };
    }
    return resetHabitCycle(habit, now);
  });

  return {
    ...state,
    lastActiveDate: today,
    coffeeBanUntil: nextCoffeeBanUntil,
    habits: updatedHabits
  };
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0')
  ].join(':');
}

export function formatDurationFromMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0')
  ].join(':');
}

export function formatClockTime(timestamp: number): string {
  const d = new Date(timestamp);
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

export function formatTimeString(timeStr: string): string {
  const parts = String(timeStr || '00:00').split(':');
  let hours = Math.max(0, Math.min(23, parseInt(parts[0], 10) || 0));
  const minutes = String(Math.max(0, Math.min(59, parseInt(parts[1], 10) || 0))).padStart(2, '0');
  const period = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

export function formatDurationLabel(hours?: number, minutes?: number): string {
  const h = Number(hours) || 0;
  const m = Number(minutes) || 0;
  const parts: string[] = [];
  if (h > 0) {
    parts.push(h === 1 ? 'ساعة' : h === 2 ? 'ساعتان' : `${h} ساعات`);
  }
  if (m > 0) {
    parts.push(m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتان' : `${m} دقيقة`);
  }
  return parts.length ? parts.join(' و ') : 'دقيقة واحدة';
}

export function formatBanRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const hms = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return days > 0 ? `${days} يوم • ${hms}` : hms;
}

export function formatRelativeTimeAr(timestampMs?: number | null, nowMs: number = Date.now()): string {
  if (!timestampMs) return 'لا يوجد نشاط بعد';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 45) return 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `منذ ${diffHr} ساعة`;
  return formatClockTime(timestampMs);
}

export function pickRandomPunishment(
  punishments: string[],
  randomFn: () => number = Math.random
): { index: number; text: string } {
  const pool = Array.isArray(punishments) && punishments.length > 0 ? punishments : DEFAULT_PUNISHMENTS;
  const index = Math.floor(randomFn() * pool.length) % pool.length;
  return { index, text: pool[index] };
}

export function applyPunishmentRecord(
  state: ImtinanState,
  habitName: string,
  habitId: string | null,
  punishmentText: string,
  nowMs: number = Date.now()
): ImtinanState {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  const entry: PunishmentRecord = {
    id: 'pun_' + now + '_' + Math.random().toString(36).slice(2, 6),
    habitId,
    habitName,
    text: punishmentText,
    createdAt: now
  };
  const banUntil = isCoffeeBanPunishment(punishmentText)
    ? Math.max(state.coffeeBanUntil || 0, now + THREE_DAYS_MS)
    : state.coffeeBanUntil || null;

  return {
    ...state,
    activePunishments: [entry, ...(state.activePunishments || [])],
    coffeeBanUntil: banUntil,
    lastActivityText: `تطبيق عقوبة (${habitName}): ${punishmentText}`,
    lastActivityAt: now
  };
}

export function clearActivePunishment(state: ImtinanState, punishmentId: string): ImtinanState {
  const remaining = (state.activePunishments || []).filter((p) => p.id !== punishmentId);
  const stillHasCoffeeBan = remaining.some((p) => isCoffeeBanPunishment(p.text));
  return {
    ...state,
    activePunishments: remaining,
    coffeeBanUntil: stillHasCoffeeBan ? state.coffeeBanUntil : null
  };
}

export function clearAllActivePunishments(state: ImtinanState): ImtinanState {
  return {
    ...state,
    activePunishments: [],
    coffeeBanUntil: null
  };
}

export function normalizeState(raw: Partial<ImtinanState> | null | undefined, nowMs: number = Date.now()): ImtinanState {
  const now = typeof nowMs === 'number' ? nowMs : Date.now();
  if (!raw || !Array.isArray(raw.habits) || raw.habits.length === 0) {
    return createInitialState(now);
  }
  const hydrated: ImtinanState = {
    version: 2,
    lastActiveDate: raw.lastActiveDate || getLocalDateKey(now),
    habits: raw.habits,
    punishments:
      Array.isArray(raw.punishments) && raw.punishments.length > 0
        ? raw.punishments
        : DEFAULT_PUNISHMENTS.slice(),
    activePunishments: Array.isArray(raw.activePunishments) ? raw.activePunishments : [],
    coffeeBanUntil: raw.coffeeBanUntil ?? null,
    leaderNotes: Array.isArray(raw.leaderNotes) ? raw.leaderNotes : [],
    points: typeof raw.points === 'number' && Number.isFinite(raw.points) ? Math.max(0, raw.points) : 0,
    lastActivityText: raw.lastActivityText || 'متصل في امتنان ✨',
    lastActivityAt: typeof raw.lastActivityAt === 'number' ? raw.lastActivityAt : now,
    settings: {
      soundEnabled: raw.settings?.soundEnabled ?? true
    }
  };
  return applyDailyRollover(hydrated, now);
}

export function getStorageKeyForUser(uid?: string | null): string {
  return uid ? `${STORAGE_KEY}_${uid}` : STORAGE_KEY;
}

export function loadLocalState(uid?: string | null, nowMs: number = Date.now()): ImtinanState {
  if (typeof window === 'undefined') {
    return createInitialState(nowMs);
  }
  try {
    const key = getStorageKeyForUser(uid);
    const raw = window.localStorage.getItem(key) || (!uid ? window.localStorage.getItem(STORAGE_KEY) : null);
    if (!raw) return createInitialState(nowMs);
    return normalizeState(JSON.parse(raw) as Partial<ImtinanState>, nowMs);
  } catch {
    return createInitialState(nowMs);
  }
}

export function saveLocalState(state: ImtinanState, uid?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKeyForUser(uid), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
