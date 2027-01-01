// Single Workout (day) editor — a sub-view nested inside the Program screen.
// Rendered by programs.js when the owner taps a day; not a top-level tab.
import { db, updateWorkout, deleteWorkout } from './db.js';
import { MODES, DEFAULT_REST_MS, escapeHtml, modeLabel, targetText, restText, formatClock, parseNumber } from './util.js';
import { icon, modeIconHtml, confirmSheet } from './ui.js';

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
    <button type="button" class="back-btn" id="w-back">${icon('chevronLeft')}Program</button>
    <div class="field">
      <label class="fl" for="w-name">Day name</label>
      <input type="text" id="w-name" value="${escapeHtml(workout.name)}">
    </div>
    ${workout.exercises.length === 0
      ? '<div class="empty-state">No exercises yet. Add the first one below.</div>'
      : `<div class="card list-card">${workout.exercises.map((item, i) => itemRowHtml(item, i, exerciseById[item.exerciseId], workout.exercises.length)).join('')}</div>`
    }
    <button type="button" class="btn w-add" id="w-add-ex">${icon('plus')}Add exercise</button>
    <button type="button" class="btn-text ex-delete" id="w-delete">Delete this day</button>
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
    const ok = await confirmSheet({
      title: `Delete ${workout.name}?`,
      message: 'The day and its exercise list are removed from your program. Workouts you already logged on it stay in your history. This can\'t be undone.',
      confirmLabel: 'Delete day',
      danger: true
    });
    if (!ok) return;
    await deleteWorkout(workout.id);
    resetSubState();
    onBack();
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
  const rest = restText(item);
  const line = escapeHtml(targetText(item, exercise.mode) + (rest ? ` · ${rest}` : ''));
  return `
    <div class="lrow tap" data-edit-item="${index}" role="button" tabindex="0">
      ${modeIconHtml(exercise.mode)}
      <span class="tt"><span class="a">${escapeHtml(exercise.name)}</span><span class="b">${line}</span></span>
      <span class="row-actions">
        <button type="button" class="more" data-move-up="${index}" aria-label="Move up" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="more" data-move-down="${index}" aria-label="Move down" ${index === total - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="more" data-remove-item="${index}" aria-label="Remove from this day">${icon('close')}</button>
      </span>
    </div>
  `;
}

async function renderPicker(workout, onBack) {
  const all = await db.exercises.orderBy('name').toArray();
  drawPicker(workout, onBack, all);
}

