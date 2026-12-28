// Past workouts: every session, newest first. A full-screen view owned by
// router.js (like Settings), so Today and later Progress can both open it.
import { db, lastActivityAt } from './db.js';
import { escapeHtml, humanDate, plural } from './util.js';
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
  const [sessions, sets, workouts] = await Promise.all([
    db.sessions.toArray(),
    db.sets.toArray(),
    db.workouts.toArray()
  ]);
  const setsBySession = {};
  for (const s of sets) (setsBySession[s.sessionId] ??= []).push(s);
  const workoutById = Object.fromEntries(workouts.map((w) => [w.id, w]));

  const rows = sessions.map((session) => {
    const sessionSets = setsBySession[session.id] ?? [];
    return {
      session,
      name: workoutById[session.workoutId]?.name ?? 'Workout',
      planned: sessionSets.length,
      done: sessionSets.filter((s) => s.done).length,
      lastActivity: lastActivityAt(session, sessionSets)
    };
  });
  rows.sort((a, b) => (a.session.date !== b.session.date
    ? (a.session.date < b.session.date ? 1 : -1)
    : b.lastActivity - a.lastActivity));
  return rows;
}

function rowHtml(row) {
  return `
    <button type="button" class="lrow tap">
      <span class="tt"><span class="a">${escapeHtml(humanDate(row.session.date))} · ${escapeHtml(row.name)}</span><span class="b">${row.done} of ${plural(row.planned, 'set')} logged</span></span>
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
