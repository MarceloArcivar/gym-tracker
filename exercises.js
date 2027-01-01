// Exercise library screen: list, filter/search, exercise detail (history),
// add/edit form (delete lives here, with a usage guard).
import { db, createExercise, updateExercise, changeExerciseMode, changeExerciseLevels, deleteExercise, getExerciseUsage } from './db.js';
import { listLadderPresets, saveLadderPreset } from './presets.js';
import { renderExerciseHistoryScreen, resetExerciseHistory } from './exercise-history.js';
import { MUSCLES, MODES, WEIGHT_INCREMENTS, escapeHtml, modeLabel, plural, isUntagged, searchMatch } from './util.js';
import { icon, modeIconHtml, confirmSheet, noticeSheet } from './ui.js';
import { listMissingStarterExercises, addMissingStarterExercises } from './starter-exercises.js';

const section = () => document.getElementById('screen-exercises');

// ---- module-scoped UI state ----
let view = 'list'; // 'list' | 'form' | 'history'
let filterMode = 'all';
let searchQuery = '';
let editingId = null; // exercise id being edited, or null for "new"
let formMode = MODES.WEIGHTED;
let formRungs = [];
let formName = '';
let formMuscle = ''; // '' = "Pick muscle"
let blockedMessage = null; // set when a delete is blocked; shown once, then cleared
let historyExerciseId = null;
let formReturnsTo = 'list'; // 'list' | 'history' — where Cancel/Save go back to
let historyReturn = null; // { label, onBack } when history was opened from another tab (Progress)
let addingCommon = false;
let library = [];

export function openExerciseHistory(exerciseId, { backLabel, onBack }) {
  view = 'history';
  historyExerciseId = exerciseId;
  editingId = null;
  historyReturn = { label: backLabel, onBack };
  resetExerciseHistory();
}

export async function renderExercisesScreen(opts = {}) {
  if (opts.fromTab && historyReturn) {
    historyReturn = null;
    view = 'list';
    historyExerciseId = null;
  }
  if (view === 'form') {
    await renderForm();
  } else if (view === 'history') {
    await renderExerciseHistoryScreen(historyExerciseId, () => {
      const ret = historyReturn;
      historyReturn = null;
      view = 'list';
      historyExerciseId = null;
      if (ret) ret.onBack();
      else renderList();
    }, (id) => openForm(id, 'history'), historyReturn?.label);
  } else {
    await renderList();
  }
}

// ---------- List view ----------

async function renderList() {
  library = await db.exercises.orderBy('name').toArray();
  drawList();
}

function drawList() {
  const all = library;
  const filtered = all.filter((ex) => filterMode === 'all' || ex.mode === filterMode)
    .map((ex) => ({ ex, match: searchMatch(ex, searchQuery) }))
    .filter(({ match }) => match);

  section().innerHTML = `
    <h1 class="h-title">Exercises</h1>
    <div class="h-sub">${plural(all.length, 'exercise')} in your library · tap one for its history</div>
    <div class="field">
      <input type="search" id="ex-search" placeholder="Search library" aria-label="Search library" value="${escapeHtml(searchQuery)}">
    </div>
    <div class="chips filter-chips">
      <button type="button" class="chip ${filterMode === 'all' ? 'on' : ''}" data-filter="all">All</button>
      <button type="button" class="chip ${filterMode === MODES.WEIGHTED ? 'on' : ''}" data-filter="${MODES.WEIGHTED}">Weighted</button>
      <button type="button" class="chip ${filterMode === MODES.BODYWEIGHT_PROGRESSION ? 'on' : ''}" data-filter="${MODES.BODYWEIGHT_PROGRESSION}">Ladder</button>
      <button type="button" class="chip ${filterMode === MODES.SKILL_HOLD ? 'on' : ''}" data-filter="${MODES.SKILL_HOLD}">Skill-hold</button>
    </div>
    ${blockedMessage ? `<div class="warn-note">${escapeHtml(blockedMessage)}</div>` : ''}
    ${filtered.length === 0
      ? '<div class="empty-state">No exercises match.</div>'
      : `<div class="card list-card" id="ex-list">${filtered.map(({ ex, match }) => exerciseRowHtml(ex, match.level)).join('')}</div>`
    }
    <button type="button" class="btn ex-new" id="ex-new">${icon('plus')}New exercise</button>
    <button type="button" class="btn btn-soft" id="ex-add-common">Add common exercises</button>
  `;

  blockedMessage = null;

  document.getElementById('ex-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    const cursorPos = e.target.selectionStart;
    drawList();
    const input = document.getElementById('ex-search');
    input.focus();
    input.setSelectionRange(cursorPos, cursorPos);
  });
  section().querySelectorAll('[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      filterMode = chip.dataset.filter;
      renderList();
    });
  });
  section().querySelectorAll('[data-history-id]').forEach((row) => {
    row.addEventListener('click', () => {
      historyExerciseId = row.dataset.historyId;
      historyReturn = null;
      view = 'history';
      renderExercisesScreen();
    });
  });
  const newName = filtered.length === 0 ? searchQuery.trim() : '';
  document.getElementById('ex-new').addEventListener('click', () => openForm(null, 'list', newName));
  document.getElementById('ex-add-common').addEventListener('click', handleAddCommon);
}

