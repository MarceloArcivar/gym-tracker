// Exercise detail + history: progression state per workout day at the top,
// best set, a trend of the best set per session, then past sessions grouped
// (tap to expand, tap a set to edit — edits re-feed the progression engine).
// Nested inside the Exercises tab, same pattern as workouts.js inside Program.
import { db, updateSet, clearSet } from './db.js';
import { getProgressionState, applyProgression } from './progression.js';
import {
  MODES, escapeHtml, modeLabel, humanDate, formatKg, formatSet, formatSetsSummary,
  bestSet, compareSets, setScore, titleHtml, plural, isAddedLoad, isLevelUp
} from './util.js';
import { icon, confirmSheet, noticeSheet, modeIconHtml } from './ui.js';

const section = () => document.getElementById('screen-exercises');
const QUALITIES = ['Clean', 'Wobbly', 'Wall touch'];

let view = 'list'; // 'list' | 'edit-set'
let editingSetId = null;
let openSessionId = null;

export async function renderExerciseHistoryScreen(exerciseId, onBack, onEdit) {
  if (view === 'edit-set') {
    await renderEditSet(exerciseId, onBack, onEdit);
  } else {
    await renderList(exerciseId, onBack, onEdit);
  }
}

function resetState() {
  view = 'list';
  editingSetId = null;
  openSessionId = null;
}

function isClearedSet(set) {
  return set.skipped && set.weight == null && set.reps == null && set.rung == null && set.duration == null;
}

function sparklineSvg(values) {
  if (values.length < 2) return '';
  const w = 300, h = 48, pad = 5;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = (w - pad * 2) / (values.length - 1);
  const pts = values.map((v, i) => [pad + i * stepX, pad + (h - pad * 2) * (1 - (v - min) / span)]);
  const [ex, ey] = pts[pts.length - 1];
  return `
    <svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}"/>
      <circle class="spark-end" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4"/>
    </svg>`;
}

async function loadHistory(exerciseId) {
  const exercise = await db.exercises.get(exerciseId);
  const allSets = await db.sets.where('exerciseId').equals(exerciseId).toArray();
  const sessions = (await db.sessions.bulkGet([...new Set(allSets.map((s) => s.sessionId))])).filter(Boolean);
  const workoutIds = [...new Set(sessions.map((s) => s.workoutId))];

  // Days this exercise is currently planned on also get a state line, even before any history.
  const allWorkouts = await db.workouts.toArray();
  for (const w of allWorkouts) {
    if (w.exercises.some((it) => it.exerciseId === exerciseId) && !workoutIds.includes(w.id)) workoutIds.push(w.id);
  }
  const workoutById = Object.fromEntries(allWorkouts.map((w) => [w.id, w]));

  const groups = sessions.map((session) => {
    const sets = allSets.filter((s) => s.sessionId === session.id && (s.done || s.skipped)).sort((a, b) => a.order - b.order);
    return {
      session, workout: workoutById[session.workoutId], sets, done: sets.filter((s) => s.done),
      added: isAddedLoad(session.targetsSnapshot, exerciseId)
    };
  }).filter((g) => g.sets.length > 0);

  // Oldest first, to mark which sessions set a new best at the time.
  groups.sort((a, b) => (a.session.date !== b.session.date ? (a.session.date < b.session.date ? -1 : 1) : a.session.modifiedAt - b.session.modifiedAt));
  let runningBest = null;
  let bestAdded = false;
  for (const g of groups) {
    g.best = bestSet(exercise, g.done);
    g.isPR = !!(g.best && runningBest && compareSets(exercise, g.best, runningBest) > 0);
    g.isLevelUp = g.isPR && isLevelUp(exercise, g.best, runningBest);
    if (g.best && (!runningBest || compareSets(exercise, g.best, runningBest) > 0)) {
      runningBest = g.best;
      bestAdded = g.added;
    }
  }
  return { exercise, groups, workoutIds, workoutById, best: runningBest, bestAdded };
}

