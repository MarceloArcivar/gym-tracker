// Exercise History: PR, past sets (editable — feeds the progression engine),
// and the current progression nudge for each workout day this exercise appears on.
// Nested inside the Exercises tab, same pattern as workouts.js inside Program.
import { db, updateSet, deleteSet } from './db.js';
import { getProgressionState, applyProgression } from './progression.js';
import { MODES, escapeHtml } from './util.js';

const section = () => document.getElementById('screen-exercises');

let view = 'list'; // 'list' | 'edit-set'
let editingSetId = null;

export async function renderExerciseHistoryScreen(exerciseId, onBack) {
  if (view === 'edit-set') {
    await renderEditSet(exerciseId, onBack);
  } else {
    await renderList(exerciseId, onBack);
  }
}

function resetState() {
  view = 'list';
  editingSetId = null;
}

async function renderList(exerciseId, onBack) {
  const exercise = await db.exercises.get(exerciseId);
  const allSets = await db.sets.where('exerciseId').equals(exerciseId).toArray();
  const sessionIds = [...new Set(allSets.map((s) => s.sessionId))];
  const sessions = await db.sessions.bulkGet(sessionIds);
  const sessionById = Object.fromEntries(sessions.filter(Boolean).map((s) => [s.id, s]));
  const workoutIds = [...new Set(sessions.filter(Boolean).map((s) => s.workoutId))];
  const workouts = await db.workouts.bulkGet(workoutIds);
  const workoutById = Object.fromEntries(workouts.filter(Boolean).map((w) => [w.id, w]));

  const nudges = [];
  for (const workoutId of workoutIds) {
    const workout = workoutById[workoutId];
    if (!workout) continue;
    const state = await getProgressionState(exerciseId, workoutId);
    if (state.state !== 'holding') nudges.push({ workout, state });
  }

  const loggedSets = allSets
    .filter((s) => s.done || s.skipped)
    .sort((a, b) => {
      const sa = sessionById[a.sessionId];
      const sb = sessionById[b.sessionId];
      if (sa?.date !== sb?.date) return (sa?.date ?? '') < (sb?.date ?? '') ? 1 : -1;
      return b.modifiedAt - a.modifiedAt;
    });

  const best = computeBestSet(allSets.filter((s) => s.done), exercise);

  section().innerHTML = `
    <button class="btn btn-ghost btn-small" id="eh-back" style="width:auto;margin-bottom:12px">‹ Back</button>
    <div class="ex-head"><span class="n">${escapeHtml(exercise.name)}</span></div>
    ${best ? `<div style="margin:6px 0 14px"><span class="pill pill-gold">Best · ${escapeHtml(best)}</span></div>` : ''}
    ${nudges.length > 0 ? `
      <div style="font-size:12px;color:var(--ink-sub);margin:10px 0 8px;font-weight:600">Progression notes</div>
      ${nudges.map(({ workout, state }) => nudgeHtml(workout, state)).join('')}
    ` : ''}
    <div style="font-size:12px;color:var(--ink-sub);margin:16px 0 8px;font-weight:600">Past sets · tap to edit</div>
    ${loggedSets.length === 0
      ? '<div class="empty-state">No sets logged yet.</div>'
      : `<div class="card" style="padding:6px 16px">${loggedSets.map((s) => pastSetRowHtml(s, sessionById[s.sessionId], workoutById[sessionById[s.sessionId]?.workoutId], exercise)).join('')}</div>`
    }
  `;

  document.getElementById('eh-back').addEventListener('click', () => { resetState(); onBack(); });
  section().querySelectorAll('[data-apply-workout]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const workoutId = btn.dataset.applyWorkout;
      const state = await getProgressionState(exerciseId, workoutId);
      if (state.state === 'ready' && state.suggestion?.to != null) {
        await applyProgression(exerciseId, workoutId, state.suggestion);
      }
      renderExerciseHistoryScreen(exerciseId, onBack);
    });
  });
  section().querySelectorAll('[data-edit-set]').forEach((row) => {
    row.addEventListener('click', () => {
      editingSetId = row.dataset.editSet;
      view = 'edit-set';
      renderExerciseHistoryScreen(exerciseId, onBack);
    });
  });
}

function nudgeHtml(workout, state) {
  if (state.state === 'ready') {
    const moveLabel = state.suggestion.kind === 'weight'
      ? `Move to ${state.suggestion.to} kg`
      : state.suggestion.to ? `Move to ${escapeHtml(state.suggestion.to)}` : null;
    return `
      <div class="card">
        <div class="nudge ready"><div><b>Ready to progress</b> — ${escapeHtml(workout.name)}: ${escapeHtml(state.justification)}</div></div>
        ${moveLabel ? `<button class="btn btn-small" data-apply-workout="${workout.id}" style="margin-top:10px;width:auto">${moveLabel}</button>` : ''}
      </div>
    `;
  }
  if (state.state === 'plateau') {
    return `<div class="card"><div class="nudge plateau"><div><b>Plateau</b> — ${escapeHtml(workout.name)}: ${escapeHtml(state.justification)}</div></div></div>`;
  }
  if (state.state === 'regression') {
    return `<div class="card"><div class="nudge plateau"><div><b>Performance dipped</b> — ${escapeHtml(workout.name)}: ${escapeHtml(state.justification)}</div></div></div>`;
  }
  return '';
}

