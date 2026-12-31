// Exercise detail + history: progression state per workout day at the top,
// best set, a trend of the best set per session, then past sessions grouped
// (tap to expand, tap a set to edit — edits re-feed the progression engine).
// Nested inside the Exercises tab, same pattern as workouts.js inside Program.
import { db } from './db.js';
import { getProgressionState, applyProgression } from './progression.js';
import {
  MODES, escapeHtml, modeLabel, humanDate, formatKg, formatSet, formatSetsSummary,
  bestSet, compareSets, setScore, titleHtml, plural, isAddedLoad, findPrs
} from './util.js';
import { icon, modeIconHtml, sparklineSvg } from './ui.js';
import { renderSetEditor } from './set-editor.js';

const section = () => document.getElementById('screen-exercises');

let view = 'list'; // 'list' | 'edit-set'
let editingSetId = null;
let openSessionId = null;

export async function renderExerciseHistoryScreen(exerciseId, onBack, onEdit, backLabel = 'Exercises') {
  if (view === 'edit-set') {
    await renderSetEditor({
      section: section(),
      setId: editingSetId,
      onDone: () => { view = 'list'; editingSetId = null; renderExerciseHistoryScreen(exerciseId, onBack, onEdit, backLabel); }
    });
  } else {
    await renderList(exerciseId, onBack, onEdit, backLabel);
  }
}

function resetState() {
  view = 'list';
  editingSetId = null;
  openSessionId = null;
}

export function resetExerciseHistory() {
  resetState();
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

  groups.sort((a, b) => (a.session.date !== b.session.date ? (a.session.date < b.session.date ? -1 : 1) : a.session.modifiedAt - b.session.modifiedAt));
  const prs = findPrs({ [exerciseId]: exercise }, sessions, allSets.filter((s) => s.done));
  for (const g of groups) {
    g.best = bestSet(exercise, g.done);
    const pr = prs[g.session.id]?.[0];
    g.isPR = !!pr;
    g.isLevelUp = !!pr?.levelUp;
  }
  // The earliest session that reached the overall best; a later tie doesn't replace it.
  const top = groups.reduce((t, g) => (g.best && (!t || compareSets(exercise, g.best, t.best) > 0) ? g : t), null);
  return { exercise, groups, workoutIds, workoutById, best: top?.best ?? null, bestAdded: top?.added ?? false };
}

async function renderList(exerciseId, onBack, onEdit, backLabel) {
  const history = await loadHistory(exerciseId);
  if (!history.exercise) { resetState(); onBack(); return; }

  const { workoutIds, workoutById } = history;
  const days = workoutIds.map((id) => workoutById[id]).filter(Boolean);
  const results = await Promise.all(days.map((workout) => getProgressionState(exerciseId, workout.id)));
  const states = days.map((workout, i) => ({ workout, state: results[i] }));

  drawList({ exerciseId, onBack, onEdit, backLabel, history, states });
}

// Draws from an already-loaded page; only opening/closing a session row redraws from it.
function drawList(page) {
  const { exerciseId, onBack, onEdit, backLabel, history, states } = page;
  const { exercise, groups, best, bestAdded } = history;

  const trendGroups = groups.filter((g) => g.best);
  const newestFirst = groups.slice().reverse();

  section().innerHTML = `
    <button type="button" class="back-btn" id="eh-back">${icon('chevronLeft')}${escapeHtml(backLabel)}</button>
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
        ${sparklineSvg(trendGroups.map((g) => setScore(exercise, g.best)), { width: 300, height: 48, pad: 5, endDot: true })}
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
      renderExerciseHistoryScreen(exerciseId, onBack, onEdit, backLabel);
    });
  });
  section().querySelectorAll('[data-toggle-session]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openSessionId = openSessionId === btn.dataset.toggleSession ? null : btn.dataset.toggleSession;
      drawList(page);
    });
  });
  section().querySelectorAll('[data-edit-set]').forEach((row) => {
    row.addEventListener('click', () => {
      editingSetId = row.dataset.editSet;
      view = 'edit-set';
      renderExerciseHistoryScreen(exerciseId, onBack, onEdit, backLabel);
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
