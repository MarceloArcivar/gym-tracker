// Program screen: active program header, its days, import-a-plan button, copy the plan as text, Other programs list (Make active), create-program form.
import { db, getActiveProgram, createProgram, setActiveProgram, getWorkoutsForProgram, createWorkout, getInProgressSession } from './db.js';
import { renderWorkoutEditor } from './workouts.js';
import { renderPlanImportScreen } from './plan-import-screen.js';
import { planToText } from './plan-import.js';
import { escapeHtml, todayString, humanDate, plural, parseNumber } from './util.js';
import { icon, confirmSheet, noticeSheet, copyTextOrShow } from './ui.js';

const section = () => document.getElementById('screen-program');

let view = 'overview'; // 'overview' | 'create' | 'day' | 'import'
let currentWorkoutId = null;
let goToday = null;
let fromSetup = null; // { onCancel, onCreated } while the create form was opened from the welcome screen

// Called by onboarding's "Build my own" path so the Program tab opens
// straight into the create-program form instead of the (empty) overview.
// The router's onCancel brings the welcome screen back.
export function openCreateForm(setup = null) {
  view = 'create';
  fromSetup = setup;
}

// The router passes onGoToday so a saved import can land on Today.
export async function renderProgramScreen(opts = {}) {
  if (opts.onGoToday) goToday = opts.onGoToday;
  if (view === 'import') {
    await renderPlanImportScreen(section(), {
      backLabel: 'Program',
      onBack: backToOverview,
      onSaved: () => { view = 'overview'; if (goToday) goToday(); else renderProgramScreen(); }
    });
  } else if (view === 'day') {
    await renderWorkoutEditor(currentWorkoutId, backToOverview);
  } else if (view === 'create') {
    renderCreateForm();
  } else {
    await renderOverview();
  }
}

// Shown until some day of the active program has an exercise.
const NEXT_STEPS_HTML = `
  <div class="card next-steps">
    <div class="eyebrow">Next steps</div>
    <ol>
      <li>Add a day, e.g. "Push" or "Legs", with <b>Add a day</b> below.</li>
      <li>Open the day and add exercises, each with its target.</li>
      <li>Go to Today and tap <b>Start workout</b>.</li>
    </ol>
  </div>`;

function backToOverview() {
  view = 'overview';
  currentWorkoutId = null;
  renderProgramScreen();
}

async function renderOverview() {
  const program = await getActiveProgram();

  if (!program) {
    section().innerHTML = `
      <h1 class="h-title">Program</h1>
      <div class="empty-state">No program yet.</div>
      <button type="button" class="btn" id="p-create">${icon('plus')}Create a program</button>
      <button type="button" class="btn btn-ghost" id="p-import">${icon('note')}Import from text</button>
    `;
    document.getElementById('p-create').addEventListener('click', () => {
      view = 'create';
      renderProgramScreen();
    });
    document.getElementById('p-import').addEventListener('click', openImport);
    return;
  }

  const workouts = await getWorkoutsForProgram(program.id);
  const others = (await db.programs.toArray())
    .filter((p) => p.id !== program.id)
    .sort((a, b) => (b.startedAt || '').localeCompare(a.startedAt || '') || (b.modifiedAt || 0) - (a.modifiedAt || 0));
  const dayCounts = {};
  for (const w of await db.workouts.toArray()) dayCounts[w.programId] = (dayCounts[w.programId] || 0) + 1;
  const exercises = await db.exercises.toArray();
  // Built during the render because iPhone Safari only allows a clipboard write straight from the tap.
  let plan = null;
  try {
    plan = planToText(workouts, Object.fromEntries(exercises.map((e) => [e.id, e])));
  } catch (err) {
    console.error('Plan to text failed:', err);
  }

  section().innerHTML = `
    <div class="eyebrow">Active program</div>
    <h1 class="h-title">${escapeHtml(program.name)}</h1>
    <div class="h-sub">Started ${escapeHtml(humanDate(program.startedAt))} · Goal: ${plural(program.sessionsPerWeekGoal, 'day')} a week</div>
    ${workouts.some((w) => w.exercises.length > 0) ? '' : NEXT_STEPS_HTML}
    ${workouts.length === 0
      ? ''
      : `<div class="card list-card">${workouts.map((w) => `
          <button type="button" class="lrow tap" data-day="${w.id}">
            <span class="ico">${escapeHtml(w.name[0] || '?')}</span>
            <span class="tt"><span class="a">${escapeHtml(w.name)}</span><span class="b">${plural(w.exercises.length, 'exercise')}</span></span>
            <span class="more">${icon('chevronRight')}</span>
          </button>
        `).join('')}</div>`
    }
    <button type="button" class="btn btn-ghost p-add-day" id="p-add-day">${icon('plus')}Add a day</button>
    <button type="button" class="btn btn-soft" id="p-import">${icon('note')}Import a new program from text</button>
    <button type="button" class="btn btn-soft" id="p-copy">Copy my plan as text</button>
    <div class="note">Copies your days and exercises as text, to keep in Notes, send to a friend, or paste back in with Import.</div>
    ${others.length === 0 ? '' : `
      <div class="section-label">Other programs</div>
      <div class="card list-card">${others.map((p) => `
        <div class="lrow">
          <span class="tt"><span class="a">${escapeHtml(p.name)}</span><span class="b">Started ${escapeHtml(humanDate(p.startedAt))} · ${plural(dayCounts[p.id] || 0, 'day')}</span></span>
          <button type="button" class="btn btn-soft btn-small" data-make-active="${p.id}">Make active</button>
        </div>
      `).join('')}</div>
    `}
  `;

  section().querySelectorAll('[data-day]').forEach((row) => {
    row.addEventListener('click', () => {
      currentWorkoutId = row.dataset.day;
      view = 'day';
      renderProgramScreen();
    });
  });
  section().querySelectorAll('[data-make-active]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = others.find((p) => p.id === btn.dataset.makeActive);
      if (next) switchTo(next, program);
    });
  });
  document.getElementById('p-import').addEventListener('click', openImport);
  document.getElementById('p-copy').addEventListener('click', () => copyPlan(plan, program.name));
  document.getElementById('p-add-day').addEventListener('click', async () => {
    const workout = await createWorkout({ programId: program.id, name: `Day ${workouts.length + 1}` });
    currentWorkoutId = workout.id;
    view = 'day';
    renderProgramScreen();
  });
}

