// Exercise library screen: list, filter/search, add/edit form, delete with usage guard.
import { db, createExercise, updateExercise, deleteExercise, getExerciseUsage } from './db.js';
import { listLadderPresets, saveLadderPreset } from './presets.js';
import { renderExerciseHistoryScreen } from './exercise-history.js';
import { MUSCLES, MODES, WEIGHT_INCREMENTS, escapeHtml, modeLabel } from './util.js';

const section = () => document.getElementById('screen-exercises');

// ---- module-scoped UI state ----
let view = 'list'; // 'list' | 'form' | 'history'
let filterMode = 'all';
let searchQuery = '';
let editingId = null; // exercise id being edited, or null for "new"
let formMode = MODES.WEIGHTED;
let formRungs = [];
let blockedMessage = null; // set when a delete is blocked; shown once, then cleared
let historyExerciseId = null;

export async function renderExercisesScreen() {
  if (view === 'form') {
    await renderForm();
  } else if (view === 'history') {
    await renderExerciseHistoryScreen(historyExerciseId, () => {
      view = 'list';
      historyExerciseId = null;
      renderList();
    });
  } else {
    await renderList();
  }
}

// ---------- List view ----------

async function renderList() {
  const all = await db.exercises.orderBy('name').toArray();
  const filtered = all.filter((ex) => {
    const matchesMode = filterMode === 'all' || ex.mode === filterMode;
    const matchesSearch = ex.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesMode && matchesSearch;
  });

  section().innerHTML = `
    <div class="ex-head"><span class="n">Exercises</span></div>
    <div class="field" style="margin-top:10px">
      <input type="text" id="ex-search" placeholder="Search library" value="${escapeHtml(searchQuery)}">
    </div>
    <div class="chips" style="margin-bottom:12px">
      <span class="chip ${filterMode === 'all' ? 'on' : ''}" data-filter="all">All</span>
      <span class="chip ${filterMode === MODES.WEIGHTED ? 'on' : ''}" data-filter="${MODES.WEIGHTED}">Weighted</span>
      <span class="chip ${filterMode === MODES.BODYWEIGHT_PROGRESSION ? 'on' : ''}" data-filter="${MODES.BODYWEIGHT_PROGRESSION}">Progression</span>
      <span class="chip ${filterMode === MODES.SKILL_HOLD ? 'on' : ''}" data-filter="${MODES.SKILL_HOLD}">Skill</span>
    </div>
    ${blockedMessage ? `<div class="warn-note">${escapeHtml(blockedMessage)}</div>` : ''}
    ${filtered.length === 0
      ? '<div class="empty-state">No exercises yet. Add your first one below.</div>'
      : `<div class="card" style="padding:6px 16px">${filtered.map(exerciseRowHtml).join('')}</div>`
    }
    <button class="btn" id="ex-new" style="margin-top:14px">+ New exercise</button>
  `;

  blockedMessage = null;

  document.getElementById('ex-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    const cursorPos = e.target.selectionStart;
    renderList().then(() => {
      const input = document.getElementById('ex-search');
      input.focus();
      input.setSelectionRange(cursorPos, cursorPos);
    });
  });
  section().querySelectorAll('[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      filterMode = chip.dataset.filter;
      renderList();
    });
  });
  section().querySelectorAll('[data-edit-id]').forEach((row) => {
    row.addEventListener('click', () => openForm(row.dataset.editId));
  });
  section().querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDelete(btn.dataset.deleteId);
    });
  });
  section().querySelectorAll('[data-history-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      historyExerciseId = btn.dataset.historyId;
      view = 'history';
      renderExercisesScreen();
    });
  });
  document.getElementById('ex-new').addEventListener('click', () => openForm(null));
}

function exerciseRowHtml(ex) {
  const iconClass = ex.mode === MODES.BODYWEIGHT_PROGRESSION
    ? 'mode-progression'
    : ex.mode === MODES.SKILL_HOLD ? 'mode-skill' : '';
  const iconLetter = ex.mode === MODES.WEIGHTED ? 'W' : ex.mode === MODES.BODYWEIGHT_PROGRESSION ? 'P' : 'S';
  const sub = ex.mode === MODES.WEIGHTED
    ? `Weighted · ${escapeHtml(ex.muscles?.[0] ?? '')}`
    : `${modeLabel(ex.mode)} · ${(ex.rungs || []).join(' → ')}`;
  return `
    <div class="lrow" data-edit-id="${ex.id}" style="cursor:pointer">
      <div class="ico ${iconClass}">${iconLetter}</div>
      <div class="tt"><div class="a">${escapeHtml(ex.name)}</div><div class="b">${sub}</div></div>
      <span class="pill pill-line" data-history-id="${ex.id}" style="cursor:pointer">History</span>
      <button class="more" data-delete-id="${ex.id}" title="Delete">🗑</button>
    </div>
  `;
}

async function handleDelete(id) {
  try {
    await deleteExercise(id);
    renderList();
  } catch {
    const { usedInWorkouts, setCount } = await getExerciseUsage(id);
    const parts = [];
    if (usedInWorkouts.length > 0) {
      parts.push(`used in ${usedInWorkouts.length} workout day${usedInWorkouts.length > 1 ? 's' : ''} (${usedInWorkouts.map((w) => w.name).join(', ')})`);
    }
    if (setCount > 0) {
      parts.push(`has ${setCount} logged set${setCount > 1 ? 's' : ''}`);
    }
    blockedMessage = `Can't delete — this exercise is ${parts.join(' and ')}. Remove it from those first.`;
    renderList();
  }
}

// ---------- Form view (add / edit) ----------

