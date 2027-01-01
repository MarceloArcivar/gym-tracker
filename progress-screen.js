// Progress tab: reads only, writes nothing. The data is read once per opening
// and kept while switching periods. Engine states come from judgeProgression,
// fed from that data, and are never stored.
import { db, getActiveProgram, getWorkoutsForProgram } from './db.js';
import { periodStart, countTrainedDays, loggedSessionsFrom, MIN_SETS } from './progress.js';
import { judgeProgression } from './progression-rules.js';
import { escapeHtml, humanDate, todayString, findPrs, MUSCLES, isUntagged, plural } from './util.js';
import { noticeSheet, icon, modeIconHtml, pastWorkoutsCardHtml } from './ui.js';

const section = () => document.getElementById('screen-progress');

const PERIODS = { week: 'This week', '4weeks': 'Last 4 weeks' };

let period = 'week'; // 'week' | '4weeks'
let lastArgs = {};
let cachedData = null;
let cachedStates = null; // { [exerciseId]: [{ workoutId, dayName, state }] }, in day order
let notStartedOpen = false;

export async function renderProgressScreen(args = {}) {
  lastArgs = args;
  if (!args.keepPeriod) { period = 'week'; notStartedOpen = false; }
  cachedData = null;
  cachedStates = null;
  await render();
}

// setsByExercise and setsBySession keep db.sets.toArray()'s primary-key order,
// the order getProgressionState's own index reads return.
async function loadData() {
  const [sessions, sets, exercises, workouts, program] = await Promise.all([
    db.sessions.toArray(),
    db.sets.toArray(),
    db.exercises.toArray(),
    db.workouts.toArray(),
    getActiveProgram()
  ]);
  const programDays = program ? await getWorkoutsForProgram(program.id) : [];
  const setsByExercise = new Map();
  const setsBySession = new Map();
  for (const s of sets) {
    if (!setsByExercise.has(s.exerciseId)) setsByExercise.set(s.exerciseId, []);
    setsByExercise.get(s.exerciseId).push(s);
    if (!setsBySession.has(s.sessionId)) setsBySession.set(s.sessionId, []);
    setsBySession.get(s.sessionId).push(s);
  }
  return {
    sessions,
    exerciseById: Object.fromEntries(exercises.map((e) => [e.id, e])),
    sessionById: Object.fromEntries(sessions.map((s) => [s.id, s])),
    workoutById: Object.fromEntries(workouts.map((w) => [w.id, w])),
    programDays,
    allDone: sets.filter((s) => s.done),
    logged: loggedSessionsFrom(sessions, sets),
    setsByExercise,
    setsBySession,
    goal: program?.sessionsPerWeekGoal || 3
  };
}

// The same input getProgressionState builds from Dexie: the exercise's sets,
// their sessions (missing ones as undefined, like bulkGet), then the other
// exercises' sets of those sessions on this day.
function engineInput({ exerciseById, sessionById, workoutById, setsByExercise, setsBySession }, exerciseId, workoutId) {
  const exerciseSets = setsByExercise.get(exerciseId) ?? [];
  const sessionIds = [...new Set(exerciseSets.map((s) => s.sessionId))];
  const sessions = sessionIds.map((id) => sessionById[id]);
  const dayIds = sessions.filter((s) => s && s.workoutId === workoutId).map((s) => s.id).sort();
  const otherSets = [];
  for (const id of dayIds) {
    for (const s of setsBySession.get(id) ?? []) if (s.exerciseId !== exerciseId) otherSets.push(s);
  }
  return { exercise: exerciseById[exerciseId], workout: workoutById[workoutId], sessions, sets: [...exerciseSets, ...otherSets] };
}

