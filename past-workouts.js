// Past workouts: every session, newest first. A full-screen view owned by
// router.js (like Settings), so Today and Progress can both open it.
import { db, lastActivityAt, isSessionOpen, deleteEmptySession } from './db.js';
import { countsAsWorkout, MIN_SETS } from './progress.js';
import { escapeHtml, humanDate, plural, findPrs, buildChunks, formatSet, isAddedLoad, mainItemIndex } from './util.js';
import { icon, confirmSheet, noticeSheet } from './ui.js';
import { renderSetEditor } from './set-editor.js';

const section = () => document.getElementById('screen-past-workouts');

let view = 'list'; // 'list' | 'session' | 'edit-set'
let openSessionId = null;
let editingSetId = null;
let goBack = () => {};
let backLabel = 'Today';

export async function renderPastWorkoutsScreen(onBack, label = 'Today') {
  view = 'list';
  openSessionId = null;
  editingSetId = null;
  goBack = onBack;
  backLabel = label;
  await rerender();
}

async function rerender() {
  if (view === 'edit-set') await renderEditSet();
  else if (view === 'session') await renderSession();
  else await renderList();
}

async function loadData() {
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
      sets: sessionSets,
      prs,
      name: workoutById[session.workoutId]?.name ?? 'Workout',
      dayExists: Boolean(workoutById[session.workoutId]),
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
  return { rows, exerciseById };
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
    if (!row.counts) pills.push(`<span class="pill pill-line">Doesn't count · under ${MIN_SETS} sets</span>`);
  }
  return pills.length ? `<span class="chips">${pills.join('')}</span>` : '';
}

function rowHtml(row) {
  return `
    <button type="button" class="lrow tap" data-open-session="${row.session.id}">
      <span class="tt"><span class="a">${escapeHtml(humanDate(row.session.date))} · ${escapeHtml(row.name)}</span><span class="b">${row.done} of ${plural(row.planned, 'set')} logged</span>${pillsHtml(row)}</span>
      <span class="more">${icon('chevronRight')}</span>
    </button>
  `;
}

async function renderList() {
  const { rows } = await loadData();
  section().innerHTML = `
    <button type="button" class="back-btn" id="pw-back">${icon('chevronLeft')}${escapeHtml(backLabel)}</button>
    <h1 class="h-title">Past workouts</h1>
    ${rows.length === 0
      ? '<div class="empty-state">No workouts yet. Start one from Today and it will show up here.</div>'
      : `
        <div class="h-sub">${plural(rows.length, 'workout')} · tap one to see and fix its sets</div>
        <div class="card list-card">${rows.map(rowHtml).join('')}</div>
      `}
  `;
  document.getElementById('pw-back').addEventListener('click', () => goBack());
  section().querySelectorAll('[data-open-session]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openSessionId = btn.dataset.openSession;
      view = 'session';
      rerender();
    });
  });
}

function reasonsHtml(row) {
  const reasons = [];
  if (row.open) {
    reasons.push('This workout is still open. It closes when you tap Finish workout, or by itself after 12 hours without a logged set.');
  } else if (row.done === 0) {
    reasons.push('No set was logged in this workout. It doesn\'t count toward your week, and you can delete it below.');
  } else {
    if (row.autoClosed) {
      reasons.push(row.counts
        ? `It was left with sets not logged, so it closed by itself after 12 hours. It still counts toward your week: ${MIN_SETS} or more sets were logged.`
        : 'It was left with sets not logged, so it closed by itself after 12 hours.');
    }
    if (!row.counts) reasons.push(`A workout counts toward your week once ${MIN_SETS} sets are logged (or every set, if the day has fewer than ${MIN_SETS}).`);
  }
  return reasons.map((r) => `<div class="note">${r}</div>`).join('');
}

function setStateText(exercise, set, added) {
  if (set.skipped) return 'Skipped';
  if (!set.done) return 'Not logged';
  return exercise ? formatSet(exercise, set, { added }) : 'Logged';
}

