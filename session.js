/* One tab, one training week. Store the set counts and selected recovery options.
   A running rest uses a timestamp so background timer throttling can't extend it. */
(function () {
  "use strict";

  const formatter = timeZone => new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  });
  let calendar;
  try { calendar = formatter("Europe/Kyiv"); }
  catch { calendar = formatter("Europe/Kiev"); } // Browsers with an older time zone database.
  function scheduleAt(now) {
    const parts = Object.fromEntries(calendar.formatToParts(now).map(p => [p.type, p.value]));
    const day = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day));
    const sunday = day.getUTCDay() === 0;
    const index = Math.max(0, day.getUTCDay() - 1);
    day.setUTCDate(day.getUTCDate() + (sunday ? 1 : -index));
    return { index, sunday, week: day.toISOString().slice(0, 10) };
  }

  const restSeconds = { "45–60 с": 45, "1–2 мин": 90, "2–3 мин": 120 };
  const formatTime = seconds => Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  const key = "tempo.training.v1";

  function create(workouts, date = new Date()) {
    const calendarDay = scheduleAt(date);
    const state = { week: calendarDay.week, sets: {}, rest: null, short: [] };
    const lighter = new Map();
    for (const day of workouts) {
      if (!day.recovery) continue;
      const exercises = day.exercises.map((item, i) => ({ ...item, sets: day.recovery.sets[i] }))
        .filter(item => item.sets > 0);
      lighter.set(day.id, { ...day, exercises, short: true });
    }
    const planFor = day => state.short.includes(day.id) ? lighter.get(day.id) : day;
    let storage;
    try {
      storage = window.sessionStorage;
      const stored = JSON.parse(storage.getItem(key));
      if (stored?.week === state.week) {
        if (Array.isArray(stored.short)) {
          state.short = [...lighter.keys()].filter(id => stored.short.includes(id));
        }
        for (const {id, sets} of workouts.flatMap(day => planFor(day).exercises)) {
          const n = stored.sets?.[id];
          if (Number.isInteger(n) && n > 0 && n <= sets) state.sets[id] = n;
        }
        const r = stored.rest;
        if (r && state.sets[r.id] && Number.isFinite(r.end) && r.end > Date.now() && r.end <= Date.now() + 3600000) {
          state.rest = { id: r.id, end: r.end };
        }
      }
    } catch { /* Storage can be disabled. The page still works in memory. */ }
    function save() {
      try { storage?.setItem(key, JSON.stringify(state)); } catch { /* In-memory progress is sufficient. */ }
    }
    const done = item => state.sets[item.id] || 0;
    const total = day => day.exercises.reduce((n, item) => n + item.sets, 0);
    const completed = day => day.exercises.reduce((n, item) => n + done(item), 0);
    // Keep a session's prescribed sets fixed once the first set has been logged.
    function switchLength(day) {
      if (!lighter.has(day.id) || completed(day)) return;
      state.short = state.short.includes(day.id)
        ? state.short.filter(id => id !== day.id) : [...state.short, day.id];
      save();
    }
    function next(day, from = 0) {
      const {exercises} = day;
      for (let offset = 0; offset < exercises.length; offset++) {
        const i = (from + offset) % exercises.length;
        if (done(exercises[i]) < exercises[i].sets) return i;
      }
      return -1;
    }
    function mark(day, item) {
      if (done(item) >= item.sets || !day.exercises.includes(item)) return;
      state.sets[item.id] = done(item) + 1;
      state.rest = next(day) === -1 ? null : { id: item.id, end: Date.now() + restSeconds[item.rest] * 1000 };
      save();
    }
    function undo(item) {
      if (!done(item)) return;
      if (--state.sets[item.id] === 0) delete state.sets[item.id];
      if (state.rest?.id === item.id) state.rest = null;
      save();
    }
    function reset(day) {
      for (const item of day.exercises) {
        delete state.sets[item.id];
        if (item.id === state.rest?.id) state.rest = null;
      }
      save();
    }
    function remaining(item) {
      if (state.rest?.id !== item.id) return 0;
      return Math.max(0, Math.ceil((state.rest.end - Date.now()) / 1000));
    }
    function changeRest(item, extraSeconds = 0) {
      if (state.rest?.id !== item.id) return;
      if (!extraSeconds) state.rest = null;
      else state.rest.end += extraSeconds * 1000;
      save();
    }
    function resume(day) {
      const resting = day.exercises.findIndex(item => remaining(item) > 0);
      return resting < 0 ? next(day) : resting;
    }
    return { calendarDay, planFor, switchLength, done, mark, undo, reset, completed, total, remaining, changeRest, resume, next };
  }
  window.WorkoutSession = Object.freeze({ create, scheduleAt, restSeconds, formatTime });
})();
