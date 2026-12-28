// Weekly consistency + "last workout" figures for Today. Computed from the
// log every time — nothing stored. A session counts once it has at least
// MIN_SETS logged sets (or all of them, if it planned fewer), so a stray tap or
// two doesn't count as a workout. Weeks run Monday → Sunday.
import { db } from './db.js';
import { MODES, todayString, parseDate, dateString } from './util.js';

const MIN_SETS = 3;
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

async function loggedSessions() {
  const doneSets = await db.sets.filter((s) => s.done).toArray();
  const setsBySession = {};
  for (const s of doneSets) (setsBySession[s.sessionId] ??= []).push(s);
  const sessions = (await db.sessions.bulkGet(Object.keys(setsBySession))).filter(Boolean);
  return sessions
    .filter((session) => countsAsWorkout(session, setsBySession[session.id].length))
    .map((session) => ({ session, sets: setsBySession[session.id] }));
}

export async function getWeekProgress(goal) {
  const logged = await loggedSessions();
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
export async function countTrainedDays(fromDate) {
  const today = todayString();
  const dates = new Set((await loggedSessions()).map((x) => x.session.date));
  return [...dates].filter((d) => d >= fromDate && d <= today).length;
}

export async function getLastWorkout() {
  const logged = await loggedSessions();
  if (logged.length === 0) return null;
  logged.sort((a, b) => (a.session.date !== b.session.date
    ? (a.session.date < b.session.date ? 1 : -1)
    : Math.max(...b.sets.map((s) => s.modifiedAt)) - Math.max(...a.sets.map((s) => s.modifiedAt))));
  const { session, sets } = logged[0];
  const workout = await db.workouts.get(session.workoutId);
  const exercises = (await db.exercises.bulkGet([...new Set(sets.map((s) => s.exerciseId))])).filter(Boolean);
  const byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const volume = sets.reduce((sum, s) => (byId[s.exerciseId]?.mode === MODES.WEIGHTED ? sum + (s.weight || 0) * (s.reps || 0) : sum), 0);
  return {
    name: workout?.name ?? 'Workout',
    date: session.date,
    setCount: sets.length,
    exerciseCount: exercises.length,
    volume: Math.round(volume)
  };
}