function setRowHtml(set, i, plannedId, exerciseById, snapshot) {
  const exercise = exerciseById[set.exerciseId];
  const swapped = set.exerciseId !== plannedId;
  const state = setStateText(exercise, set, isAddedLoad(snapshot, set.exerciseId));
  const label = swapped ? `${exercise ? exercise.name : 'Removed exercise'}: ${state}` : state;
  const value = `${escapeHtml(label)}${set.comment ? ` · “${escapeHtml(set.comment)}”` : ''}`;
  const cls = `hist-set ${set.done && !set.skipped ? '' : 'skipped'}`;
  // A set whose exercise is gone can't open the edit page (it returns at once), so it isn't tappable.
  if (!exercise) {
    return `<div class="${cls}"><span class="sn">${i + 1}</span><span class="hs-val">${value}</span></div>`;
  }
  return `
    <button type="button" class="${cls}" data-edit-set="${set.id}">
      <span class="sn">${i + 1}</span>
      <span class="hs-val">${value}</span>
      <span class="hs-edit">Edit</span>
    </button>
  `;
}

function blockHtml(heading, prPill, sets, plannedId, exerciseById, snapshot) {
  if (sets.length === 0) return '';
  return `
    <div class="section-label">${escapeHtml(heading)}${prPill}</div>
    <div class="card list-card">${sets.map((s, i) => setRowHtml(s, i, plannedId, exerciseById, snapshot)).join('')}</div>
  `;
}

async function renderSession() {
  const { rows, exerciseById } = await loadData();
  const row = rows.find((r) => r.session.id === openSessionId);
  if (!row) { view = 'list'; openSessionId = null; await renderList(); return; }

  const snapshot = row.session.targetsSnapshot || [];
  const sets = row.sets.slice().sort((a, b) => a.order - b.order);
  const chunks = buildChunks(snapshot, sets);
  const plannedCount = snapshot.reduce((n, item) => n + item.sets, 0);
  const extra = sets.slice(plannedCount);

  const blocks = snapshot.map((item, i) => {
    const exercise = exerciseById[item.exerciseId];
    const pr = mainItemIndex(snapshot, item.exerciseId) === i
      ? row.prs.find((p) => p.exerciseId === item.exerciseId)
      : null;
    const prPill = pr ? ` <span class="pill pill-gold">${pr.levelUp ? 'Level-up' : 'PR'}</span>` : '';
    return blockHtml(exercise ? exercise.name : 'Removed exercise', prPill, chunks[i], item.exerciseId, exerciseById, snapshot);
  }).join('');

  section().innerHTML = `
    <button type="button" class="back-btn" id="pw-detail-back">${icon('chevronLeft')}Past workouts</button>
    <h1 class="h-title">${escapeHtml(row.name)}</h1>
    <div class="h-sub">${escapeHtml(humanDate(row.session.date))} · ${row.done} of ${plural(row.planned, 'set')} logged</div>
    ${pillsHtml(row)}
    ${reasonsHtml(row)}
    ${blocks}
    ${blockHtml('Other sets', '', extra, null, exerciseById, snapshot)}
    ${row.done === 0 ? '<button type="button" class="btn-text ex-delete" id="pw-delete">Delete this workout</button>' : ''}
  `;

  document.getElementById('pw-delete')?.addEventListener('click', () => confirmDelete(row));

  document.getElementById('pw-detail-back').addEventListener('click', () => {
    view = 'list';
    openSessionId = null;
    rerender();
  });
  section().querySelectorAll('[data-edit-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingSetId = btn.dataset.editSet;
      view = 'edit-set';
      rerender();
    });
  });
}

async function confirmDelete(row) {
  const notes = row.sets.filter((s) => s.comment).length;
  const parts = [
    'Nothing was logged, so no progress is lost.',
    notes > 0
      ? `This workout, its ${plural(row.planned, 'planned set')} and ${plural(notes, 'note')} are removed for good.`
      : `This workout and its ${plural(row.planned, 'planned set')} are removed for good.`
  ];
  if (row.dayExists) parts.push(`Your ${row.name} day stays in your program.`);
  parts.push('This can\'t be undone.');

  const ok = await confirmSheet({
    title: 'Delete this workout?',
    message: parts.join(' '),
    confirmLabel: 'Delete workout',
    cancelLabel: 'Cancel',
    danger: true
  });
  if (!ok) return;
  try {
    await deleteEmptySession(row.session.id);
  } catch (err) {
    console.error(err);
    await noticeSheet({ title: 'Couldn\'t delete this workout', message: 'Nothing was changed. Please try again.' });
    return;
  }
  view = 'list';
  openSessionId = null;
  rerender();
}

async function renderEditSet() {
  const session = await db.sessions.get(openSessionId);
  const workout = session ? await db.workouts.get(session.workoutId) : null;
  await renderSetEditor({
    section: section(),
    setId: editingSetId,
    backLabel: workout?.name ?? 'Workout',
    onDone: () => { view = 'session'; editingSetId = null; rerender(); }
  });
}
