const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./logic.js');

test('createInitialState creates 4 specialized core habits and 3 default punishments', () => {
  const now = new Date(2026, 11, 13, 14, 0, 0).getTime();
  const state = L.createInitialState(now);

  assert.equal(state.habits.length, 4);
  assert.deepEqual(
    state.habits.map((h) => h.type),
    ['study', 'coffee', 'water', 'sleep']
  );
  assert.equal(state.habits.find((h) => h.type === 'study').status, 'idle');
  assert.equal(state.habits.find((h) => h.type === 'sleep').targetTime, '01:30');
  assert.equal(state.habits.find((h) => h.type === 'sleep').minSleepHours, 8);
  assert.equal(state.punishments.length, 3);
});

test('Water: hourly cycle increments cupsToday, warns in last 10m, and restarts on expiry', () => {
  const now = 1_700_000_000_000;
  let water = L.createHabit(L.CORE_HABIT_TEMPLATES.find((t) => t.id === 'water'), now);

  // Active at start
  let ev = L.evaluateHabit(water, now + 1000);
  assert.equal(ev.phase, 'active');

  // Warning in last 10 minutes of 1-hour cycle
  ev = L.evaluateHabit(water, water.targetTimestamp - 9 * 60 * 1000);
  assert.equal(ev.phase, 'warning');
  assert.equal(ev.isWarning, true);

  // Clicking Done increments cupsToday and restarts 1-hour timer
  const clickAt = now + 20 * 60 * 1000;
  water = L.completeWaterCup(water, clickAt);
  assert.equal(water.cupsToday, 1);
  assert.equal(water.targetTimestamp, clickAt + 60 * 60 * 1000);

  // Expiry resets cycle
  const expiredAt = water.targetTimestamp + 500;
  assert.equal(L.evaluateHabit(water, expiredAt).phase, 'expired');
  water = L.resetWaterCycle(water, expiredAt);
  assert.equal(water.targetTimestamp, expiredAt + 60 * 60 * 1000);
});

test('Coffee: 1 cup/day limit and 3-day coffee ban punishment', () => {
  const now = new Date(2026, 11, 13, 14, 0, 0).getTime();
  let state = L.createInitialState(now);
  const coffee = state.habits.find((h) => h.type === 'coffee');

  // First cup succeeds
  const first = L.logDailyCoffee(state, coffee, now + 1000);
  assert.equal(first.ok, true);
  assert.equal(first.habit.cupsToday, 1);
  assert.equal(first.habit.status, 'completed');

  // Second cup blocked
  const second = L.logDailyCoffee(state, first.habit, now + 5000);
  assert.equal(second.ok, false);
  assert.equal(second.reason, 'limit_reached');

  // 3-day coffee ban punishment locks coffee
  const freshCoffee = L.createHabit(L.CORE_HABIT_TEMPLATES.find((t) => t.id === 'coffee'), now);
  state = L.applyPunishmentRecord(state, 'الماء', 'water', 'عدم شرب القهوة لمدة 3 أيام ☕🚫', now);
  assert.equal(L.isCoffeeBanned(state, now + 1000), true);
  assert.equal(L.evaluateHabit(freshCoffee, now + 1000, state).phase, 'banned');
  assert.equal(L.logDailyCoffee(state, freshCoffee, now + 1000).reason, 'banned');

  // Clearing punishment lifts ban
  state = L.clearActivePunishment(state, state.activePunishments[0].id);
  assert.equal(L.isCoffeeBanned(state, now + 1000), false);
});

test('Study: starts idle, strictly locks Done until final minute, supports completion', () => {
  const now = 1_700_000_000_000;
  let study = L.createHabit(L.CORE_HABIT_TEMPLATES.find((t) => t.id === 'study'), now);

  assert.equal(L.evaluateHabit(study, now).phase, 'idle');

  study = L.startStudySession(study, now);
  // 30 min remaining -> locked
  let ev = L.evaluateHabit(study, now + 30 * 60 * 1000);
  assert.equal(ev.phase, 'active');
  assert.equal(ev.canCompleteNow, false);

  // 45 sec remaining -> unlocked in final minute
  ev = L.evaluateHabit(study, study.targetTimestamp - 45 * 1000);
  assert.equal(ev.canCompleteNow, true);

  // At 00:00:00 -> auto_complete
  ev = L.evaluateHabit(study, study.targetTimestamp);
  assert.equal(ev.phase, 'auto_complete');

  study = L.completeStudySession(study, study.targetTimestamp);
  assert.equal(study.status, 'completed');
  assert.equal(study.sessionsToday, 1);
});

test('Sleep: Stage A warns 15m before 1:30 AM, Stage B tracks 8-hour minimum sleep', () => {
  // 2026-12-13 23:00 -> bedtime is 2026-12-14 01:30
  const now = new Date(2026, 11, 13, 23, 0, 0).getTime();
  let sleep = L.createHabit(L.CORE_HABIT_TEMPLATES.find((t) => t.id === 'sleep'), now);

  // At 01:10 AM (20m left): still active
  const at0110 = new Date(2026, 11, 14, 1, 10, 0).getTime();
  assert.equal(L.evaluateHabit(sleep, at0110).phase, 'active');

  // At 01:15 AM (15m left): warning!
  const at0115 = new Date(2026, 11, 14, 1, 15, 0).getTime();
  assert.equal(L.evaluateHabit(sleep, at0115).phase, 'warning');

  // User clicks "بدأت النوم" at 01:20 AM
  const at0120 = new Date(2026, 11, 14, 1, 20, 0).getTime();
  sleep = L.startSleepDuration(sleep, at0120);
  assert.equal(sleep.stage, 'sleeping');

  // At 6 hours later (07:20 AM): goalReached is false
  const at0720 = at0120 + 6 * 3600 * 1000;
  let ev = L.evaluateHabit(sleep, at0720);
  assert.equal(ev.phase, 'sleeping');
  assert.equal(ev.goalReached, false);

  // At 8 hours later (09:20 AM): goalReached is true
  const at0920 = at0120 + 8 * 3600 * 1000;
  ev = L.evaluateHabit(sleep, at0920);
  assert.equal(ev.goalReached, true);

  sleep = L.completeSleepGoal(sleep, at0920);
  assert.equal(sleep.stage, 'completed');
  assert.equal(sleep.status, 'completed');
});

test('Daily rollover preserves overnight sleeping stage while resetting daily counters', () => {
  const evening = new Date(2026, 11, 13, 23, 30, 0).getTime();
  let state = L.createInitialState(evening);
  state.habits = state.habits.map((h) => {
    if (h.type === 'water') return Object.assign({}, h, { cupsToday: 5 });
    if (h.type === 'sleep') return L.startSleepDuration(h, evening);
    return h;
  });

  const nextMorning = new Date(2026, 11, 14, 7, 0, 0).getTime();
  const rolled = L.applyDailyRollover(state, nextMorning);
  assert.equal(rolled.habits.find((h) => h.type === 'water').cupsToday, 0);
  assert.equal(rolled.habits.find((h) => h.type === 'sleep').stage, 'sleeping');
});