const NOTHING_TO_ADD = {
  title: 'Nothing to add',
  message: 'Your library already has every common exercise. Nothing was changed.'
};

async function handleAddCommon() {
  if (addingCommon) return;
  addingCommon = true;
  try {
    let missing;
    try {
      missing = await listMissingStarterExercises();
    } catch (err) {
      console.error(err);
      await noticeSheet({ title: 'Couldn\'t check your library', message: 'Nothing was changed. Please try again.' });
      return;
    }
    if (missing.length === 0) {
      await noticeSheet(NOTHING_TO_ADD);
      return;
    }
    const n = missing.length;
    const names = missing.map((s) => s.name);
    const nameText = n <= 10 ? names.join(', ') : `${names.slice(0, 8).join(', ')} and ${n - 8} more`;
    const ok = await confirmSheet({
      title: `Add ${plural(n, 'common exercise')}?`,
      message: `${nameText}. Exercises you already have are skipped (capitals and punctuation don't matter, but a different spelling counts as new). Nothing you already have is changed, and your workouts and history aren't touched.`,
      confirmLabel: `Add ${plural(n, 'exercise')}`,
      cancelLabel: 'Cancel'
    });
    if (!ok) return;
    let added;
    try {
      added = await addMissingStarterExercises();
    } catch (err) {
      console.error(err);
      await noticeSheet({ title: 'Couldn\'t add the exercises', message: 'Nothing was added. Your library is exactly as it was. Please try again.' });
      return;
    }
    await renderList();
    if (added === 0) {
      await noticeSheet(NOTHING_TO_ADD);
    } else {
      await noticeSheet({ title: `Added ${plural(added, 'exercise')}`, message: 'They\'re in your library now, ready to add to a day. Nothing else was changed.' });
    }
  } finally {
    addingCommon = false;
  }
}

function exerciseRowHtml(ex, matchedLevel = null) {
  const sub = ex.mode === MODES.WEIGHTED
    ? (isUntagged(ex) ? 'Weighted' : `Weighted · ${escapeHtml(ex.muscles[0])}`)
    : matchedLevel
      ? `${modeLabel(ex.mode)} · Level: ${escapeHtml(matchedLevel)}`
      : `${modeLabel(ex.mode)} · ${escapeHtml((ex.rungs || []).join(' → '))}`;
  return `
    <button type="button" class="lrow tap" data-history-id="${ex.id}">
      ${modeIconHtml(ex.mode)}
      <span class="tt"><span class="a">${escapeHtml(ex.name)}</span><span class="b">${sub}</span></span>
      <span class="more">${icon('chevronRight')}</span>
    </button>
  `;
}

async function handleDelete(id) {
  const ex = await db.exercises.get(id);
  const usage = await getExerciseUsage(id);
  if (usage.usedInWorkouts.length === 0 && usage.setCount === 0) {
    const ok = await confirmSheet({
      title: `Delete ${ex.name}?`,
      message: 'It has never been logged and isn\'t in any day, so nothing else is affected. This can\'t be undone.',
      confirmLabel: 'Delete exercise',
      danger: true
    });
    if (!ok) return;
  }
  try {
    await deleteExercise(id);
    view = 'list';
    editingId = null;
    historyExerciseId = null;
    historyReturn = null;
    renderList();
  } catch {
    const { usedInWorkouts, setCount } = await getExerciseUsage(id);
    const parts = [];
    if (usedInWorkouts.length > 0) {
      parts.push(`is used in ${usedInWorkouts.length} workout day${usedInWorkouts.length > 1 ? 's' : ''} (${usedInWorkouts.map((w) => w.name).join(', ')})`);
    }
    if (setCount > 0) {
      parts.push('has been in a workout');
    }
    blockedMessage = `Can't delete — this exercise ${parts.join(' and ')}.${usedInWorkouts.length > 0 ? ' Remove it from those days first.' : ''}`;
    renderForm();
  }
}