async function switchTo(next, current) {
  const currentName = next.name === current.name ? 'Your current program' : current.name;
  let message = `${next.name} becomes your active program, so Today and Progress use its days and weekly goal. ${currentName} is kept, and you can switch back to it from this list any time. No workouts are changed.`;
  const inProgress = await getInProgressSession(current.id);
  if (inProgress) {
    const day = inProgress.workout?.name || '';
    const opener = day ? `Your ${day} workout is still open.` : 'A workout is still open.';
    message += ` ${opener} It's kept and shows in Past workouts, but Today only offers to resume it after you switch back. It closes by itself 12 hours after your last logged set.`;
  }
  const ok = await confirmSheet({
    title: `Switch to ${next.name}?`,
    message,
    confirmLabel: 'Switch program',
    cancelLabel: 'Cancel'
  });
  if (!ok) return;
  try {
    await setActiveProgram(next.id);
  } catch (err) {
    console.error(err);
    await noticeSheet({ title: "Couldn't switch program", message: 'Nothing was changed. Please try again.' });
  }
  window.scrollTo(0, 0);
  renderProgramScreen();
}

// No await before copyTextOrShow: iPhone Safari refuses a clipboard write that isn't straight from the tap.
function copyPlan(plan, programName) {
  if (!plan) {
    noticeSheet({ title: "Couldn't copy your plan", message: 'Something in this plan couldn\'t be written as text. Nothing was changed.' });
    return;
  }
  if (!plan.text) {
    noticeSheet({ title: 'Nothing to copy', message: `${programName} has no exercises yet. Add exercises to a day first, then try again.` });
    return;
  }
  copyTextOrShow(plan.text, {
    copied: {
      title: 'Plan copied',
      message: `${plural(plan.dayCount, 'day')} and ${plural(plan.exerciseCount, 'exercise')} are on your clipboard. Paste them into Notes or a message. To use them again, paste them into Import a new program from text. The program name and weekly goal aren't included, so you type those there.`
    },
    byHand: {
      title: 'Copy it by hand',
      message: "Your browser didn't let the app copy. Your whole plan is in the box below: tap and hold inside it, choose Select All, then Copy.",
      label: 'Your plan',
      note: "Nothing was changed. The program name and weekly goal aren't in the text."
    }
  });
}

function openImport() {
  view = 'import';
  window.scrollTo(0, 0);
  renderProgramScreen();
}

function renderCreateForm() {
  section().innerHTML = `
    <h1 class="h-title">New program</h1>
    <div class="field">
      <label class="fl" for="c-name">Name</label>
      <input type="text" id="c-name" placeholder="e.g. Foundation block">
    </div>
    <div class="field">
      <label class="fl" for="c-started">Start date</label>
      <input type="date" id="c-started" value="${todayString()}">
    </div>
    <div class="field">
      <label class="fl" for="c-goal">Training days per week</label>
      <input type="text" inputmode="numeric" id="c-goal" value="4">
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-ghost" id="c-cancel">Cancel</button>
      <button type="button" class="btn" id="c-save">Create program</button>
    </div>
  `;

  document.getElementById('c-cancel').addEventListener('click', () => {
    view = 'overview';
    const setup = fromSetup;
    fromSetup = null;
    if (setup) setup.onCancel();
    else renderProgramScreen();
  });
  document.getElementById('c-save').addEventListener('click', async () => {
    const name = document.getElementById('c-name').value.trim();
    if (!name) return;
    const startedAt = document.getElementById('c-started').value || todayString();
    const sessionsPerWeekGoal = Math.min(7, Math.max(1, Math.round(parseNumber(document.getElementById('c-goal').value) ?? 0) || 1));
    const program = await createProgram({ name, startedAt, sessionsPerWeekGoal });
    await setActiveProgram(program.id);
    view = 'overview';
    fromSetup?.onCreated();
    fromSetup = null;
    renderProgramScreen();
  });
}