async function renderList(exerciseId, onBack, onEdit) {
  const { exercise, groups, workoutIds, workoutById, best, bestAdded } = await loadHistory(exerciseId);
  if (!exercise) { resetState(); onBack(); return; }

  const states = [];
  for (const workoutId of workoutIds) {
    const workout = workoutById[workoutId];
    if (!workout) continue;
    states.push({ workout, state: await getProgressionState(exerciseId, workoutId) });
  }

  const trendGroups = groups.filter((g) => g.best);
  const newestFirst = groups.slice().reverse();

  section().innerHTML = `
    <button type="button" class="back-btn" id="eh-back">${icon('chevronLeft')}Exercises</button>
    <div class="ex-title-row">
      ${modeIconHtml(exercise.mode)}
      <div>
        <h1 class="h-title">${titleHtml(exercise.name)}</h1>
        <div class="h-sub ex-title-sub">${modeLabel(exercise.mode)}${exercise.mode === MODES.WEIGHTED ? ` · +${formatKg(exercise.increment || 2.5)} kg steps` : ` · ${(exercise.rungs || []).map(escapeHtml).join(' → ')}`}</div>
      </div>
    </div>

    ${states.length > 0 ? `
      <div class="card state-card">
        <span class="eyebrow">Progression</span>
        ${states.map(({ workout, state }) => nudgeHtml(workout, state, exercise)).join('')}
      </div>
    ` : ''}

    ${best ? `<div class="hist-pills"><span class="pill pill-gold">Best · ${escapeHtml(formatSet(exercise, best, { added: bestAdded }))}</span><span class="pill pill-line">${plural(groups.length, 'session')}</span></div>` : ''}

    ${trendGroups.length >= 2 ? `
      <div class="card trend-card">
        <div class="trend-ends"><span>${escapeHtml(formatSet(exercise, trendGroups[0].best, { added: trendGroups[0].added }))}</span><span class="latest">${escapeHtml(formatSet(exercise, trendGroups[trendGroups.length - 1].best, { added: trendGroups[trendGroups.length - 1].added }))}</span></div>
        ${sparklineSvg(trendGroups.map((g) => setScore(exercise, g.best)))}
        <div class="trend-caption"><span>Best set per session</span><span>${escapeHtml(humanDate(trendGroups[0].session.date))} → ${escapeHtml(humanDate(trendGroups[trendGroups.length - 1].session.date))}</span></div>
      </div>
    ` : ''}

    <div class="section-label">Past sessions · tap to see and edit sets</div>
    ${newestFirst.length === 0
      ? '<div class="empty-state">No sets logged yet.</div>'
      : `<div class="card list-card">${newestFirst.map((g) => sessionGroupHtml(g, exercise)).join('')}</div>`}

    <button type="button" class="btn btn-ghost ex-edit-btn" id="eh-edit">Edit exercise</button>
  `;

  document.getElementById('eh-back').addEventListener('click', () => { resetState(); onBack(); });
  document.getElementById('eh-edit').addEventListener('click', () => { resetState(); onEdit(exerciseId); });
  section().querySelectorAll('[data-apply-workout]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const workoutId = btn.dataset.applyWorkout;
      const state = await getProgressionState(exerciseId, workoutId);
      if (state.state === 'ready' && state.suggestion?.to != null) {
        await applyProgression(exerciseId, workoutId, state.suggestion);
      }
      renderExerciseHistoryScreen(exerciseId, onBack, onEdit);
    });
  });
  section().querySelectorAll('[data-toggle-session]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openSessionId = openSessionId === btn.dataset.toggleSession ? null : btn.dataset.toggleSession;
      renderExerciseHistoryScreen(exerciseId, onBack, onEdit);
    });
  });
  section().querySelectorAll('[data-edit-set]').forEach((row) => {
    row.addEventListener('click', () => {
      editingSetId = row.dataset.editSet;
      view = 'edit-set';
      renderExerciseHistoryScreen(exerciseId, onBack, onEdit);
    });
  });
}