async function openForm(id) {
  editingId = id;
  if (id) {
    const ex = await db.exercises.get(id);
    formMode = ex.mode;
    formRungs = ex.rungs ? [...ex.rungs] : [];
  } else {
    formMode = MODES.WEIGHTED;
    formRungs = [];
  }
  view = 'form';
  renderForm();
}

async function renderForm() {
  const existing = editingId ? await db.exercises.get(editingId) : null;
  const presets = await listLadderPresets();

  section().innerHTML = `
    <div class="ex-head"><span class="n">${existing ? 'Edit exercise' : 'New exercise'}</span></div>
    <div class="field">
      <label class="fl">Name</label>
      <input type="text" id="f-name" value="${escapeHtml(existing?.name ?? '')}" placeholder="e.g. Weighted Pull-up">
    </div>
    <div class="eyebrow" style="margin:10px 0 8px">Mode</div>
    <div class="chips" style="margin-bottom:14px">
      <span class="chip ${formMode === MODES.WEIGHTED ? 'on' : ''}" data-mode="${MODES.WEIGHTED}">Weighted</span>
      <span class="chip ${formMode === MODES.BODYWEIGHT_PROGRESSION ? 'on' : ''}" data-mode="${MODES.BODYWEIGHT_PROGRESSION}">Progression</span>
      <span class="chip ${formMode === MODES.SKILL_HOLD ? 'on' : ''}" data-mode="${MODES.SKILL_HOLD}">Skill-hold</span>
    </div>
    <div class="field">
      <label class="fl">Primary muscle</label>
      <select id="f-muscle">
        ${MUSCLES.map((m) => `<option value="${m}" ${existing?.muscles?.[0] === m ? 'selected' : ''}>${m}</option>`).join('')}
      </select>
    </div>
    ${formMode === MODES.WEIGHTED ? weightedFieldsHtml(existing) : ladderFieldsHtml(presets)}
    ${existing ? '<div class="note">Editing this won\'t change any past logged sets.</div>' : ''}
    <div class="btn-row">
      <button class="btn btn-ghost" id="f-cancel">Cancel</button>
      <button class="btn" id="f-save">Save exercise</button>
    </div>
  `;

  document.getElementById('f-cancel').addEventListener('click', () => {
    view = 'list';
    renderList();
  });
  section().querySelectorAll('[data-mode]').forEach((chip) => {
    chip.addEventListener('click', () => {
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
      <label class="fl">Weight increment</label>
      <select id="f-increment">
        ${WEIGHT_INCREMENTS.map((v) => `<option value="${v}" ${v === inc ? 'selected' : ''}>${v} kg</option>`).join('')}
      </select>
    </div>
  `;
}

function ladderFieldsHtml(presets) {
  return `
    <div class="field">
      <label class="fl">Rung ladder (easiest → hardest)</label>
      <div id="f-rung-list">${formRungs.map((r, i) => rungRowHtml(r, i)).join('')}</div>
      <button type="button" class="btn btn-soft btn-small" id="f-add-rung" style="width:100%;margin-top:6px">+ Add rung</button>
    </div>
    ${presets.length > 0 ? `
      <div class="field">
        <label class="fl">Or load a preset</label>
        <select id="f-preset-select">
          <option value="">Choose a preset…</option>
          ${presets.map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${p.rungs.length} rungs)</option>`).join('')}
        </select>
      </div>
    ` : ''}
    ${formRungs.length > 0 ? `
      <div class="field">
        <label class="fl">Save this ladder as a preset</label>
        <div style="display:flex;gap:8px">
          <input type="text" id="f-preset-name" placeholder="Preset name" style="flex:1">
          <button type="button" class="btn btn-soft btn-small" id="f-save-preset">Save</button>
        </div>
      </div>
    ` : ''}
  `;
}

function rungRowHtml(rung, index) {
  return `
    <div class="field-row" style="margin-bottom:8px" data-rung-row="${index}">
      <div class="field" style="margin-bottom:0"><input type="text" value="${escapeHtml(rung)}" data-rung-input="${index}" placeholder="Rung name"></div>
      <button type="button" class="btn btn-ghost btn-small" data-remove-rung="${index}">✕</button>
    </div>
  `;
}

function wireLadderEditor(presets) {
  section().querySelectorAll('[data-rung-input]').forEach((input) => {
    input.addEventListener('input', (e) => {
      formRungs[Number(e.target.dataset.rungInput)] = e.target.value;
    });
  });
  section().querySelectorAll('[data-remove-rung]').forEach((btn) => {
    btn.addEventListener('click', () => {
      formRungs.splice(Number(btn.dataset.removeRung), 1);
      renderForm();
    });
  });
  document.getElementById('f-add-rung').addEventListener('click', () => {
    formRungs.push('');
    renderForm();
  });
  const presetSelect = document.getElementById('f-preset-select');
  if (presetSelect) {
    presetSelect.addEventListener('change', (e) => {
      const preset = presets.find((p) => p.id === e.target.value);
      if (preset) {
        formRungs = [...preset.rungs];
        renderForm();
      }
    });
  }
  const savePresetBtn = document.getElementById('f-save-preset');
  if (savePresetBtn) {
    savePresetBtn.addEventListener('click', async () => {
      const name = document.getElementById('f-preset-name').value.trim();
      const rungs = formRungs.map((r) => r.trim()).filter(Boolean);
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

  const data = { name, mode: formMode, muscles: [muscle] };
  if (formMode === MODES.WEIGHTED) {
    data.increment = Number(document.getElementById('f-increment').value);
  } else {
    data.rungs = formRungs.map((r) => r.trim()).filter(Boolean);
    if (data.rungs.length === 0) return;
  }

  if (existing) {
    await updateExercise(existing.id, data);
  } else {
    await createExercise(data);
  }
  view = 'list';
  renderList();
}