// ---------- Form view (add / edit) ----------

async function openForm(id, returnTo = 'list', newName = '') {
  editingId = id;
  formReturnsTo = returnTo;
  if (id) {
    const ex = await db.exercises.get(id);
    formMode = ex.mode;
    formRungs = (ex.rungs || []).map((r) => ({ name: r, from: r }));
    formName = ex.name;
    formMuscle = isUntagged(ex) ? '' : ex.muscles[0];
  } else {
    formMode = MODES.WEIGHTED;
    formRungs = [];
    formName = newName;
    formMuscle = '';
  }
  view = 'form';
  renderForm();
}

function leaveForm() {
  view = formReturnsTo === 'history' && editingId ? 'history' : 'list';
  if (view === 'history') historyExerciseId = editingId;
  editingId = null;
  renderExercisesScreen();
}

async function renderForm() {
  const existing = editingId ? await db.exercises.get(editingId) : null;
  const presets = await listLadderPresets();
  // Changing mode would leave past sets unreadable (a weighted set has no rung), so lock it once logged.
  const setCount = existing ? (await getExerciseUsage(existing.id)).setCount : 0;
  const modeLocked = setCount > 0;
  const pickMuscle = !existing || isUntagged(existing);
  const modeChip = (mode, label) => `<button type="button" class="chip ${formMode === mode ? 'on' : ''}" data-mode="${mode}" ${modeLocked && formMode !== mode ? 'disabled' : ''}>${label}</button>`;

  section().innerHTML = `
    <button type="button" class="back-btn" id="f-back">${icon('chevronLeft')}${formReturnsTo === 'history' && existing ? escapeHtml(existing.name) : 'Exercises'}</button>
    <h1 class="h-title">${existing ? 'Edit exercise' : 'New exercise'}</h1>
    <div class="field">
      <label class="fl" for="f-name">Name</label>
      <input type="text" id="f-name" value="${escapeHtml(formName)}" placeholder="e.g. Weighted Pull-up">
    </div>
    <div class="eyebrow ctl-label">Mode</div>
    <div class="chips mode-chips">
      ${modeChip(MODES.WEIGHTED, 'Weighted')}
      ${modeChip(MODES.BODYWEIGHT_PROGRESSION, 'Bodyweight ladder')}
      ${modeChip(MODES.SKILL_HOLD, 'Skill-hold')}
    </div>
    ${modeLocked ? `<div class="note mode-lock-note">Mode is locked because this exercise has been in a workout.</div>` : ''}
    <div class="field">
      <label class="fl" for="f-muscle">Primary muscle</label>
      <select id="f-muscle">
        ${pickMuscle ? `<option value="" ${formMuscle === '' ? 'selected' : ''}>Pick muscle</option>` : ''}
        ${MUSCLES.map((m) => `<option value="${m}" ${formMuscle === m ? 'selected' : ''}>${m}</option>`).join('')}
      </select>
    </div>
    ${formMode === MODES.WEIGHTED ? weightedFieldsHtml(existing) : ladderFieldsHtml(presets)}
    ${existing ? `<div class="note">${formMode !== MODES.WEIGHTED && formMode === existing.mode
      ? 'Renaming a level also renames it in your days and past workouts. Nothing else about past sets changes.'
      : 'Editing this won\'t change any past logged sets.'}</div>` : ''}
    ${blockedMessage ? `<div class="warn-note">${escapeHtml(blockedMessage)}</div>` : ''}
    <div class="btn-row">
      <button type="button" class="btn btn-ghost" id="f-cancel">Cancel</button>
      <button type="button" class="btn" id="f-save">Save exercise</button>
    </div>
    ${existing ? '<button type="button" class="btn-text ex-delete" id="f-delete">Delete exercise</button>' : ''}
  `;
  blockedMessage = null;

  document.getElementById('f-name').addEventListener('input', (e) => { formName = e.target.value; });
  document.getElementById('f-muscle').addEventListener('change', (e) => { formMuscle = e.target.value; });
  document.getElementById('f-back').addEventListener('click', leaveForm);
  document.getElementById('f-cancel').addEventListener('click', leaveForm);
  const deleteBtn = document.getElementById('f-delete');
  if (deleteBtn) deleteBtn.addEventListener('click', () => handleDelete(existing.id));
  section().querySelectorAll('[data-mode]').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (chip.disabled) return;
      formMode = chip.dataset.mode;
      renderForm();
    });
  });
  document.getElementById('f-save').addEventListener('click', () => handleSave(existing));

  if (formMode !== MODES.WEIGHTED) {
    wireLadderEditor(presets);
  }
}