// Judged days: every active-program day that plans the exercise, plus any
// still-existing day it was logged on in the last 4 weeks (same for both periods).
function loadStates(data) {
  const { exerciseById, sessionById, workoutById, programDays, allDone } = data;
  const dayOrder = new Map(programDays.map((w, i) => [w.id, i]));
  const pairs = new Map();
  const addPair = (exerciseId, workoutId) => {
    if (!exerciseById[exerciseId] || !workoutById[workoutId]) return;
    pairs.set(`${exerciseId}|${workoutId}`, [exerciseId, workoutId]);
  };
  for (const day of programDays) {
    for (const item of day.exercises) addPair(item.exerciseId, day.id);
  }
  const from = periodStart(4);
  const to = todayString();
  for (const set of allDone) {
    const session = sessionById[set.sessionId];
    if (session && session.date >= from && session.date <= to) addPair(set.exerciseId, session.workoutId);
  }

  const list = [...pairs.values()];
  const states = list.map(([exId, wId]) => judgeProgression(engineInput(data, exId, wId), exId, wId));
  const byExercise = {};
  list.forEach(([exId, wId], i) => {
    (byExercise[exId] ??= []).push({ workoutId: wId, dayName: workoutById[wId].name, state: states[i] });
  });
  const orderOf = (wId) => (dayOrder.has(wId) ? dayOrder.get(wId) : programDays.length + (workoutById[wId].order ?? 0));
  for (const entries of Object.values(byExercise)) entries.sort((a, b) => orderOf(a.workoutId) - orderOf(b.workoutId));
  return byExercise;
}

async function render() {
  try {
    if (!cachedData) cachedData = await loadData();
    const data = cachedData;
    const { sessions, exerciseById, sessionById, programDays, allDone, logged, goal } = data;
    if (allDone.length === 0) {
      renderEmpty();
      return;
    }

    const weeks = period === 'week' ? 1 : 4;
    const from = periodStart(weeks);
    const to = todayString();
    const inPeriod = (session) => session && session.date >= from && session.date <= to;
    const periodDone = allDone.filter((s) => inPeriod(sessionById[s.sessionId]));

    const days = countTrainedDays(logged, from);
    const prs = findPrs(exerciseById, sessions, allDone);
    let prCount = 0;
    let levelUpCount = 0;
    const prsByExercise = {};
    for (const session of sessions) {
      if (!inPeriod(session)) continue;
      for (const p of prs[session.id] ?? []) {
        const own = (prsByExercise[p.exerciseId] ??= { prs: 0, levelUps: 0 });
        if (p.levelUp) { levelUpCount++; own.levelUps++; } else { prCount++; own.prs++; }
      }
    }

    if (!cachedStates) cachedStates = loadStates(data);
    const groups = groupExercises({ programDays, periodDone, allDone, exerciseById, prsByExercise });

    const muscleRows = countByMuscle(periodDone, exerciseById);

    renderFigures({ from, days, goalTotal: goal * weeks, setCount: periodDone.length, prCount, levelUpCount, groups, muscleRows });
  } catch (err) {
    console.error(err);
    section().innerHTML = `
      <h1 class="h-title">Progress</h1>
      <div class="empty-state">Your progress couldn't be loaded. Your workouts are safe.</div>
    `;
    noticeSheet({ title: 'Couldn\'t load your progress', message: 'Nothing was changed. Open the Progress tab again to retry.' });
  }
}

function wirePastWorkoutsLink() {
  document.getElementById('pg-past-workouts').addEventListener('click', () => lastArgs.onPastWorkouts?.());
}

function renderEmpty() {
  section().innerHTML = `
    <h1 class="h-title">Progress</h1>
    <div class="empty-state">
      <div>Nothing to show yet.</div>
      <div>After your first workout, this screen shows days trained against your goal, sets logged, PRs, which exercises are progressing, holding or stalled, and your sets per muscle group.</div>
    </div>
    ${pastWorkoutsCardHtml('pg-past-workouts')}
  `;
  wirePastWorkoutsLink();
}

function statHtml(num, label) {
  return `<div class="stat"><span class="stat-num">${num}</span><span class="stat-label">${label}</span></div>`;
}

const STALLED_STATES = ['plateau', 'regression'];

function daysWith(entries, stateName) {
  return entries.filter((e) => e.state.state === stateName).map((e) => e.dayName).join(', ');
}

