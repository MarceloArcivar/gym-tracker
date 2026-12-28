// Past workouts: every session, newest first. A full-screen view owned by
// router.js (like Settings), so Today and later Progress can both open it.
import { db, lastActivityAt, isSessionOpen } from './db.js';
import { countsAsWorkout } from './progress.js';
import { escapeHtml, humanDate, plural, findPrs } from './util.js';
import { icon } from './ui.js';

const section = () => document.getElementById('screen-past-workouts');

let view = 'list'; // 'list' | 'session' | 'edit-set'
let openSessionId = null;
let editingSetId = null;

export async function renderPastWorkoutsScreen(onBack) {
  view = 'list';
  openSessionId = null;
  editingSetId = null;
  await renderList(onBack);
}

async function loadRows() {
  const [sessions, sets, workouts, exercises] = await Promise.all([
    db.sessions.toArray(),
    db.sets.toArray(),
    db.workouts.toArray(),
    db.exercises.toArray()
  ]);
  const setsBySession = {};
  for (const s of sets) (setsBySession[s.sessionId] ??= []).push(s);
  const workoutById = Object.fromEntries(workouts.map((w) => [w.id, w]));
  const exerciseById = Object.fromEntries(exercises.map((e) => [e.id, e]));
  const prsBySession = findPrs(exerciseById, sessions, sets.filter((s) => s.done));

  const rows = sessions.map((session) => {
    const sessionSets = setsBySession[session.id] ?? [];
    const done = sessionSets.filter((s) => s.done).length;
    const open = isSessionOpen(session, sessionSets);
    const prs = prsBySession[session.id] ?? [];
    return {
      session,
      name: workoutById[session.workoutId]?.name ?? 'Workout',
      planned: sessionSets.length,
      done,
      lastActivity: lastActivityAt(session, sessionSets),
      open,
      autoClosed: !open && sessionSets.some((s) => !s.done && !s.skipped),
      counts: countsAsWorkout(session, done),
      prCount: prs.filter((p) => !p.levelUp).length,
      levelUpCount: prs.filter((p) => p.levelUp).length
    };
  });
  rows.sort((a, b) => (a.session.date !== b.session.date
    ? (a.session.date < b.session.date ? 1 : -1)
    : b.lastActivity - a.lastActivity));
  return rows;
}

function pillsHtml(row) {
  const pills = [];
  if (row.prCount > 0) pills.push(`<span class="pill pill-gold">${plural(row.prCount, 'PR')}</span>`);
  if (row.levelUpCount > 0) pills.push(`<span class="pill pill-gold">${row.levelUpCount === 1 ? 'Level-up' : `${row.levelUpCount} level-ups`}</span>`);
  if (row.open) {
    pills.push('<span class="pill">In progress</span>');
  } else if (row.done === 0) {
    pills.push('<span class="pill pill-line">Nothing logged</span>');
  } else {
    if (row.autoClosed) pills.push('<span class="pill pill-line">Closed automatically</span>');
    if (!row.counts) pills.push('<span class="pill pill-line">Doesn\'t count · under 3 sets</span>');
  }
  return pills.length ? `<span class="chips">${pills.join('')}</span>` : '';
}

function rowHtml(row) {
  return `
    <button type="button" class="lrow tap">
      <span class="tt"><span class="a">${escapeHtml(humanDate(row.session.date))} · ${escapeHtml(row.name)}</span><span class="b">${row.done} of ${plural(row.planned, 'set')} logged</span>${pillsHtml(row)}</span>
      <span class="more">${icon('chevronRight')}</span>
    </button>
  `;
}

async function renderList(onBack) {
  const rows = await loadRows();
  section().innerHTML = `
    <button type="button" class="back-btn" id="pw-back">${icon('chevronLeft')}Today</button>
    <h1 class="h-title">Past workouts</h1>
    ${rows.length === 0
      ? '<div class="empty-state">No workouts yet. Start one from Today and it will show up here.</div>'
      : `
        <div class="h-sub">${plural(rows.length, 'workout')} · tap one to see and fix its sets</div>
        <div class="card list-card">${rows.map(rowHtml).join('')}</div>
      `}
  `;
  document.getElementById('pw-back').addEventListener('click', () => onBack());
}
