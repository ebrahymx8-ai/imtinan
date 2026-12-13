/**
 * Imtinan (امتنان) Core Logic v2
 * Specialized rules for Water (hourly), Coffee (1/day + 3-day ban),
 * Study (user-triggered strict lock), Sleep (2-stage 1:30 AM + 8h tracker),
 * and Custom sections.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ImtinanLogic = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'imtinan_app_state_v2';
  const TEN_MINUTES_MS = 10 * 60 * 1000;
  const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
  const WARNING_RATIO = 0.15;
  const MIN_WARNING_MS = 5 * 1000;
  const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

  const DEFAULT_PUNISHMENTS = [
    'عدم شرب القهوة لمدة 3 أيام ☕🚫',
    'الشخص المفضل يختار لكِ تسريحة شعر للجامعة 💇‍♀️✨',
    'الشخص المفضل يختار لكِ لبس تلبسينه للجامعة 👗👜'
  ];

  const CORE_HABIT_TEMPLATES = [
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

  function getLocalDateKey(nowMs) {
    const d = new Date(nowMs);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function durationToMs(hours, minutes) {
    const safeHours = Math.max(0, Math.min(99, Number(hours) || 0));
    const safeMinutes = Math.max(0, Math.min(59, Number(minutes) || 0));
    return (safeHours * 60 + safeMinutes) * 60 * 1000;
  }

  function computeTargetFromTimeOfDay(timeStr, nowMs) {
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

  function getWarningThresholdMs(totalDurationMs, preferredMs) {
    const total = Math.max(1000, Number(totalDurationMs) || 60000);
    const cap = typeof preferredMs === 'number' ? preferredMs : TEN_MINUTES_MS;
    // If total duration is comfortably larger than cap * 1.5, use the exact cap (e.g. 10m for 60m water, 15m for bedtime).
    if (total >= cap * 1.5) {
      return cap;
    }
    return Math.max(MIN_WARNING_MS, Math.min(cap, Math.round(total * WARNING_RATIO)));
  }

  function getStudyUnlockWindowMs(totalDurationMs) {
    const total = Math.max(1000, Number(totalDurationMs) || 60000);
    // Unlocks in the final 1 minute for normal sessions; final 10s for 1-minute test sessions.
    return total >= 5 * 60 * 1000 ? 60 * 1000 : Math.min(10 * 1000, Math.round(total * 0.2));
  }

  function createHabit(template, nowMs) {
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
        status: 'active', // 'active' | 'completed' | 'expired'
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
        status: 'idle', // 'idle' | 'active' | 'completed' | 'expired'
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
        stage: 'bedtime', // 'bedtime' | 'sleeping' | 'completed' | 'expired'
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

    // Custom section
    const mode = template.mode === 'targetTime' ? 'targetTime' : 'duration';
    let sched;
    if (mode === 'targetTime') {
      sched = computeTargetFromTimeOfDay(template.targetTime || '20:00', now);
    } else {
      const ms = Math.max(60 * 1000, durationToMs(template.durationHours, template.durationMinutes));
      sched = { targetTimestamp: now + ms, totalDurationMs: ms };
    }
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

  function createInitialState(nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    return {
      version: 2,
      lastActiveDate: getLocalDateKey(now),
      habits: CORE_HABIT_TEMPLATES.map(function (tpl) {
        return createHabit(tpl, now);
      }),
      punishments: DEFAULT_PUNISHMENTS.slice(),
      activePunishments: [],
      coffeeBanUntil: null,
      settings: {
        soundEnabled: true
      }
    };
  }

  function isCoffeeBanPunishment(text) {
    return typeof text === 'string' && text.includes('القهوة');
  }

  function isCoffeeBanned(state, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    return Boolean(state && state.coffeeBanUntil && now < state.coffeeBanUntil);
  }

  function evaluateHabit(habit, nowMs, state) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();

    // Water: hourly recurring
    if (habit.type === 'water') {
      const remainingMs = Math.max(0, habit.targetTimestamp - now);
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

    // Coffee: 1/day limit + possible 3-day ban
    if (habit.type === 'coffee') {
      if (isCoffeeBanned(state, now)) {
        const banRemainingMs = Math.max(0, state.coffeeBanUntil - now);
        return {
          phase: 'banned',
          remainingMs: banRemainingMs,
          progressRatio: 0,
          isWarning: false,
          isExpired: false,
          isBanned: true
        };
      }
      if (habit.status === 'completed' || habit.cupsToday >= 1) {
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
      const remainingMs = Math.max(0, habit.targetTimestamp - now);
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

    // Study: idle -> active (strict lock) -> completed / expired
    if (habit.type === 'study') {
      const total = Math.max(60 * 1000, habit.totalDurationMs || durationToMs(habit.durationHours, habit.durationMinutes));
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
      const remainingMs = Math.max(0, habit.targetTimestamp - now);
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

    // Sleep: Stage A (bedtime) -> Stage B (sleeping 8h) -> completed / expired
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
        const goalMs = Math.max(60 * 1000, habit.sleepGoalMs || durationToMs(habit.minSleepHours || 8, habit.minSleepMinutes || 0));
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

      // Stage A: Bedtime countdown to 01:30
      const remainingMs = Math.max(0, habit.targetTimestamp - now);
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
    const remainingMs = Math.max(0, habit.targetTimestamp - now);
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

  /* ---------------------------------------------------------
   * Specialized Mutations
   * --------------------------------------------------------- */
  function completeWaterCup(habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const intervalMs = Math.max(60 * 1000, habit.totalDurationMs || durationToMs(habit.durationHours, habit.durationMinutes));
    return Object.assign({}, habit, {
      cupsToday: (habit.cupsToday || 0) + 1,
      lastCupAt: now,
      startedAt: now,
      targetTimestamp: now + intervalMs,
      totalDurationMs: intervalMs,
      status: 'active',
      warningNotified: false
    });
  }

  function resetWaterCycle(habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const intervalMs = Math.max(60 * 1000, durationToMs(habit.durationHours, habit.durationMinutes));
    return Object.assign({}, habit, {
      startedAt: now,
      targetTimestamp: now + intervalMs,
      totalDurationMs: intervalMs,
      status: 'active',
      warningNotified: false
    });
  }

  function logDailyCoffee(state, habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (isCoffeeBanned(state, now)) {
      return { ok: false, reason: 'banned', habit };
    }
    if (habit.cupsToday >= 1 || habit.status === 'completed') {
      return { ok: false, reason: 'limit_reached', habit };
    }
    return {
      ok: true,
      habit: Object.assign({}, habit, {
        cupsToday: 1,
        status: 'completed',
        completedAt: now,
        warningNotified: false
      })
    };
  }

  function startStudySession(habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const totalMs = Math.max(60 * 1000, durationToMs(habit.durationHours, habit.durationMinutes));
    return Object.assign({}, habit, {
      startedAt: now,
      targetTimestamp: now + totalMs,
      totalDurationMs: totalMs,
      status: 'active',
      completedAt: null,
      warningNotified: false,
      punishmentTriggered: false
    });
  }

  function completeStudySession(habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    return Object.assign({}, habit, {
      status: 'completed',
      completedAt: now,
      sessionsToday: (habit.sessionsToday || 0) + 1,
      warningNotified: false
    });
  }

  function abortStudySession(habit) {
    return Object.assign({}, habit, {
      status: 'expired',
      punishmentTriggered: true
    });
  }

  function startSleepDuration(habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const goalMs = Math.max(60 * 1000, durationToMs(habit.minSleepHours || 8, habit.minSleepMinutes || 0));
    return Object.assign({}, habit, {
      stage: 'sleeping',
      status: 'active',
      sleepStartedAt: now,
      sleepGoalMs: goalMs,
      sleepGoalTimestamp: now + goalMs,
      warningNotified: false,
      punishmentTriggered: false
    });
  }

  function completeSleepGoal(habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    return Object.assign({}, habit, {
      stage: 'completed',
      status: 'completed',
      completedAt: now,
      warningNotified: false
    });
  }

  function failSleepEarly(habit) {
    return Object.assign({}, habit, {
      stage: 'expired',
      status: 'expired',
      punishmentTriggered: true
    });
  }

  function markHabitDone(habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    return Object.assign({}, habit, {
      status: 'completed',
      completedAt: now,
      warningNotified: false
    });
  }

  function resetHabitCycle(habit, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (habit.type === 'water') {
      return resetWaterCycle(habit, now);
    }
    if (habit.type === 'coffee') {
      const deadline = computeTargetFromTimeOfDay(habit.targetTime || '18:00', now);
      return Object.assign({}, habit, {
        startedAt: now,
        targetTimestamp: deadline.targetTimestamp,
        totalDurationMs: deadline.totalDurationMs,
        cupsToday: 0,
        status: 'active',
        completedAt: null,
        warningNotified: false,
        punishmentTriggered: false
      });
    }
    if (habit.type === 'study') {
      const totalMs = Math.max(60 * 1000, durationToMs(habit.durationHours, habit.durationMinutes));
      return Object.assign({}, habit, {
        startedAt: null,
        targetTimestamp: null,
        totalDurationMs: totalMs,
        status: 'idle',
        completedAt: null,
        warningNotified: false,
        punishmentTriggered: false
      });
    }
    if (habit.type === 'sleep') {
      const bedtime = computeTargetFromTimeOfDay(habit.targetTime || '01:30', now);
      const goalMs = Math.max(60 * 1000, durationToMs(habit.minSleepHours || 8, habit.minSleepMinutes || 0));
      return Object.assign({}, habit, {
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
      });
    }

    // Custom habit
    const mode = habit.mode === 'targetTime' ? 'targetTime' : 'duration';
    const sched =
      mode === 'targetTime'
        ? computeTargetFromTimeOfDay(habit.targetTime || '20:00', now)
        : (function () {
            const ms = Math.max(60 * 1000, durationToMs(habit.durationHours, habit.durationMinutes));
            return { targetTimestamp: now + ms, totalDurationMs: ms };
          })();

    return Object.assign({}, habit, {
      startedAt: now,
      targetTimestamp: sched.targetTimestamp,
      totalDurationMs: sched.totalDurationMs,
      status: 'active',
      completedAt: null,
      warningNotified: false,
      punishmentTriggered: false
    });
  }

  function updateHabitSchedule(habit, updates, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const merged = Object.assign({}, habit, updates);
    return resetHabitCycle(merged, now);
  }

  function isHabitCompletedForDay(habit) {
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

  function getDailyProgress(habits) {
    const total = Array.isArray(habits) ? habits.length : 0;
    const completed = Array.isArray(habits)
      ? habits.filter(isHabitCompletedForDay).length
      : 0;
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { completed, total, percentage };
  }

  function applyDailyRollover(state, nowMs) {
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
      return Object.assign({}, state, { coffeeBanUntil: nextCoffeeBanUntil });
    }

    const updatedHabits = state.habits.map(function (habit) {
      // If she is currently sleeping overnight across midnight, preserve her sleeping stage!
      if (habit.type === 'sleep' && habit.stage === 'sleeping') {
        return habit;
      }
      if (habit.type === 'water') {
        const fresh = resetWaterCycle(habit, now);
        fresh.cupsToday = 0;
        return fresh;
      }
      if (habit.type === 'study') {
        if (habit.status === 'active' && habit.targetTimestamp > now) {
          return Object.assign({}, habit, { sessionsToday: 0 });
        }
        const freshStudy = resetHabitCycle(habit, now);
        freshStudy.sessionsToday = 0;
        return freshStudy;
      }
      return resetHabitCycle(habit, now);
    });

    return Object.assign({}, state, {
      lastActiveDate: today,
      coffeeBanUntil: nextCoffeeBanUntil,
      habits: updatedHabits
    });
  }

  /* ---------------------------------------------------------
   * Formatting & Punishments
   * --------------------------------------------------------- */
  function formatCountdown(ms) {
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

  function formatDurationFromMs(ms) {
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

  function formatClockTime(timestamp) {
    const d = new Date(timestamp);
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const period = hours >= 12 ? 'م' : 'ص';
    hours = hours % 12 || 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
  }

  function formatTimeString(timeStr) {
    const parts = String(timeStr || '00:00').split(':');
    let hours = Math.max(0, Math.min(23, parseInt(parts[0], 10) || 0));
    const minutes = String(Math.max(0, Math.min(59, parseInt(parts[1], 10) || 0))).padStart(2, '0');
    const period = hours >= 12 ? 'م' : 'ص';
    hours = hours % 12 || 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
  }

  function formatDurationLabel(hours, minutes) {
    const h = Number(hours) || 0;
    const m = Number(minutes) || 0;
    const parts = [];
    if (h > 0) {
      parts.push(h === 1 ? 'ساعة' : h === 2 ? 'ساعتان' : `${h} ساعات`);
    }
    if (m > 0) {
      parts.push(m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتان' : `${m} دقيقة`);
    }
    return parts.length ? parts.join(' و ') : 'دقيقة واحدة';
  }

  function pickRandomPunishment(punishments, randomFn) {
    const pool = Array.isArray(punishments) && punishments.length > 0 ? punishments : DEFAULT_PUNISHMENTS;
    const rng = typeof randomFn === 'function' ? randomFn : Math.random;
    const index = Math.floor(rng() * pool.length) % pool.length;
    return { index, text: pool[index] };
  }

  function applyPunishmentRecord(state, habitName, habitId, punishmentText, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const entry = {
      id: 'pun_' + now + '_' + Math.random().toString(36).slice(2, 6),
      habitId,
      habitName,
      text: punishmentText,
      createdAt: now
    };
    const banUntil = isCoffeeBanPunishment(punishmentText)
      ? Math.max(state.coffeeBanUntil || 0, now + THREE_DAYS_MS)
      : state.coffeeBanUntil || null;

    return Object.assign({}, state, {
      activePunishments: [entry].concat(state.activePunishments || []),
      coffeeBanUntil: banUntil
    });
  }

  function clearActivePunishment(state, punishmentId) {
    const remaining = (state.activePunishments || []).filter(function (p) {
      return p.id !== punishmentId;
    });
    const stillHasCoffeeBan = remaining.some(function (p) {
      return isCoffeeBanPunishment(p.text);
    });
    return Object.assign({}, state, {
      activePunishments: remaining,
      coffeeBanUntil: stillHasCoffeeBan ? state.coffeeBanUntil : null
    });
  }

  function loadState(storage, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (!storage || typeof storage.getItem !== 'function') {
      return createInitialState(now);
    }
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState(now);
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.habits) || parsed.habits.length === 0) {
        return createInitialState(now);
      }
      const hydrated = {
        version: 2,
        lastActiveDate: parsed.lastActiveDate || getLocalDateKey(now),
        habits: parsed.habits,
        punishments:
          Array.isArray(parsed.punishments) && parsed.punishments.length > 0
            ? parsed.punishments
            : DEFAULT_PUNISHMENTS.slice(),
        activePunishments: Array.isArray(parsed.activePunishments) ? parsed.activePunishments : [],
        coffeeBanUntil: parsed.coffeeBanUntil || null,
        settings: Object.assign({ soundEnabled: true }, parsed.settings || {})
      };
      return applyDailyRollover(hydrated, now);
    } catch (_err) {
      return createInitialState(now);
    }
  }

  function saveState(storage, state) {
    if (!storage || typeof storage.setItem !== 'function') return false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_err) {
      return false;
    }
  }

  return {
    STORAGE_KEY,
    THREE_DAYS_MS,
    DEFAULT_PUNISHMENTS,
    CORE_HABIT_TEMPLATES,
    getLocalDateKey,
    durationToMs,
    computeTargetFromTimeOfDay,
    getWarningThresholdMs,
    getStudyUnlockWindowMs,
    createHabit,
    createInitialState,
    isCoffeeBanPunishment,
    isCoffeeBanned,
    evaluateHabit,
    completeWaterCup,
    resetWaterCycle,
    logDailyCoffee,
    startStudySession,
    completeStudySession,
    abortStudySession,
    startSleepDuration,
    completeSleepGoal,
    failSleepEarly,
    markHabitDone,
    resetHabitCycle,
    updateHabitSchedule,
    isHabitCompletedForDay,
    getDailyProgress,
    applyDailyRollover,
    formatCountdown,
    formatDurationFromMs,
    formatClockTime,
    formatTimeString,
    formatDurationLabel,
    pickRandomPunishment,
    applyPunishmentRecord,
    clearActivePunishment,
    loadState,
    saveState
  };
});
