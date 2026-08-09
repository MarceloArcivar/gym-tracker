// Single Workout (day) editor — a sub-view nested inside the Program screen.
// Rendered by programs.js when the owner taps a day; not a top-level tab.
import { db, updateWorkout, deleteWorkout } from './db.js';
import { MODES, escapeHtml, modeLabel } from './util.js';

const section = () => document.getElementById('screen-program');

let subView = 'list'; // 'list' | 'pick' | 'targets'
let search = '';
let pickedExerciseId = null;
let editingItemIndex = null; // null = adding a new item; else index into workout.exercises
let targetDraft = {};

export async function renderWorkoutEditor(workoutId, onBack) {
  const workout = await db.workouts.get(workoutId);
  if (!workout) { onBack(); return; }

  if (subView === 'pick') {
    await renderPicker(workout, onBack);
  } else if (subView === 'targets') {
    await renderTargetForm(workout, onBack);
  } else {
    await renderList(workout, onBack);
  }
}

function resetSubState() {
  subView = 'list';
  search = '';
  pickedExerciseId = null;
  editingItemIndex = null;
  targetDraft = {};
}

async function renderList(workout, onBack) {
  const exerciseIds = workout.exercises.map((it) => it.exerciseId);
  const exercises = await db.exercises.bulkGet(exerciseIds);
  const exerciseById = Object.fromEntries(exercises.filter(Boolean).map((e) => [e.id, e]));

  section().innerHTML = `
    <button class="btn-ghost btn btn-small" id="w-back" style="width:auto;margin-bottom:12px">‹ Back to Program</button>
    <div class="field">
      <label class="fl">Day name</label>
      <input type="text" id="w-name" value="${escapeHtml(workout.name)}">
    </div>
    ${workout.exercises.length === 0
      ? '<div class="empty-state">No exercises yet. Add the first one below.</div>'
      : `<div class="card" style="padding:6px 16px">${workout.exercises.map((item, i) => itemRowHtml(item, i, exerciseById[item.exerciseId], workout.exercises.length)).join('')}</div>`
    }
    <button class="btn" id="w-add-ex" style="margin-top:14px">+ Add exercise</button>
    <button class="btn btn-ghost" id="w-delete" style="margin-top:10px;border-color:var(--clay);color:var(--clay)">Delete this day</button>
  `;

  document.getElementById('w-back').addEventListener('click', () => { resetSubState(); onBack(); });
  document.getElementById('w-name').addEventListener('change', async (e) => {
    await updateWorkout(workout.id, { name: e.target.value.trim() || workout.name });
    renderWorkoutEditor(workout.id, onBack);
  });
  document.getElementById('w-add-ex').addEventListener('click', () => {
    subView = 'pick';
    editingItemIndex = null;
    renderWorkoutEditor(workout.id, onBack);
  });
  document.getElementById('w-delete').addEventListener('click', async () => {
    if (confirm(`Delete "${workout.name}"? This can't be undone.`)) {
      await deleteWorkout(workout.id);
      resetSubState();
      onBack();
    }
  });
  section().querySelectorAll('[data-edit-item]').forEach((row) => {
    row.addEventListener('click', () => {
      editingItemIndex = Number(row.dataset.editItem);
      const item = workout.exercises[editingItemIndex];
      pickedExerciseId = item.exerciseId;
      targetDraft = { ...item };
      subView = 'targets';
      renderWorkoutEditor(workout.id, onBack);
    });
  });
  section().querySelectorAll('[data-remove-item]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.removeItem);
      const nextExercises = workout.exercises.filter((_, i) => i !== idx)
        .map((it, i) => ({ ...it, order: i }));
      await updateWorkout(workout.id, { exercises: nextExercises });
      renderWorkoutEditor(workout.id, onBack);
    });
  });
  section().querySelectorAll('[data-move-up]').forEach((btn) => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); moveItem(workout, Number(btn.dataset.moveUp), -1, onBack); });
  });
  section().querySelectorAll('[data-move-down]').forEach((btn) => {
    btn.addEventListener('click', (e) => { e.stopPropagation(); moveItem(workout, Number(btn.dataset.moveDown), 1, onBack); });
  });
}

async function moveItem(workout, index, delta, onBack) {
  const target = index + delta;
  if (target < 0 || target >= workout.exercises.length) return;
  const next = workout.exercises.slice();
  [next[index], next[target]] = [next[target], next[index]];
  await updateWorkout(workout.id, { exercises: next.map((it, i) => ({ ...it, order: i })) });
  renderWorkoutEditor(workout.id, onBack);
}

function itemRowHtml(item, index, exercise, total) {
  if (!exercise) return '';
  const targetText = exercise.mode === MODES.WEIGHTED
    ? `${item.sets} × ${item.reps} @ ${item.weight} kg`
    : exercise.mode === MODES.BODYWEIGHT_PROGRESSION
      ? `${item.sets} × ${item.targetReps} @ ${escapeHtml(item.targetRung)}`
      : `${item.sets} × ${item.targetDuration}s @ ${escapeHtml(item.targetRung)}`;
  return `
    <div class="lrow" data-edit-item="${index}" style="cursor:pointer">
      <div class="tt"><div class="a">${escapeHtml(exercise.name)}</div><div class="b">${targetText}</div></div>
      <div style="display:flex;gap:2px;flex-shrink:0">
        <button class="more" data-move-up="${index}" title="Move up" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button class="more" data-move-down="${index}" title="Move down" ${index === total - 1 ? 'disabled' : ''}>↓</button>
        <button class="more" data-remove-item="${index}" title="Remove">✕</button>
      </div>
    </div>
  `;
}