function computeBestSet(doneSets, exercise) {
  if (doneSets.length === 0) return null;
  if (exercise.mode === MODES.WEIGHTED) {
    const best = doneSets.reduce((a, b) => ((a.weight || 0) * (a.reps || 0) >= (b.weight || 0) * (b.reps || 0) ? a : b));
    return `${best.weight} kg × ${best.reps}`;
  }
  const rungIndex = (r) => (exercise.rungs || []).indexOf(r);
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    const best = doneSets.reduce((a, b) => {
      const ra = rungIndex(a.rung), rb = rungIndex(b.rung);
      if (ra !== rb) return ra > rb ? a : b;
      return (a.reps || 0) >= (b.reps || 0) ? a : b;
    });
    return `${best.rung} × ${best.reps}`;
  }
  const best = doneSets.reduce((a, b) => {
    const ra = rungIndex(a.rung), rb = rungIndex(b.rung);
    if (ra !== rb) return ra > rb ? a : b;
    return (a.duration || 0) >= (b.duration || 0) ? a : b;
  });
  return `${best.rung} · ${best.duration}s`;
}

function pastSetRowHtml(set, session, workout, exercise) {
  const dateLabel = session?.date ?? '';
  const dayLabel = workout?.name ?? '';
  let valueText;
  if (set.skipped) {
    valueText = 'Skipped';
  } else if (exercise.mode === MODES.WEIGHTED) {
    valueText = `${set.weight} kg × ${set.reps}`;
  } else if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    valueText = `${set.rung} × ${set.reps} reps`;
  } else {
    valueText = `${set.rung} · ${set.duration}s${set.quality ? ` · ${set.quality}` : ''}`;
  }
  return `
    <div class="lrow" data-edit-set="${set.id}" style="cursor:pointer">
      <div class="tt"><div class="a">${escapeHtml(dateLabel)}${dayLabel ? ` · ${escapeHtml(dayLabel)}` : ''}</div><div class="b">${escapeHtml(valueText)}</div></div>
      <span class="more">›</span>
    </div>
  `;
}

async function renderEditSet(exerciseId, onBack) {
  const set = await db.sets.get(editingSetId);
  const exercise = await db.exercises.get(exerciseId);
  const session = set ? await db.sessions.get(set.sessionId) : null;

  if (!set) { resetState(); await renderList(exerciseId, onBack); return; }

  section().innerHTML = `
    <button class="btn btn-ghost btn-small" id="es-back" style="width:auto;margin-bottom:12px">‹ Back</button>
    <div class="ex-head"><span class="n">Edit set</span></div>
    <div class="h-sub">${escapeHtml(session?.date ?? '')}</div>
    ${exercise.mode === MODES.WEIGHTED ? `
      <div class="field-row">
        <div class="field"><label class="fl">Weight (kg)</label><input type="number" id="es-weight" step="0.5" value="${set.weight ?? 0}"></div>
        <div class="field"><label class="fl">Reps</label><input type="number" id="es-reps" value="${set.reps ?? 0}"></div>
      </div>
    ` : exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? `
      <div class="field">
        <label class="fl">Rung</label>
        <select id="es-rung">${exercise.rungs.map((r) => `<option value="${escapeHtml(r)}" ${r === set.rung ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select>
      </div>
      <div class="field"><label class="fl">Reps</label><input type="number" id="es-reps" value="${set.reps ?? 0}"></div>
    ` : `
      <div class="field">
        <label class="fl">Rung</label>
        <select id="es-rung">${exercise.rungs.map((r) => `<option value="${escapeHtml(r)}" ${r === set.rung ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select>
      </div>
      <div class="field"><label class="fl">Duration (seconds)</label><input type="number" id="es-duration" value="${set.duration ?? 0}"></div>
      <div class="field">
        <label class="fl">Quality</label>
        <select id="es-quality">${['Clean', 'Wobbly', 'Wall touch'].map((q) => `<option ${q === (set.quality || 'Clean') ? 'selected' : ''}>${q}</option>`).join('')}</select>
      </div>
    `}
    <div class="field"><label class="fl">Note</label><input type="text" id="es-note" value="${escapeHtml(set.comment || '')}"></div>
    <div style="display:flex;gap:8px;margin-bottom:2px">
      <span class="pill pill-line" id="es-toggle-skip" style="cursor:pointer">${set.skipped ? 'Mark not skipped' : 'Mark skipped'}</span>
      <span class="pill pill-line" id="es-delete" style="cursor:pointer;color:var(--clay)">Delete set</span>
    </div>
    <div class="warn-note">Editing this may change the progression nudge for this exercise.</div>
    <button class="btn" id="es-save" style="margin-top:6px">Save changes</button>
  `;

  document.getElementById('es-back').addEventListener('click', () => { resetState(); renderExerciseHistoryScreen(exerciseId, onBack); });
  document.getElementById('es-toggle-skip').addEventListener('click', async () => {
    await updateSet(set.id, { skipped: !set.skipped });
    resetState();
    renderExerciseHistoryScreen(exerciseId, onBack);
  });
  document.getElementById('es-delete').addEventListener('click', async () => {
    if (confirm("Delete this set? This can't be undone.")) {
      await deleteSet(set.id);
      resetState();
      renderExerciseHistoryScreen(exerciseId, onBack);
    }
  });
  document.getElementById('es-save').addEventListener('click', async () => {
    const comment = document.getElementById('es-note').value.trim();
    let fields = {};
    if (exercise.mode === MODES.WEIGHTED) {
      fields = { weight: Number(document.getElementById('es-weight').value) || 0, reps: Number(document.getElementById('es-reps').value) || 0 };
    } else if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
      fields = { rung: document.getElementById('es-rung').value, reps: Number(document.getElementById('es-reps').value) || 0 };
    } else {
      fields = {
        rung: document.getElementById('es-rung').value,
        duration: Number(document.getElementById('es-duration').value) || 0,
        quality: document.getElementById('es-quality').value
      };
    }
    await updateSet(set.id, { comment, done: true, skipped: false, ...fields });
    resetState();
    renderExerciseHistoryScreen(exerciseId, onBack);
  });
}