function prText({ prs, levelUps }) {
  const when = period === 'week' ? 'this week' : 'in the last 4 weeks';
  if (prs > 0 && levelUps > 0) return `Level-up and PR ${when}`;
  if (levelUps > 0) return levelUps === 1 ? `Level-up ${when}` : `${plural(levelUps, 'level-up')} ${when}`;
  return prs === 1 ? `PR ${when}` : `${plural(prs, 'PR')} ${when}`;
}

function holdingText(entries) {
  if (entries.length === 0) return 'Not in your current program';
  let pick = entries[0];
  for (const e of entries) if ((e.state.cleanStreak ?? 0) > (pick.state.cleanStreak ?? 0)) pick = e;
  const { state } = pick;
  return state.level != null && state.needed
    ? `${state.cleanStreak ?? 0} of ${state.needed} clean sessions · ${pick.dayName}`
    : `No completed sessions yet · ${pick.dayName}`;
}

// The owner's rule: Stalled if any judged day is stalled (problems are never
// hidden), else Progressing if any day is Ready or it hit a PR or level-up in
// the period, else Holding. Display only: an exercise never logged at all
// goes to Not started yet instead of Holding (the engine is not asked).
function groupExercises({ programDays, periodDone, allDone, exerciseById, prsByExercise }) {
  const ids = new Set();
  for (const day of programDays) for (const item of day.exercises) ids.add(item.exerciseId);
  for (const set of periodDone) ids.add(set.exerciseId);
  const everLogged = new Set(allDone.map((s) => s.exerciseId));

  const groups = { progressing: [], stalled: [], holding: [], notStarted: [] };
  for (const id of ids) {
    const ex = exerciseById[id];
    if (!ex) continue;
    const entries = cachedStates[id] ?? [];
    if (!everLogged.has(id)) {
      groups.notStarted.push({ ex, reason: [...new Set(entries.map((e) => e.dayName))].join(', ') || 'Not logged yet' });
      continue;
    }
    const pr = prsByExercise[id];
    let group;
    let reason;
    if (entries.some((e) => STALLED_STATES.includes(e.state.state))) {
      group = 'stalled';
      const plateau = daysWith(entries, 'plateau');
      const dipped = daysWith(entries, 'regression');
      reason = [plateau && `Plateau · ${plateau}`, dipped && `Performance dipped · ${dipped}`].filter(Boolean).join('; ');
    } else if (entries.some((e) => e.state.state === 'ready') || pr) {
      group = 'progressing';
      const ready = daysWith(entries, 'ready');
      reason = [ready && `Ready to progress · ${ready}`, pr && prText(pr)].filter(Boolean).join(' · ');
    } else {
      group = 'holding';
      reason = holdingText(entries);
    }
    groups[group].push({ ex, reason });
  }
  for (const list of Object.values(groups)) list.sort((a, b) => a.ex.name.localeCompare(b.ex.name));
  return groups;
}

const GROUPS = [
  { key: 'progressing', label: 'Progressing', empty: 'None right now. An exercise shows here when it\'s ready to move up or hits a PR.' },
  { key: 'stalled', label: 'Stalled', empty: 'None. Nothing has stalled.' },
  { key: 'holding', label: 'Holding', empty: 'None right now.' }
];

const CLEAN_SESSION_NOTE = 'A clean session: every set at the planned weight or level, with the target reps or seconds.';

function rowsHtml(rows) {
  return `
    <div class="card list-card">
      ${rows.map(({ ex, reason }) => `
        <button type="button" class="lrow tap" data-exercise-id="${ex.id}">
          ${modeIconHtml(ex.mode)}
          <span class="tt"><span class="a">${escapeHtml(ex.name)}</span><span class="b">${escapeHtml(reason)}</span></span>
          <span class="more">${icon('chevronRight')}</span>
        </button>
      `).join('')}
    </div>`;
}