function weightedFieldsHtml(existing) {
  const inc = existing?.increment ?? WEIGHT_INCREMENTS[3];
  return `
    <div class="field">
      <label class="fl" for="f-increment">Weight increment</label>
      <select id="f-increment">
        ${WEIGHT_INCREMENTS.map((v) => `<option value="${v}" ${v === inc ? 'selected' : ''}>${v} kg</option>`).join('')}
      </select>
    </div>
  `;
}

function ladderFieldsHtml(presets) {
  return `
    <div class="field">
      <label class="fl">Levels (easiest → hardest)</label>
      <div id="f-rung-list">${formRungs.map((r, i) => rungRowHtml(r, i)).join('')}</div>
      <button type="button" class="btn btn-soft btn-small add-rung" id="f-add-rung">${icon('plus')}Add level</button>
    </div>
    ${presets.length > 0 ? `
      <div class="field">
        <label class="fl">Or load a preset</label>
        <select id="f-preset-select">
          <option value="">Choose a preset…</option>
          ${presets.map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${p.rungs.length} levels)</option>`).join('')}
        </select>
      </div>
    ` : ''}
    ${formRungs.length > 0 ? `
      <div class="field">
        <label class="fl">Save this ladder as a preset</label>
        <div class="inline-input">
          <input type="text" id="f-preset-name" placeholder="Preset name">
          <button type="button" class="btn btn-soft btn-small" id="f-save-preset">Save</button>
        </div>
      </div>
    ` : ''}
  `;
}

function rungRowHtml(rung, index) {
  return `
    <div class="inline-input rung-row" data-rung-row="${index}">
      <input type="text" value="${escapeHtml(rung.name)}" data-rung-input="${index}" placeholder="Level name" aria-label="Level ${index + 1}">
      <button type="button" class="icon-btn" data-remove-rung="${index}" aria-label="Remove level">${icon('close')}</button>
    </div>
  `;
}

function wireLadderEditor(presets) {
  section().querySelectorAll('[data-rung-input]').forEach((input) => {
    input.addEventListener('input', (e) => {
      formRungs[Number(e.target.dataset.rungInput)].name = e.target.value;
    });
  });
  section().querySelectorAll('[data-remove-rung]').forEach((btn) => {
    btn.addEventListener('click', () => {
      formRungs.splice(Number(btn.dataset.removeRung), 1);
      renderForm();
    });
  });
  document.getElementById('f-add-rung').addEventListener('click', () => {
    formRungs.push({ name: '', from: null });
    renderForm();
  });
  const presetSelect = document.getElementById('f-preset-select');
  if (presetSelect) {
    presetSelect.addEventListener('change', (e) => {
      const preset = presets.find((p) => p.id === e.target.value);
      if (preset) {
        formRungs = preset.rungs.map((r) => ({ name: r, from: null }));
        renderForm();
      }
    });
  }
  const savePresetBtn = document.getElementById('f-save-preset');
  if (savePresetBtn) {
    savePresetBtn.addEventListener('click', async () => {
      const name = document.getElementById('f-preset-name').value.trim();
      const rungs = formRungs.map((r) => r.name.trim()).filter(Boolean);
      if (name && rungs.length > 0) {
        await saveLadderPreset(name, rungs);
        renderForm();
      }
    });
  }
}

async function handleSave(existing) {
  const name = document.getElementById('f-name').value.trim();
  if (!name) return;
  const muscle = document.getElementById('f-muscle').value;

  const data = { name, mode: formMode, muscles: muscle ? [muscle] : [] };
  if (formMode === MODES.WEIGHTED) {
    data.increment = Number(document.getElementById('f-increment').value);
  } else {
    data.rungs = formRungs.map((r) => r.name.trim()).filter(Boolean);
    if (data.rungs.length === 0) return;
    const dup = firstDuplicateLevel(data.rungs);
    if (dup) {
      await noticeSheet({
        title: 'Two levels have the same name',
        message: `${dup} is in the ladder more than once. Give each level its own name, then tap Save exercise again. Nothing was saved.`
      });
      return;
    }
  }

  if (existing && formMode !== existing.mode) {
    await saveModeChange(existing, data);
    return;
  }
  if (existing && formMode !== MODES.WEIGHTED) {
    const changes = levelChanges(existing.rungs || [], formRungs, data.rungs);
    if (changes.renamed.size > 0 || changes.removed.length > 0) {
      await saveLevelChange(existing, data, changes);
      return;
    }
  }
  if (existing) {
    await updateExercise(existing.id, data);
  } else {
    await createExercise(data);
  }
  leaveForm();
}

const SAVE_FAILED = {
  title: 'Couldn\'t save the exercise',
  message: 'Nothing was changed. The exercise and its days are exactly as they were. Please try again.'
};

// After Cancel or a failure the form is left as it is (no redraw), so the
// Weight increment pick, which isn't kept in a module let, survives.
async function saveModeChange(existing, data) {
  try {
    const [{ usedInWorkouts }, programs] = await Promise.all([getExerciseUsage(existing.id), db.programs.toArray()]);
    if (usedInWorkouts.length > 0) {
      const ok = await confirmSheet(modeChangeConfirm(existing, data, usedInWorkouts, programs));
      if (!ok) return;
      await changeExerciseMode(existing.id, data);
    } else {
      await updateExercise(existing.id, data);
    }
  } catch (err) {
    console.error(err);
    await noticeSheet(SAVE_FAILED);
    return;
  }
  leaveForm();
}

function firstDuplicateLevel(names) {
  const keys = names.map((n) => n.toLowerCase());
  const i = keys.findIndex((k, idx) => keys.indexOf(k, idx + 1) !== -1);
  return i === -1 ? null : names[i];
}

// Kept: an old name still in some box. Renamed: otherwise, the box that opened
// with it has a name that isn't another old level (that would merge two
// levels). Removed: anything else (a blank box counts).
function levelChanges(oldRungs, boxes, newRungs) {
  const names = new Set(boxes.map((b) => b.name.trim()).filter(Boolean));
  const oldKeys = new Set(oldRungs.map((r) => r.toLowerCase()));
  const renamed = new Map();
  const removed = [];
  for (const old of oldRungs) {
    if (names.has(old)) continue;
    const box = boxes.find((b) => b.from === old && b.name.trim());
    const key = box ? box.name.trim().toLowerCase() : null;
    if (box && (!oldKeys.has(key) || key === old.toLowerCase())) renamed.set(old, box.name.trim());
    else removed.push(old);
  }
  const moved = new Map();
  const easiest = new Set();
  for (const old of removed) {
    let fallback;
    for (let i = oldRungs.indexOf(old) - 1; i >= 0 && fallback === undefined; i--) {
      const lower = oldRungs[i];
      if (names.has(lower)) fallback = lower;
      else if (renamed.has(lower)) fallback = renamed.get(lower);
    }
    if (fallback === undefined) {
      easiest.add(old);
      fallback = newRungs[0];
    }
    moved.set(old, fallback);
  }
  const addsNew = boxes.some((b) => b.from === null && b.name.trim() && !oldRungs.includes(b.name.trim()));
  return { renamed, removed, moved, easiest, addsNew };
}

async function saveLevelChange(existing, data, { renamed, removed, moved, easiest, addsNew }) {
  try {
    const [{ usedInWorkouts }, programs] = await Promise.all([getExerciseUsage(existing.id), db.programs.toArray()]);
    const targeted = removed
      .map((level) => ({
        level,
        days: usedInWorkouts.filter((w) => w.exercises.some((it) => it.exerciseId === existing.id && it.targetRung === level))
      }))
      .filter((r) => r.days.length > 0);
    if (targeted.length > 0) {
      const ok = await confirmSheet(levelRemoveConfirm(data, removed, targeted, moved, easiest, addsNew, renamed.size > 0, programs));
      if (!ok) return;
    }
    await changeExerciseLevels(existing.id, data, { renamed, moved });
  } catch (err) {
    console.error(err);
    await noticeSheet(SAVE_FAILED);
    return;
  }
  leaveForm();
}

function levelRemoveConfirm(data, removed, targeted, moved, easiest, addsNew, hasRename, programs) {
  const sentences = targeted.map(({ level, days }) => {
    const labels = orderedDayLabels(days, programs);
    const end = easiest.has(level) ? ', the easiest level left.' : '.';
    return labels.length === 1
      ? `${labels[0]} targets ${level}, so it moves to ${moved.get(level)}${end}`
      : `${dayListText(labels)} target ${level}, so they move to ${moved.get(level)}${end}`;
  });
  sentences.push('The number of sets, the reps or seconds, any rep range, the rest time and any note stay as they are.');
  if (addsNew) sentences.push('To rename a level instead, keep its box and type the new name over the old one.');
  sentences.push('You can change a day\'s level afterwards by tapping the day in the Program tab.');
  sentences.push('Past workouts still show removed levels as they were logged.');
  if (hasRename) sentences.push('Renamed levels get their new name in past workouts too.');
  const one = removed.length === 1;
  return {
    title: one ? `Remove ${removed[0]} from ${data.name}?` : `Remove ${removed.length} levels from ${data.name}?`,
    message: sentences.join(' '),
    confirmLabel: one ? 'Remove level' : 'Remove levels',
    cancelLabel: 'Cancel'
  };
}

function orderedDayLabels(workouts, programs) {
  const active = programs.find((p) => p.isActive);
  const others = programs
    .filter((p) => p !== active)
    .sort((a, b) => (b.startedAt || '').localeCompare(a.startedAt || '') || (b.modifiedAt || 0) - (a.modifiedAt || 0));
  const ordered = active ? [active, ...others] : others;
  const rank = new Map(ordered.map((p, i) => [p.id, i]));
  const byId = new Map(programs.map((p) => [p.id, p]));
  const days = [...workouts].sort((a, b) =>
    (rank.get(a.programId) ?? ordered.length) - (rank.get(b.programId) ?? ordered.length) || a.order - b.order
  );
  return days.map((w) => {
    const p = byId.get(w.programId);
    return p && !p.isActive ? `${w.name} (${p.name})` : w.name;
  });
}

function modeChangeConfirm(existing, data, workouts, programs) {
  const labels = orderedDayLabels(workouts, programs);
  const n = labels.length;
  const items = workouts.flatMap((w) => w.exercises.filter((it) => it.exerciseId === existing.id));
  const hasCleared = items.some((it) => it.repsMax || it.loadNote);
  const start = data.mode === MODES.WEIGHTED
    ? '8 reps, no weight'
    : data.mode === MODES.BODYWEIGHT_PROGRESSION
      ? `5 reps at ${data.rungs[0]}`
      : `20-second holds at ${data.rungs[0]}`;
  const sentences = [
    n === 1 ? `${data.name} is planned in ${labels[0]}.` : `${data.name} is planned in ${n} days: ${dayListText(labels)}.`,
    `Changing it from ${modeLabel(existing.mode)} to ${modeLabel(data.mode)} gives it a new starting target in ${n === 1 ? 'that day' : 'each of those days'}: ${start}.`,
    'The number of sets, the rest time and any note stay as they are.'
  ];
  if (hasCleared) sentences.push('Any rep range (like 8–12) or weight label (like "per hand") is cleared.');
  sentences.push('You can adjust it afterwards by tapping the day in the Program tab.', 'Past workouts aren\'t changed.');
  return {
    title: `Change ${data.name} to ${modeLabel(data.mode)}?`,
    message: sentences.join(' '),
    confirmLabel: 'Change mode',
    cancelLabel: 'Cancel'
  };
}

function dayListText(labels) {
  if (labels.length > 6) return `${labels.slice(0, 5).join(', ')} and ${labels.length - 5} more`;
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}