function levelText(exercise, level) {
  return exercise.mode === MODES.WEIGHTED ? `${formatKg(level)} kg` : escapeHtml(level ?? '');
}

function nudgeHtml(workout, state, exercise) {
  const day = escapeHtml(workout.name);
  if (state.state === 'ready') {
    const moveLabel = state.suggestion.kind === 'weight'
      ? `Move to ${formatKg(state.suggestion.to)} kg`
      : state.suggestion.to ? `Move to ${escapeHtml(state.suggestion.to)}` : null;
    return `
      <div class="nudge ready">${icon('arrowUp')}<div><b>Ready to progress · ${day}.</b> ${escapeHtml(state.justification)}</div></div>
      ${moveLabel ? `<button type="button" class="btn btn-small" data-apply-workout="${workout.id}">${moveLabel}</button>` : ''}
    `;
  }
  if (state.state === 'plateau') {
    return `<div class="nudge plateau">${icon('minus')}<div><b>Plateau · ${day}.</b> ${escapeHtml(state.justification)}</div></div>`;
  }
  if (state.state === 'regression') {
    return `<div class="nudge regression">${icon('chevronDown')}<div><b>Performance dipped · ${day}.</b> ${escapeHtml(state.justification)}</div></div>`;
  }
  const progress = state.level != null && state.needed
    ? `${state.cleanStreak ?? 0} of ${state.needed} clean sessions at ${levelText(exercise, state.level)}`
    : 'No completed sessions yet';
  return `<div class="nudge holding">${icon('ladder')}<div><b>Building · ${day}.</b> ${progress}.</div></div>`;
}