function groupsHtml(groups) {
  const main = GROUPS.map(({ key, label, empty }) => {
    const rows = groups[key];
    const heading = `<div class="section-label">${label} · ${rows.length}</div>`;
    if (rows.length === 0) return `${heading}<div class="note">${escapeHtml(empty)}</div>`;
    const note = key === 'holding' ? `<div class="note group-note">${CLEAN_SESSION_NOTE}</div>` : '';
    return `${heading}${note}${rowsHtml(rows)}`;
  }).join('');
  const rest = groups.notStarted;
  if (rest.length === 0) return main;
  return `${main}
    <button type="button" class="group-toggle" id="pg-not-started" aria-expanded="${notStartedOpen}">
      <span>Not started yet · ${rest.length}</span>${icon(notStartedOpen ? 'chevronDown' : 'chevronRight')}
    </button>
    ${notStartedOpen ? rowsHtml(rest) : ''}`;
}

function countByMuscle(periodDone, exerciseById) {
  const counts = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  let untagged = 0;
  for (const set of periodDone) {
    const ex = exerciseById[set.exerciseId];
    if (ex && !isUntagged(ex)) counts[ex.muscles[0]]++;
    else untagged++;
  }
  const rows = MUSCLES.map((name) => ({ name, count: counts[name], untagged: false }))
    .sort((a, b) => b.count - a.count);
  if (untagged > 0) rows.push({ name: 'Untagged', count: untagged, untagged: true });
  return rows;
}

function muscleBarsHtml(rows, setCount) {
  const heading = '<div class="section-label">Sets per muscle group</div>';
  if (setCount === 0) {
    const empty = period === 'week' ? 'No sets logged this week yet.' : 'No sets logged in the last 4 weeks.';
    return `${heading}<div class="note">${empty}</div>`;
  }
  const max = Math.max(...rows.map((r) => r.count));
  const rowHtml = (r) => {
    const fill = r.count > 0 ? `<div class="mbar-fill" style="width:${(r.count / max * 100).toFixed(1)}%"></div>` : '';
    return `
      <div class="mbar-row${r.untagged ? ' untagged' : ''}${r.count === 0 ? ' zero' : ''}">
        <span class="mbar-label">${escapeHtml(r.name)}</span>
        <div class="mbar-track" aria-hidden="true">${fill}</div>
        <span class="mbar-count">${r.count}</span>
      </div>`;
  };
  const showUntaggedNote = rows.some((r) => r.untagged);
  return `
    ${heading}
    <div class="card mbar-card">${rows.map(rowHtml).join('')}</div>
    ${showUntaggedNote ? '<div class="note">Untagged counts sets from exercises with no muscle group. Tag them from the card on Today.</div>' : ''}
  `;
}

function renderFigures({ from, days, goalTotal, setCount, prCount, levelUpCount, groups, muscleRows }) {
  const since = period === 'week' ? 'Since Monday' : `Since ${humanDate(from)}`;
  section().innerHTML = `
    <h1 class="h-title">Progress</h1>
    <div class="chips range-chips" role="group" aria-label="Period">
      ${Object.entries(PERIODS).map(([key, label]) => `<button type="button" class="chip ${key === period ? 'on' : ''}" data-period="${key}">${label}</button>`).join('')}
    </div>
    <div class="h-sub">${escapeHtml(since)}</div>
    <div class="stat-grid">
      ${statHtml(`${days} / ${goalTotal}`, 'days trained / goal')}
      ${statHtml(setCount, setCount === 1 ? 'set logged' : 'sets logged')}
      ${statHtml(prCount, prCount === 1 ? 'PR' : 'PRs')}
      ${statHtml(levelUpCount, levelUpCount === 1 ? 'level-up' : 'level-ups')}
    </div>
    <div class="note">Days trained counts each day with a workout of ${MIN_SETS} or more logged sets, the same as Today's week strip.</div>
    ${pastWorkoutsCardHtml('pg-past-workouts')}
    ${groupsHtml(groups)}
    ${muscleBarsHtml(muscleRows, setCount)}
  `;

  section().querySelectorAll('[data-period]').forEach((chip) => {
    chip.addEventListener('click', () => { period = chip.dataset.period; render(); });
  });
  wirePastWorkoutsLink();
  document.getElementById('pg-not-started')?.addEventListener('click', () => { notStartedOpen = !notStartedOpen; render(); });
  section().querySelectorAll('[data-exercise-id]').forEach((row) => {
    row.addEventListener('click', () => lastArgs.onOpenExercise?.(row.dataset.exerciseId));
  });
}
