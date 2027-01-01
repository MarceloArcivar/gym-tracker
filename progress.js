// Weekly consistency + "last workout" figures for Today. Computed from the
// log every time — nothing stored. A session counts once it has at least
// MIN_SETS logged sets (or all of them, if it planned fewer), so a stray tap or
// two doesn't count as a workout. Weeks run Monday → Sunday.
import { db, lastActivityAt } from './db.js';
import { todayString, parseDate, dateString, workoutTotals } from './util.js';

export const MIN_SETS = 3;
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function mondayOf(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function countsAsWorkout(session, doneCount) {
  const planned = (session.targetsSnapshot || []).reduce((n, it) => n + (it.sets || 0), 0);
  return doneCount >= Math.min(MIN_SETS, planned || MIN_SETS);
}

// The counting sessions with their logged sets, in the order each session's
// first logged set appears in `sets`. Sets of a missing session are ignored.
export function loggedSessionsFrom(sessions, sets) {
  const doneBySession = new Map();
  for (const s of sets) {
    if (!s.done) continue;
    if (!doneBySession.has(s.sessionId)) doneBySession.set(s.sessionId, []);
    doneBySession.get(s.sessionId).push(s);
  }
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const logged = [];
  for (const [id, done] of doneBySession) {
    const session = sessionById.get(id);
    if (session && countsAsWorkout(session, done.length)) logged.push({ session, sets: done });
  }
  return logged;
}

export function getWeekProgress(logged, goal) {
  const trainedDates = new Set(logged.map((x) => x.session.date));
  const today = todayString();
  const monday = mondayOf(parseDate(today));

  const days = DAY_LETTERS.map((letter, i) => {
    const date = dateString(addDays(monday, i));
    return { letter, date, done: trainedDates.has(date), isToday: date === today, future: date > today };
  });
  const thisWeek = days.filter((d) => d.done).length;

  const countInWeek = (start) => {
    let n = 0;
    for (let i = 0; i < 7; i++) if (trainedDates.has(dateString(addDays(start, i)))) n++;
    return n;
  };
  let weeksInRow = 0;
  for (let k = 1; k < 520; k++) {
    if (countInWeek(addDays(monday, -7 * k)) >= goal) weeksInRow++;
    else break;
  }
  if (thisWeek >= goal) weeksInRow++;

  return { days, thisWeek, goal, weeksInRow };
}

export function periodStart(weeks) {
  return dateString(addDays(mondayOf(parseDate(todayString())), -7 * (weeks - 1)));
}

// Same rule as the week strip (getWeekProgress), so Today and Progress never disagree.
export function countTrainedDays(logged, fromDate) {
  const today = todayString();
  const dates = new Set(logged.map((x) => x.session.date));
  return [...dates].filter((d) => d >= fromDate && d <= today).length;
}

// Newest first: date, then last activity of the whole workout (lastActivityAt
// over all its sets, the 12 h rule's measure). Items carry { session, lastActivity }.
export function compareNewestFirst(a, b) {
  if (a.session.date !== b.session.date) return a.session.date < b.session.date ? 1 : -1;
  return b.lastActivity - a.lastActivity;
}

export async function getLastWorkout(logged, setsBySession) {
  if (logged.length === 0) return null;
  const ordered = logged
    .map((x) => ({ ...x, lastActivity: lastActivityAt(x.session, setsBySession[x.session.id] ?? []) }))
    .sort(compareNewestFirst);
  const { session, sets } = ordered[0];
  const workout = await db.workouts.get(session.workoutId);
  const exercises = (await db.exercises.bulkGet([...new Set(sets.map((s) => s.exerciseId))])).filter(Boolean);
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const volume = workoutTotals(sets, byId).kg;
  return {
    name: workout?.name ?? 'Workout',
    date: session.date,
    setCount: sets.length,
    exerciseCount: exercises.length,
    volume: Math.round(volume)
  };
}