function sessionGroupHtml(g, exercise) {
  const skipped = g.sets.filter((s) => s.skipped).length;
  const summary = g.done.length > 0 ? formatSetsSummary(exercise, g.done, { added: g.added }) : 'All sets skipped';
  const open = openSessionId === g.session.id;
  return `
    <div class="hist-group ${open ? 'open' : ''}">
      <button type="button" class="hist-session" data-toggle-session="${g.session.id}" aria-expanded="${open}">
        <span class="hist-top">
          <span class="hist-date">${escapeHtml(humanDate(g.session.date))}${g.workout ? ` · ${escapeHtml(g.workout.name)}` : ''}</span>
          ${g.isPR ? `<span class="pill pill-gold">${g.isLevelUp ? 'Level-up' : 'PR'}</span>` : ''}
          <span class="hist-chev">${icon('chevronRight')}</span>
        </span>
        <span class="hist-val">${escapeHtml(summary)}${skipped ? ` <span class="unit">· ${skipped} skipped</span>` : ''}</span>
      </button>
      ${open ? `
        <div class="hist-sets">
          ${g.sets.map((s, i) => `
            <button type="button" class="hist-set ${s.skipped ? 'skipped' : ''}" data-edit-set="${s.id}">
              <span class="sn">${i + 1}</span>
              <span class="hs-val">${s.skipped ? 'Skipped' : escapeHtml(formatSet(exercise, s, { added: g.added }))}${s.comment ? ` · “${escapeHtml(s.comment)}”` : ''}</span>
              <span class="hs-edit">Edit</span>
            </button>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

async function renderEditSet(exerciseId, onBack, onEdit) {
  const set = await db.sets.get(editingSetId);
  const exercise = await db.exercises.get(exerciseId);
  const session = set ? await db.sessions.get(set.sessionId) : null;
  const rerender = () => renderExerciseHistoryScreen(exerciseId, onBack, onEdit);

  if (!set) { view = 'list'; editingSetId = null; await renderList(exerciseId, onBack, onEdit); return; }
  const cleared = isClearedSet(set);
  const added = isAddedLoad(session?.targetsSnapshot, exerciseId);

  const rungSelect = () => `
    <div class="field">
      <label class="fl" for="es-rung">Rung</label>
      <select id="es-rung">${exercise.rungs.map((r) => `<option value="${escapeHtml(r)}" ${r === set.rung ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select>
    </div>`;

  section().innerHTML = `
    <button type="button" class="back-btn" id="es-back">${icon('chevronLeft')}${escapeHtml(exercise.name)}</button>
    <h1 class="h-title">Edit set</h1>
    <div class="h-sub">${escapeHtml(humanDate(session?.date))}</div>
    ${exercise.mode === MODES.WEIGHTED ? `
      <div class="field-row">
        <div class="field"><label class="fl" for="es-weight">${added ? 'Added weight (kg)' : 'Weight (kg)'}</label><input type="text" inputmode="decimal" id="es-weight" value="${set.weight ?? 0}"></div>
        <div class="field"><label class="fl" for="es-reps">Reps</label><input type="text" inputmode="numeric" id="es-reps" value="${set.reps ?? 0}"></div>
      </div>
    ` : exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? `
      ${rungSelect()}
      <div class="field"><label class="fl" for="es-reps">Reps</label><input type="text" inputmode="numeric" id="es-reps" value="${set.reps ?? 0}"></div>
    ` : `
      ${rungSelect()}
      <div class="field"><label class="fl" for="es-duration">Duration (seconds)</label><input type="text" inputmode="numeric" id="es-duration" value="${set.duration ?? 0}"></div>
      <div class="field">
        <label class="fl" for="es-quality">Quality</label>
        <select id="es-quality">${QUALITIES.map((q) => `<option ${q === (set.quality || 'Clean') ? 'selected' : ''}>${q}</option>`).join('')}</select>
      </div>
    `}
    <div class="field"><label class="fl" for="es-note">Note</label><input type="text" id="es-note" value="${escapeHtml(set.comment || '')}"></div>
    ${cleared ? '' : `
    <div class="card-actions">
      <button type="button" class="pill pill-line pill-btn" id="es-toggle-skip">${set.skipped ? 'Mark not skipped' : 'Mark skipped'}</button>
      <button type="button" class="pill pill-line pill-btn danger" id="es-clear">Clear set</button>
    </div>`}
    <div class="warn-note">${cleared
      ? 'This set was cleared. To log it again, type what you did and tap Save changes.'
      : 'Editing this may change the progression note for this exercise.'}</div>
    <button type="button" class="btn" id="es-save">Save changes</button>
  `;

  document.getElementById('es-back').addEventListener('click', () => { view = 'list'; editingSetId = null; rerender(); });
  document.getElementById('es-toggle-skip')?.addEventListener('click', async () => {
    await updateSet(set.id, { skipped: !set.skipped });
    view = 'list';
    rerender();
  });
  document.getElementById('es-clear')?.addEventListener('click', async () => {
    const when = humanDate(session?.date);
    const ok = await confirmSheet({
      title: 'Clear this set?',
      message: set.done
        ? `${formatSet(exercise, set, { added })} from ${when} will be emptied and kept as a skipped set. Its values and note are removed for good. This can't be undone.`
        : `This skipped set from ${when} will be emptied. Its values and note are removed for good. This can't be undone.`,
      confirmLabel: 'Clear set',
      danger: true
    });
    if (!ok) return;
    try {
      await clearSet(set.id);
    } catch (err) {
      console.error(err);
      noticeSheet({ title: "Couldn't clear that set", message: 'Nothing was changed. Please try again.' });
      return;
    }
    view = 'list';
    editingSetId = null;
    rerender();
  });
  document.getElementById('es-save').addEventListener('click', async () => {
    const num = (id) => Number(String(document.getElementById(id).value).replace(',', '.')) || 0;
    const comment = document.getElementById('es-note').value.trim();
    let fields;
    if (exercise.mode === MODES.WEIGHTED) {
      fields = { weight: num('es-weight'), reps: num('es-reps') };
    } else if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
      fields = { rung: document.getElementById('es-rung').value, reps: num('es-reps') };
    } else {
      fields = { rung: document.getElementById('es-rung').value, duration: num('es-duration'), quality: document.getElementById('es-quality').value };
    }
    await updateSet(set.id, { comment, done: true, skipped: false, ...fields });
    view = 'list';
    editingSetId = null;
    rerender();
  });
}