async function renderPicker(workout, onBack) {
  const all = await db.exercises.orderBy('name').toArray();
  const filtered = all.filter((ex) => ex.name.toLowerCase().includes(search.toLowerCase()));

  section().innerHTML = `
    <div class="ex-head"><span class="n">Add exercise</span></div>
    <div class="field"><input type="text" id="p-search" placeholder="Search library" value="${escapeHtml(search)}"></div>
    ${filtered.length === 0
      ? '<div class="empty-state">No exercises match. Add one in the Exercises tab first.</div>'
      : `<div class="card" style="padding:6px 16px">${filtered.map((ex) => `
          <div class="lrow" data-pick="${ex.id}" style="cursor:pointer">
            <div class="tt"><div class="a">${escapeHtml(ex.name)}</div><div class="b">${modeLabel(ex.mode)}</div></div>
          </div>
        `).join('')}</div>`
    }
    <button class="btn btn-ghost" id="p-cancel" style="margin-top:14px">Cancel</button>
  `;

  document.getElementById('p-search').addEventListener('input', (e) => {
    search = e.target.value;
    renderWorkoutEditor(workout.id, onBack);
  });
  document.getElementById('p-cancel').addEventListener('click', () => {
    subView = 'list';
    renderWorkoutEditor(workout.id, onBack);
  });
  section().querySelectorAll('[data-pick]').forEach((row) => {
    row.addEventListener('click', () => {
      pickedExerciseId = row.dataset.pick;
      const ex = all.find((e) => e.id === pickedExerciseId);
      targetDraft = ex.mode === MODES.WEIGHTED
        ? { sets: 3, reps: 8, weight: 0 }
        : ex.mode === MODES.BODYWEIGHT_PROGRESSION
          ? { sets: 3, targetReps: 5, targetRung: ex.rungs[0] }
          : { sets: 3, targetDuration: 20, targetRung: ex.rungs[0] };
      subView = 'targets';
      renderWorkoutEditor(workout.id, onBack);
    });
  });
}

async function renderTargetForm(workout, onBack) {
  const exercise = await db.exercises.get(pickedExerciseId);

  section().innerHTML = `
    <div class="ex-head"><span class="n">${escapeHtml(exercise.name)}</span></div>
    <div class="h-sub">Set the target for this day.</div>
    <div class="field">
      <label class="fl">Sets</label>
      <input type="number" id="t-sets" min="1" inputmode="numeric" value="${targetDraft.sets}">
    </div>
    ${exercise.mode === MODES.WEIGHTED ? `
      <div class="field-row">
        <div class="field"><label class="fl">Reps</label><input type="number" id="t-reps" min="1" inputmode="numeric" value="${targetDraft.reps}"></div>
        <div class="field"><label class="fl">Weight (kg)</label><input type="number" id="t-weight" min="0" step="0.5" inputmode="decimal" value="${targetDraft.weight}"></div>
      </div>
    ` : exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? `
      <div class="field">
        <label class="fl">Target rung</label>
        <select id="t-rung">${exercise.rungs.map((r) => `<option value="${escapeHtml(r)}" ${r === targetDraft.targetRung ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select>
      </div>
      <div class="field"><label class="fl">Reps</label><input type="number" id="t-reps" min="1" inputmode="numeric" value="${targetDraft.targetReps}"></div>
    ` : `
      <div class="field">
        <label class="fl">Target rung</label>
        <select id="t-rung">${exercise.rungs.map((r) => `<option value="${escapeHtml(r)}" ${r === targetDraft.targetRung ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select>
      </div>
      <div class="field"><label class="fl">Duration (seconds)</label><input type="number" id="t-duration" min="1" inputmode="numeric" value="${targetDraft.targetDuration}"></div>
    `}
    <div class="btn-row">
      <button class="btn btn-ghost" id="t-cancel">Cancel</button>
      <button class="btn" id="t-save">${editingItemIndex === null ? 'Add to day' : 'Save changes'}</button>
    </div>
  `;

  document.getElementById('t-cancel').addEventListener('click', () => {
    subView = 'list';
    renderWorkoutEditor(workout.id, onBack);
  });
  document.getElementById('t-save').addEventListener('click', async () => {
    const sets = Number(document.getElementById('t-sets').value) || 1;
    let item = { exerciseId: pickedExerciseId, sets };
    if (exercise.mode === MODES.WEIGHTED) {
      item.reps = Number(document.getElementById('t-reps').value) || 1;
      item.weight = Number(document.getElementById('t-weight').value) || 0;
    } else if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
      item.targetRung = document.getElementById('t-rung').value;
      item.targetReps = Number(document.getElementById('t-reps').value) || 1;
    } else {
      item.targetRung = document.getElementById('t-rung').value;
      item.targetDuration = Number(document.getElementById('t-duration').value) || 1;
    }

    let nextExercises;
    if (editingItemIndex === null) {
      item.order = workout.exercises.length;
      nextExercises = [...workout.exercises, item];
    } else {
      nextExercises = workout.exercises.map((it, i) => (i === editingItemIndex ? { ...item, order: it.order } : it));
    }
    await updateWorkout(workout.id, { exercises: nextExercises });
    resetSubState();
    renderWorkoutEditor(workout.id, onBack);
  });
}
