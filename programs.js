// Program screen: active program header, its days, create-program form.
import { db, getActiveProgram, createProgram, setActiveProgram, getWorkoutsForProgram, createWorkout } from './db.js';
import { renderWorkoutEditor } from './workouts.js';
import { escapeHtml, todayString } from './util.js';

const section = () => document.getElementById('screen-program');

let view = 'overview'; // 'overview' | 'create' | 'day'
let currentWorkoutId = null;

// Called by onboarding's "Build my own" path so the Program tab opens
// straight into the create-program form instead of the (empty) overview.
export function openCreateForm() {
  view = 'create';
}

export async function renderProgramScreen() {
  if (view === 'day') {
    await renderWorkoutEditor(currentWorkoutId, backToOverview);
  } else if (view === 'create') {
    renderCreateForm();
  } else {
    await renderOverview();
  }
}

function backToOverview() {
  view = 'overview';
  currentWorkoutId = null;
  renderProgramScreen();
}

async function renderOverview() {
  const program = await getActiveProgram();

  if (!program) {
    section().innerHTML = `
      <div class="ex-head"><span class="n">Program</span></div>
      <div class="empty-state">No program yet.</div>
      <button class="btn" id="p-create">+ Create a program</button>
    `;
    document.getElementById('p-create').addEventListener('click', () => {
      view = 'create';
      renderProgramScreen();
    });
    return;
  }

  const workouts = await getWorkoutsForProgram(program.id);

  section().innerHTML = `
    <div class="ex-head"><span class="n">${escapeHtml(program.name)}</span><span class="c">Active</span></div>
    <div class="h-sub">Started ${escapeHtml(program.startedAt)} · ${program.sessionsPerWeekGoal}× / week goal</div>
    ${workouts.length === 0
      ? '<div class="empty-state">No days yet. Add the first one below.</div>'
      : `<div class="card" style="padding:6px 16px">${workouts.map((w) => `
          <div class="lrow" data-day="${w.id}" style="cursor:pointer">
            <div class="ico">${escapeHtml(w.name[0] || '?')}</div>
            <div class="tt"><div class="a">${escapeHtml(w.name)}</div><div class="b">${w.exercises.length} exercise${w.exercises.length === 1 ? '' : 's'}</div></div>
            <span class="more">›</span>
          </div>
        `).join('')}</div>`
    }
    <button class="btn btn-ghost" id="p-add-day" style="margin-top:14px">+ Add a day</button>
    <div class="card" style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;opacity:.55">
      <div><div style="font-size:13px;font-weight:600">Revise program</div><div style="font-size:11px;color:var(--ink-sub)">Coming later</div></div>
      <span class="pill pill-line">Soon</span>
    </div>
  `;

  section().querySelectorAll('[data-day]').forEach((row) => {
    row.addEventListener('click', () => {
      currentWorkoutId = row.dataset.day;
      view = 'day';
      renderProgramScreen();
    });
  });
  document.getElementById('p-add-day').addEventListener('click', async () => {
    const workout = await createWorkout({ programId: program.id, name: `Day ${workouts.length + 1}` });
    currentWorkoutId = workout.id;
    view = 'day';
    renderProgramScreen();
  });
}

function renderCreateForm() {
  section().innerHTML = `
    <div class="ex-head"><span class="n">New program</span></div>
    <div class="field">
      <label class="fl">Name</label>
      <input type="text" id="c-name" placeholder="e.g. Foundation block">
    </div>
    <div class="field">
      <label class="fl">Start date</label>
      <input type="date" id="c-started" value="${todayString()}">
    </div>
    <div class="field">
      <label class="fl">Sessions per week goal</label>
      <input type="number" id="c-goal" min="1" max="7" value="4">
    </div>
    <div class="btn-row">
      <button class="btn btn-ghost" id="c-cancel">Cancel</button>
      <button class="btn" id="c-save">Create program</button>
    </div>
  `;

  document.getElementById('c-cancel').addEventListener('click', () => {
    view = 'overview';
    renderProgramScreen();
  });
  document.getElementById('c-save').addEventListener('click', async () => {
    const name = document.getElementById('c-name').value.trim();
    if (!name) return;
    const startedAt = document.getElementById('c-started').value || todayString();
    const sessionsPerWeekGoal = Number(document.getElementById('c-goal').value) || 1;
    const program = await createProgram({ name, startedAt, sessionsPerWeekGoal });
    await setActiveProgram(program.id);
    view = 'overview';
    renderProgramScreen();
  });
}