function drawPicker(workout, onBack, all) {
  const filtered = all.filter((ex) => ex.name.toLowerCase().includes(search.toLowerCase()));

  section().innerHTML = `
    <button type="button" class="back-btn" id="p-cancel">${icon('chevronLeft')}${escapeHtml(workout.name)}</button>
    <h1 class="h-title">Add exercise</h1>
    <div class="field"><input type="search" id="p-search" placeholder="Search library" aria-label="Search library" value="${escapeHtml(search)}"></div>
    ${filtered.length === 0
      ? '<div class="empty-state">No exercises match. Add one in the Exercises tab first.</div>'
      : `<div class="card list-card">${filtered.map((ex) => `
          <button type="button" class="lrow tap" data-pick="${ex.id}">
            ${modeIconHtml(ex.mode)}
            <span class="tt"><span class="a">${escapeHtml(ex.name)}</span><span class="b">${modeLabel(ex.mode)}</span></span>
          </button>
        `).join('')}</div>`
    }
  `;

  document.getElementById('p-search').addEventListener('input', (e) => {
    search = e.target.value;
    const cursor = e.target.selectionStart;
    drawPicker(workout, onBack, all);
    const input = document.getElementById('p-search');
    input.focus();
    input.setSelectionRange(cursor, cursor);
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
    <h1 class="h-title">${escapeHtml(exercise.name)}</h1>
    <div class="h-sub">Set the target for this day.</div>
    <div class="field">
      <label class="fl" for="t-sets">Sets</label>
      <input type="text" id="t-sets" inputmode="numeric" value="${targetDraft.sets}">
    </div>
    ${exercise.mode === MODES.WEIGHTED ? `
      <div class="field-row">
        <div class="field"><label class="fl" for="t-reps">Reps</label><input type="text" id="t-reps" inputmode="numeric" value="${targetDraft.reps}"></div>
        <div class="field"><label class="fl" for="t-weight">Weight (kg)</label><input type="text" id="t-weight" inputmode="decimal" value="${targetDraft.weight ?? 0}"></div>
      </div>
      ${rangeFieldHtml()}
    ` : exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? `
      <div class="field">
        <label class="fl" for="t-rung">Target rung</label>
        <select id="t-rung">${exercise.rungs.map((r) => `<option value="${escapeHtml(r)}" ${r === targetDraft.targetRung ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select>
      </div>
      <div class="field"><label class="fl" for="t-reps">Reps</label><input type="text" id="t-reps" inputmode="numeric" value="${targetDraft.targetReps}"></div>
      ${rangeFieldHtml()}
    ` : `
      <div class="field">
        <label class="fl" for="t-rung">Target rung</label>
        <select id="t-rung">${exercise.rungs.map((r) => `<option value="${escapeHtml(r)}" ${r === targetDraft.targetRung ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select>
      </div>
      <div class="field"><label class="fl" for="t-duration">Duration (seconds)</label><input type="text" id="t-duration" inputmode="numeric" value="${targetDraft.targetDuration}"></div>
    `}
    <div class="field">
      <label class="fl" for="t-rest">Rest (seconds)</label>
      <input type="text" id="t-rest" inputmode="numeric" placeholder="Default (${formatClock(DEFAULT_REST_MS / 1000)})" value="${targetDraft.restSeconds ?? ''}">
      <div class="field-hint">Blank = the usual rest. 0 = no rest timer.</div>
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-ghost" id="t-cancel">Cancel</button>
      <button type="button" class="btn" id="t-save">${editingItemIndex === null ? 'Add to day' : 'Save changes'}</button>
    </div>
  `;

  document.getElementById('t-cancel').addEventListener('click', () => {
    subView = 'list';
    renderWorkoutEditor(workout.id, onBack);
  });
  document.getElementById('t-save').addEventListener('click', async () => {
    const sets = wholeNumber('t-sets');
    // Keep labels that came with an imported plan (per hand, note, …).
    const kept = editingItemIndex === null ? {} : workout.exercises[editingItemIndex];
    let item = {
      exerciseId: pickedExerciseId, sets,
      perSide: kept.perSide ?? null, loadNote: kept.loadNote ?? null, note: kept.note ?? null,
      restSeconds: optionalNumber('t-rest'), repsMax: null
    };
    if (exercise.mode === MODES.WEIGHTED) {
      item.reps = wholeNumber('t-reps');
      item.weight = parseNumber(document.getElementById('t-weight').value) || 0;
      item.repsMax = rangeTop(item.reps);
    } else if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
      item.targetRung = document.getElementById('t-rung').value;
      item.targetReps = wholeNumber('t-reps');
      item.repsMax = rangeTop(item.targetReps);
    } else {
      item.targetRung = document.getElementById('t-rung').value;
      item.targetDuration = wholeNumber('t-duration');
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

function rangeFieldHtml() {
  return `
    <div class="field">
      <label class="fl" for="t-reps-max">Top of rep range (optional)</label>
      <input type="text" id="t-reps-max" inputmode="numeric" placeholder="e.g. 10 for 8–10" value="${targetDraft.repsMax ?? ''}">
      <div class="field-hint">On target = every set reaches the top.</div>
    </div>
  `;
}

function wholeNumber(id) {
  const n = parseNumber(document.getElementById(id).value);
  return Math.max(1, Math.round(n ?? 0) || 1);
}

function optionalNumber(id) {
  const n = parseNumber(document.getElementById(id)?.value);
  if (n === null) return null;
  const whole = Math.round(n);
  return whole >= 0 ? whole : null;
}

function rangeTop(bottom) {
  const top = optionalNumber('t-reps-max');
  return top && top > bottom ? top : null;
}
