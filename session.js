// Live logging session. Layout: a quiet header (⋯ menu + "Exercise i of N"
// jump list), a scrolling middle (name, last time, sets, controls), and a
// footer pinned to the thumb zone (rest bar + Log). Every change is written
// to Dexie immediately; the screen re-reads after each write.
import {
  db, createSession, getSetsForSession, createSets, updateSet, updateSets,
  isSessionOpen, finishSession, getPreviousExerciseSets, lastActivityAt, hasAnyLoggedSet,
  groupSetsBySession
} from './db.js';
import { getProgressionState, applyProgression } from './progression.js';
import { compareNewestFirst } from './progress.js';
import {
  MODES, escapeHtml, modeLabel, newId, now, todayString, humanDate,
  formatKg, formatSetsSummary, formatSet, compareSets, bestSet, titleHtml,
  buildChunks, targetRepsFor, targetText, isAddedLoad, compareSessions, isLevelUp,
  QUALITIES, rungPos, parseNumber, formatClock, workoutTotals, DEFAULT_REST_MS, DIAL_CIRCUMFERENCE, searchMatch
} from './util.js';
import { primeSound, tickHoldEnding, tickRestEnding, chimeLevelUp, soundToggleHtml, wireSoundToggle } from './sound.js';
import { icon, openSheet, confirmSheet, noticeSheet, closeActiveSheet, modeIconHtml, wait, replayAnimation, countUp, prefersReducedMotion } from './ui.js';

const section = () => document.getElementById('screen-session');

const REST_STEP_MS = 15000;

// ---- module-scoped UI state (not persisted; a reload resets it) ----
let ctx = null;                 // { sessionId, onExit } for the session on screen
let viewIndex = null;           // which exercise (chunk) is shown; null = first unfinished
let lastViewIndex = null;
let slideDir = null;            // 'fwd' | 'back' — direction of the next exercise transition
let justLoggedSetId = null;     // drives the check "pop" on the row just logged
let restEndsAt = null;
let restTotalMs = DEFAULT_REST_MS;
let restDurationMs = DEFAULT_REST_MS;
let restEntering = false;
let restInterval = null;
let beforeUnloadHandler = null;
let holdFlow = null;
let holdFlowInterval = null;
let holdSetupDraft = null;
let showFirstWorkoutHint = false;
let firstWorkoutHintDismissed = false;   // lasts the whole visit: never reset on entering or leaving a workout
// Safe to keep while the workout is open: it depends only on other sessions'
// logged sets, which nothing on this full-screen view can change.
let lastTimeCache = new Map();

const isUnresolved = (s) => !s.done && !s.skipped;

// ========== Session creation ==========

// Pre-fill a set from the same set number last time this exercise was done
// (falling back to its last set), never below the day's current target —
// so an accepted level-up shows up as the new starting value.
function prefillForSlot(exercise, item, slot, previous) {
  const prevSets = previous?.sets || [];
  const last = prevSets[slot] ?? prevSets[prevSets.length - 1] ?? null;

  if (exercise.mode === MODES.WEIGHTED) {
    let weight = last?.weight ?? item?.weight ?? 0;
    if (item && item.weight > weight) weight = item.weight;
    return { weight, reps: last?.reps ?? item?.reps ?? 8 };
  }

  let rung = last?.rung ?? item?.targetRung ?? exercise.rungs[0];
  if (rungPos(exercise, rung) === -1) rung = item?.targetRung ?? exercise.rungs[0];
  if (item?.targetRung && rungPos(exercise, item.targetRung) > rungPos(exercise, rung)) rung = item.targetRung;

  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    return { rung, reps: last?.reps ?? item?.targetReps ?? 5 };
  }
  return { rung, duration: last?.duration ?? item?.targetDuration ?? 20, quality: 'Clean' };
}

async function createSessionAndSets(workoutId) {
  const workout = await db.workouts.get(workoutId);
  const targetsSnapshot = JSON.parse(JSON.stringify(workout.exercises));
  const session = await createSession({
    workoutId, programId: workout.programId, date: todayString(), targetsSnapshot
  });

  const exerciseIds = [...new Set(targetsSnapshot.map((item) => item.exerciseId))];
  const [exercises, previousList] = await Promise.all([
    db.exercises.bulkGet(exerciseIds),
    Promise.all(exerciseIds.map((id) => getPreviousExerciseSets(id)))
  ]);
  const exerciseById = {};
  const previousById = {};
  exerciseIds.forEach((id, i) => { exerciseById[id] = exercises[i]; previousById[id] = previousList[i]; });

  const setsToCreate = [];
  let order = 0;
  for (const item of targetsSnapshot) {
    const exercise = exerciseById[item.exerciseId];
    const previous = previousById[item.exerciseId];
    for (let i = 0; i < item.sets; i++) {
      setsToCreate.push({
        id: newId(), sessionId: session.id, exerciseId: item.exerciseId, order: order++,
        done: false, skipped: false, comment: '', modifiedAt: now(),
        ...prefillForSlot(exercise, item, i, previous)
      });
    }
  }
  await createSets(setsToCreate);
  return session;
}

// Resumes this day's session only if it's still open (unfinished and touched
// in the last 12 h); otherwise starts a fresh one dated today.
export async function getOrCreateSessionForWorkout(workoutId) {
  const sessions = await db.sessions.where('workoutId').equals(workoutId).toArray();
  sessions.sort((a, b) => b.modifiedAt - a.modifiedAt);
  const sets = await db.sets.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray();
  const setsBySession = groupSetsBySession(sets);
  for (const s of sessions) {
    if (isSessionOpen(s, setsBySession[s.id] ?? [])) return s;
  }
  return createSessionAndSets(workoutId);
}

async function loadState() {
  const session = await db.sessions.get(ctx.sessionId);
  if (!session) return { session: null };
  const sets = await getSetsForSession(ctx.sessionId);
  const items = session.targetsSnapshot;
  return { session, sets, items, chunks: buildChunks(items, sets) };
}

// The exercise a chunk is currently about: its next unlogged set's exercise
// (so a swap shows the swapped-in name), else its last set's.
function chunkExerciseId(chunk) {
  return (chunk.find(isUnresolved) ?? chunk[chunk.length - 1]).exerciseId;
}

function nextOpenChunk(chunks, from) {
  for (let k = 1; k < chunks.length; k++) {
    const j = (from + k) % chunks.length;
    if (chunks[j].some(isUnresolved)) return j;
  }
  return -1;
}

function hitsTarget(set, item, exercise) {
  const reps = targetRepsFor(item, exercise.mode);
  if (exercise.mode === MODES.WEIGHTED) return set.weight >= (item.weight || 0) && set.reps >= reps;
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    return rungPos(exercise, set.rung) >= rungPos(exercise, item.targetRung) && set.reps >= reps;
  }
  return rungPos(exercise, set.rung) >= rungPos(exercise, item.targetRung) && set.duration >= item.targetDuration;
}

// ========== Entering / leaving ==========

export async function renderSessionScreen(sessionId, onExit) {
  document.querySelectorAll('.screen').forEach((el) => { el.hidden = el.id !== 'screen-session'; });
  document.getElementById('tab-bar').hidden = true;
  section().classList.add('flush');
  ctx = { sessionId, onExit };
  viewIndex = null;
  lastViewIndex = null;
  slideDir = null;
  holdFlow = null;
  holdSetupDraft = null;
  lastTimeCache = new Map();

  // Every set write already saves immediately, so nothing is ever lost —
  // this is just a native "are you sure" if the tab is closed mid-workout.
  beforeUnloadHandler = (e) => { e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', beforeUnloadHandler);

  showFirstWorkoutHint = false;
  if (!firstWorkoutHintDismissed) {
    try {
      showFirstWorkoutHint = !(await hasAnyLoggedSet());
    } catch (err) {
      console.error('First-workout hint check failed', err);
    }
  }

  await renderCurrent();
}

function leaveSessionScreen() {
  if (beforeUnloadHandler) {
    window.removeEventListener('beforeunload', beforeUnloadHandler);
    beforeUnloadHandler = null;
  }
  stopIntervalHandles();
  closeActiveSheet();
  restEndsAt = null;
  holdFlow = null;
  holdSetupDraft = null;
}

function exitSession(opts = {}) {
  leaveSessionScreen();
  section().classList.remove('flush');
  ctx.onExit(opts);
}

function stopIntervalHandles() {
  if (restInterval) { clearInterval(restInterval); restInterval = null; }
  if (holdFlowInterval) { clearInterval(holdFlowInterval); holdFlowInterval = null; }
}

// ========== Frame: header + body + pinned footer ==========

function frameHtml({ index, total, bodyHtml, footHtml = '', showRest = true }) {
  return `
    <div class="sess">
      <header class="sess-head">
        <button type="button" class="icon-btn" id="s-menu" aria-label="Workout options">${icon('more')}</button>
        <button type="button" class="sess-counter" id="s-jump" aria-label="Show all exercises">Exercise ${index + 1} of ${total}${icon('chevronDown')}</button>
        <span class="icon-btn-spacer" aria-hidden="true"></span>
      </header>
      <div class="sess-body ${slideDir ? `slide-in-${slideDir}` : ''}" id="s-body">${bodyHtml}</div>
      <footer class="sess-foot">${showRest ? restBarHtml() : ''}${footHtml}</footer>
    </div>
  `;
}

function wireFrame() {
  slideDir = null;
  document.getElementById('s-menu').addEventListener('click', openWorkoutMenu);
  document.getElementById('s-jump').addEventListener('click', openExerciseList);
  wireMainRestBar();
}

// ========== First-workout hint ==========

function firstWorkoutHintHtml(screen) {
  if (!showFirstWorkoutHint || firstWorkoutHintDismissed) return '';
  const firstLine = screen === 'holdSetup'
    ? '<b>Log a hold:</b> set the hold time once and tap Start holds. Each hold counts down and logs itself.'
    : '<b>Log a set:</b> it\'s already filled in. Change it with − or + if needed, then tap Log set.';
  return `
    <div class="sess-hint" id="s-hint" role="note" aria-label="First workout tips">
      <div class="sess-hint-head">
        <span class="eyebrow">First workout tips</span>
        <button type="button" class="btn-text sess-hint-ok" id="s-hint-ok">Got it</button>
      </div>
      <ul class="sess-hint-list">
        <li>${icon('check')}<span>${firstLine}</span></li>
        <li>${icon('ladder')}<span><b>Levels:</b> some bodyweight moves and holds have levels, from easiest to hardest. Pick the level you actually did.</span></li>
        <li>${icon('arrowUp')}<span><b>Moving up:</b> hit every target 3 times in a row on this day of your plan, and the app suggests a step up. Nothing changes unless you say yes.</span></li>
      </ul>
    </div>
  `;
}

// Removes the card in place instead of re-rendering, so a stepper value
// typed but not yet logged isn't thrown away.
function wireFirstWorkoutHint() {
  const ok = document.getElementById('s-hint-ok');
  if (!ok) return;
  ok.addEventListener('click', () => {
    firstWorkoutHintDismissed = true;
    document.getElementById('s-hint')?.remove();
  });
}

async function goToExercise(index) {
  if (index === viewIndex) return;
  const dir = index > viewIndex ? 'fwd' : 'back';
  await slideOut(dir);
  viewIndex = index;
  slideDir = dir;
  holdFlow = null;
  await renderCurrent();
}

async function slideOut(dir) {
  const body = document.getElementById('s-body');
  if (!body || prefersReducedMotion()) return;
  body.classList.add(`slide-out-${dir}`);
  await wait(140);
}

function openWorkoutMenu() {
  const sheet = openSheet({
    title: 'Workout',
    bodyHtml: `
      <button type="button" class="btn" id="wm-finish">${icon('check')}Finish workout</button>
      <button type="button" class="btn btn-soft" id="wm-leave">Leave and resume later</button>
      <p class="sheet-note">Everything you've logged is already saved. An unfinished workout closes itself after 12 hours without activity.</p>
    `
  });
  sheet.body.querySelector('#wm-finish').addEventListener('click', async () => {
    await sheet.close();
    handleFinish();
  });
  sheet.body.querySelector('#wm-leave').addEventListener('click', async () => {
    await sheet.close();
    exitSession();
  });
}

async function handleFinish() {
  const sets = await getSetsForSession(ctx.sessionId);
  const left = sets.filter(isUnresolved).length;
  if (left > 0) {
    const ok = await confirmSheet({
      title: 'Finish workout?',
      message: `${left} set${left === 1 ? '' : 's'} not logged yet will be marked as skipped. Everything you logged stays as it is.`,
      confirmLabel: 'Finish workout'
    });
    if (!ok) return;
    await finishSession(ctx.sessionId);
  }
  stopIntervalHandles();
  restEndsAt = null;
  holdFlow = null;
  if (!sets.some((s) => s.done)) { exitSession(); return; }
  await renderCurrent();
}

async function openExerciseList() {
  const { session, chunks } = await loadState();
  if (!session) return;
  const names = {};
  for (const chunk of chunks) {
    const id = chunkExerciseId(chunk);
    if (!names[id]) names[id] = (await db.exercises.get(id))?.name ?? 'Exercise';
  }

  const rows = chunks.map((chunk, i) => {
    const doneCount = chunk.filter((s) => s.done).length;
    const resolved = chunk.every((s) => !isUnresolved(s));
    const started = chunk.some((s) => !isUnresolved(s));
    const status = resolved ? 'done' : started ? 'progress' : 'todo';
    const statusText = resolved ? `Done · ${doneCount} of ${chunk.length} sets` : started ? `In progress · ${doneCount} of ${chunk.length}` : `${chunk.length} sets`;
    return `
      <button type="button" class="xl-row ${i === viewIndex ? 'on' : ''}" data-jump="${i}">
        <span class="xl-status ${status}">${status === 'done' ? icon('check') : i + 1}</span>
        <span class="xl-text"><span class="xl-name">${escapeHtml(names[chunkExerciseId(chunk)])}</span><span class="xl-sub">${statusText}</span></span>
        ${i === viewIndex ? '<span class="xl-here">Now</span>' : ''}
      </button>
    `;
  }).join('');

  const sheet = openSheet({ title: 'Exercises', bodyHtml: `<div class="xl">${rows}</div>` });
  sheet.body.querySelector('.xl').addEventListener('click', async (e) => {
    const row = e.target.closest('[data-jump]');
    if (!row) return;
    await sheet.close();
    goToExercise(Number(row.dataset.jump));
  });
}

// ========== Rendering ==========

// A state passed in must have been read after the last write.
async function renderCurrent(state) {
  stopIntervalHandles();
  const { session, sets, items, chunks } = state ?? await loadState();
  if (!session) { exitSession(); return; }

  const firstOpen = chunks.findIndex((chunk) => chunk.some(isUnresolved));
  if (firstOpen === -1) {
    await renderCompletion(session, sets, items);
    return;
  }
  if (viewIndex === null || viewIndex >= chunks.length) viewIndex = firstOpen;
  if (lastViewIndex !== null && viewIndex !== lastViewIndex) {
    holdFlow = null;
    holdSetupDraft = null;
  }
  lastViewIndex = viewIndex;

  await renderExercise(session, chunks, viewIndex);
}

async function previousSetsCached(exerciseId) {
  if (!lastTimeCache.has(exerciseId)) {
    lastTimeCache.set(exerciseId, await getPreviousExerciseSets(exerciseId, ctx.sessionId));
  }
  return lastTimeCache.get(exerciseId);
}

async function lastTimeHtml(exercise) {
  const previous = await previousSetsCached(exercise.id);
  if (!previous) return '<div class="sess-last">First time logging this one</div>';
  return `<div class="sess-last"><span class="sess-last-label">Last time · ${escapeHtml(humanDate(previous.session.date))}</span> ${escapeHtml(formatSetsSummary(exercise, previous.sets, { added: isAddedLoad(previous.session.targetsSnapshot, exercise.id) }))}</div>`;
}

async function headerInfoHtml(exercise, item, chunks, index) {
  const planned = item.exerciseId === exercise.id;
  let targetLine = targetSublineText(item, exercise);
  if (!planned) {
    const plannedExercise = await db.exercises.get(item.exerciseId);
    targetLine = `Swapped in for ${escapeHtml(plannedExercise?.name ?? 'the planned exercise')} · this session only`;
  }
  const nextIdx = nextOpenChunk(chunks, index);
  let upNext = '';
  if (nextIdx !== -1 && nextIdx > index) {
    const nextExercise = await db.exercises.get(chunkExerciseId(chunks[nextIdx]));
    upNext = `<div class="sess-upnext">Up next · ${escapeHtml(nextExercise?.name ?? '')}</div>`;
  }
  return `
    <h1 class="sess-title">${titleHtml(exercise.name)}</h1>
    ${await lastTimeHtml(exercise)}
    <div class="sess-target">${targetLine}</div>
    ${upNext}
  `;
}

async function renderExercise(session, chunks, index) {
  const chunk = chunks[index];
  const item = session.targetsSnapshot[index];
  const currentSet = chunk.find(isUnresolved) ?? null;
  const exercise = await db.exercises.get(chunkExerciseId(chunk));

  if (currentSet && exercise.mode === MODES.SKILL_HOLD) {
    await renderHoldFlow(chunk, chunks, index, currentSet, exercise, item, session.workoutId);
    return;
  }

  const exerciseCache = { [exercise.id]: exercise };
  const rowsHtml = [];
  for (let i = 0; i < chunk.length; i++) {
    const s = chunk[i];
    if (!exerciseCache[s.exerciseId]) exerciseCache[s.exerciseId] = await db.exercises.get(s.exerciseId);
    const other = s.exerciseId !== exercise.id ? exerciseCache[s.exerciseId].name : null;
    rowsHtml.push(setRowHtml(s, currentSet && s.id === currentSet.id, exerciseCache[s.exerciseId], i + 1, other));
  }
  justLoggedSetId = null;

  const nextIdx = nextOpenChunk(chunks, index);
  const bodyHtml = `
    ${firstWorkoutHintHtml('exercise')}
    ${await headerInfoHtml(exercise, item, chunks, index)}
    <div class="set-list">${rowsHtml.join('')}</div>
    ${currentSet ? controlsHtml(exercise, currentSet) : '<div class="sess-alldone">All sets logged. Tap a set to correct it.</div>'}
    ${currentSet ? `
      ${noteButtonHtml(currentSet)}
      <div class="sess-secondary">
        <button type="button" class="btn-text" id="s-skip">Skip set</button>
        <button type="button" class="btn-text" id="s-swap">Swap exercise</button>
      </div>
    ` : ''}
  `;
  const footHtml = currentSet
    ? `<button type="button" class="btn btn-log" id="s-log">Log set${icon('check')}</button>`
    : nextIdx !== -1 ? `<button type="button" class="btn btn-log" id="s-next">Next exercise${icon('chevronRight')}</button>` : '';

  section().innerHTML = frameHtml({ index, total: chunks.length, bodyHtml, footHtml });
  wireFrame();
  wireFirstWorkoutHint();

  section().querySelectorAll('[data-unskip]').forEach((row) => {
    row.addEventListener('click', () => handleUnskip(row.dataset.unskip));
  });
  section().querySelectorAll('[data-edit-set]').forEach((row) => {
    row.addEventListener('click', () => openEditSetSheet(row.dataset.editSet));
  });

  if (currentSet) {
    wireControls(exercise, currentSet);
    wireNoteButton(currentSet);
    document.getElementById('s-log').addEventListener('click', () => handleLogSet(currentSet, exercise, session.workoutId, item));
    document.getElementById('s-skip').addEventListener('click', () => handleSkipSet(currentSet));
    document.getElementById('s-swap').addEventListener('click', () => openSwapSheet(index));
  } else if (nextIdx !== -1) {
    document.getElementById('s-next').addEventListener('click', () => goToExercise(nextIdx));
  }
}

function targetSublineText(item, exercise) {
  return `Target ${escapeHtml(targetText(item, exercise.mode))}`;
}

function setValueHtml(set, exercise, isCurrent) {
  const id = (name) => (isCurrent ? ` id="s-row-${name}"` : '');
  if (exercise.mode === MODES.WEIGHTED) {
    return `<span class="val"${id('weight')}>${formatKg(set.weight)}</span><span class="unit">kg</span><span class="sep">×</span><span class="val"${id('reps')}>${set.reps}</span><span class="unit">reps</span>`;
  }
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    return `<span class="val"${id('rung')}>${escapeHtml(set.rung || '')}</span><span class="sep">×</span><span class="val"${id('reps')}>${set.reps}</span><span class="unit">reps</span>`;
  }
  return `<span class="val">${escapeHtml(set.rung || '')}</span><span class="sep">·</span><span class="val">${set.duration || 0}s</span>${set.quality && set.quality !== 'Clean' ? `<span class="unit">${escapeHtml(set.quality)}</span>` : ''}`;
}

function setRowHtml(set, isCurrent, exercise, num, otherExerciseName) {
  if (set.skipped) {
    return `
      <button type="button" class="setrow skipped" data-unskip="${set.id}">
        <span class="sn">–</span>
        <span class="val">Skipped</span><span class="grow"></span><span class="setrow-hint">Tap to undo</span>
      </button>
    `;
  }
  const other = otherExerciseName ? `<span class="unit setrow-other">${escapeHtml(otherExerciseName)} ·</span>` : '';
  if (set.done) {
    const pop = set.id === justLoggedSetId ? ' pop' : '';
    return `
      <button type="button" class="setrow done${pop}" data-edit-set="${set.id}" aria-label="Set ${num} logged — tap to correct">
        <span class="sn">${icon('check')}</span>
        ${other}${setValueHtml(set, exercise, false)}
        <span class="grow"></span>
        ${set.comment ? `<span class="setrow-note" title="${escapeHtml(set.comment)}">${icon('note')}</span>` : ''}
      </button>
    `;
  }
  return `
    <div class="setrow ${isCurrent ? 'cur' : 'upcoming'}">
      <span class="sn">${num}</span>
      ${other}${setValueHtml(set, exercise, isCurrent)}
      <span class="grow"></span>
    </div>
  `;
}

// ---------- controls for the current set ----------

function stepperHtml({ key, label, value, unit = '', inputmode = 'numeric' }) {
  return `
    <div class="stepper-row">
      <span class="stepper-label">${label}${unit ? ` <span class="stepper-unit">${unit}</span>` : ''}</span>
      <div class="stepper big">
        <button type="button" id="s-${key}-minus" aria-label="Less ${label.toLowerCase()}">${icon('minus')}</button>
        <input type="text" class="num" id="s-${key}" inputmode="${inputmode}" value="${value}" aria-label="${label}">
        <button type="button" id="s-${key}-plus" aria-label="More ${label.toLowerCase()}">${icon('plus')}</button>
      </div>
    </div>
  `;
}

function rungChipsHtml(exercise, selected, id = 's-rung-chips') {
  return `
    <div class="eyebrow ctl-label">Level</div>
    <div class="chips" id="${id}">
      ${exercise.rungs.map((r) => `<button type="button" class="chip ${r === selected ? 'on' : ''}" data-rung="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join('')}
    </div>
  `;
}

function controlsHtml(exercise, set) {
  if (exercise.mode === MODES.WEIGHTED) {
    return `
      <div class="card log-panel">
        ${stepperHtml({ key: 'weight', label: 'Weight', unit: 'kg', value: formatKg(set.weight), inputmode: 'decimal' })}
        ${stepperHtml({ key: 'reps', label: 'Reps', value: set.reps })}
      </div>
    `;
  }
  return `
    <div class="card log-panel">
      ${rungChipsHtml(exercise, set.rung)}
      ${stepperHtml({ key: 'reps', label: 'Reps', value: set.reps })}
    </div>
  `;
}

function readNumber(id, fallback) {
  const el = document.getElementById(id);
  if (!el) return fallback;
  const n = parseNumber(el.value);
  if (n !== null) return n;
  return String(el.value).trim() === '' ? 0 : fallback;
}

// Wires a −/+ stepper around an editable number. Each change is written
// straight to the set so nothing lives only on screen.
function wireStepper(key, { step, min, onChange }) {
  const input = document.getElementById(`s-${key}`);
  const apply = (value, dir) => {
    const v = Math.max(min, Math.round(value * 100) / 100);
    input.value = formatKg(v);
    if (dir) replayAnimation(input, dir > 0 ? 'tick-up' : 'tick-down');
    onChange(v);
  };
  document.getElementById(`s-${key}-minus`).addEventListener('click', () => apply(readNumber(`s-${key}`, min) - step, -1));
  document.getElementById(`s-${key}-plus`).addEventListener('click', () => apply(readNumber(`s-${key}`, min) + step, 1));
  input.addEventListener('focus', () => input.select());
  input.addEventListener('change', () => apply(readNumber(`s-${key}`, min), 0));
}

function mirror(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function wireControls(exercise, set) {
  if (exercise.mode === MODES.WEIGHTED) {
    wireStepper('weight', {
      step: exercise.increment || 2.5, min: 0,
      onChange: (v) => { mirror('s-row-weight', formatKg(v)); updateSet(set.id, { weight: v }); }
    });
  } else {
    const chips = document.getElementById('s-rung-chips');
    chips.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-rung]');
      if (!chip) return;
      chips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === chip));
      mirror('s-row-rung', chip.dataset.rung);
      updateSet(set.id, { rung: chip.dataset.rung });
    });
  }
  wireStepper('reps', {
    step: 1, min: 0,
    onChange: (v) => { mirror('s-row-reps', v); updateSet(set.id, { reps: v }); }
  });
}

// ---------- note ----------

function noteButtonHtml(set) {
  return set.comment
    ? `<button type="button" class="note-chip" id="s-note">${icon('note')}<span>${escapeHtml(set.comment)}</span></button>`
    : `<button type="button" class="btn-text note-add" id="s-note">${icon('note')}Add note</button>`;
}

function wireNoteButton(set) {
  document.getElementById('s-note').addEventListener('click', () => {
    const sheet = openSheet({
      title: 'Note for this set',
      bodyHtml: `
        <div class="field"><textarea id="ns-text" rows="3" placeholder="e.g. felt easy, left shoulder tight">${escapeHtml(set.comment || '')}</textarea></div>
        <button type="button" class="btn" id="ns-save">Save note</button>
      `
    });
    const text = sheet.body.querySelector('#ns-text');
    setTimeout(() => text.focus(), 320);
    sheet.body.querySelector('#ns-save').addEventListener('click', async () => {
      await updateSet(set.id, { comment: text.value.trim() });
      await sheet.close();
      renderCurrent();
    });
  });
}

// ---------- edit a logged set (tap a done row) ----------

async function openEditSetSheet(setId) {
  const set = await db.sets.get(setId);
  if (!set) return;
  const exercise = await db.exercises.get(set.exerciseId);
  let draft = { weight: set.weight, reps: set.reps, rung: set.rung, duration: set.duration, quality: set.quality || 'Clean' };

  const field = (key, label, value, unit) => `
    <div class="stepper-row">
      <span class="stepper-label">${label}${unit ? ` <span class="stepper-unit">${unit}</span>` : ''}</span>
      <div class="stepper big">
        <button type="button" data-step="${key}" data-dir="-1" aria-label="Less">${icon('minus')}</button>
        <input type="text" class="num" data-field="${key}" inputmode="${key === 'weight' ? 'decimal' : 'numeric'}" value="${value}" aria-label="${label}">
        <button type="button" data-step="${key}" data-dir="1" aria-label="More">${icon('plus')}</button>
      </div>
    </div>`;

  let fieldsHtml;
  if (exercise.mode === MODES.WEIGHTED) {
    fieldsHtml = field('weight', 'Weight', formatKg(draft.weight), 'kg') + field('reps', 'Reps', draft.reps);
  } else if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    fieldsHtml = rungChipsHtml(exercise, draft.rung, 'es-rungs') + field('reps', 'Reps', draft.reps);
  } else {
    fieldsHtml = rungChipsHtml(exercise, draft.rung, 'es-rungs') + field('duration', 'Hold', draft.duration, 's') + `
      <div class="eyebrow ctl-label">Quality</div>
      <div class="chips" id="es-quality">${QUALITIES.map((q) => `<button type="button" class="chip ${q === draft.quality ? 'on' : ''}" data-quality="${q}">${q}</button>`).join('')}</div>`;
  }

  const sheet = openSheet({
    title: `Correct set · ${exercise.name}`,
    bodyHtml: `
      ${fieldsHtml}
      <button type="button" class="btn" id="es-save">Save</button>
      <button type="button" class="btn btn-soft" id="es-unlog">Mark as not done</button>
    `
  });
  const steps = { weight: exercise.increment || 2.5, reps: 1, duration: 5 };
  sheet.body.addEventListener('click', (e) => {
    const stepBtn = e.target.closest('[data-step]');
    if (stepBtn) {
      const key = stepBtn.dataset.step;
      const input = sheet.body.querySelector(`[data-field="${key}"]`);
      const v = Math.max(0, (parseNumber(input.value) ?? 0) + steps[key] * Number(stepBtn.dataset.dir));
      input.value = formatKg(v);
      replayAnimation(input, Number(stepBtn.dataset.dir) > 0 ? 'tick-up' : 'tick-down');
      return;
    }
    const rungChip = e.target.closest('[data-rung]');
    if (rungChip) {
      draft.rung = rungChip.dataset.rung;
      sheet.body.querySelectorAll('[data-rung]').forEach((c) => c.classList.toggle('on', c === rungChip));
      return;
    }
    const qChip = e.target.closest('[data-quality]');
    if (qChip) {
      draft.quality = qChip.dataset.quality;
      sheet.body.querySelectorAll('[data-quality]').forEach((c) => c.classList.toggle('on', c === qChip));
    }
  });
  sheet.body.querySelector('#es-save').addEventListener('click', async () => {
    const changes = {};
    sheet.body.querySelectorAll('[data-field]').forEach((input) => {
      const n = String(input.value).trim() === '' ? 0 : parseNumber(input.value);
      if (n !== null) changes[input.dataset.field] = n;
    });
    if (exercise.mode !== MODES.WEIGHTED) changes.rung = draft.rung;
    if (exercise.mode === MODES.SKILL_HOLD) changes.quality = draft.quality;
    await updateSet(set.id, changes);
    await sheet.close();
    renderCurrent();
  });
  sheet.body.querySelector('#es-unlog').addEventListener('click', async () => {
    await updateSet(set.id, { done: false });
    await sheet.close();
    renderCurrent();
  });
}

// ========== Rest bar (pinned above Log; never moves other controls) ==========

function restBarMarkup(prefix, sec, entering) {
  return `
    <div class="restbar${entering ? ' enter' : ''}" id="${prefix}-rest" role="timer" aria-live="off">
      <div class="restbar-row">
        <div class="restbar-time"><span class="restbar-label">Rest</span><span class="restbar-num" id="${prefix}-rest-time">${formatClock(sec)}</span></div>
        <button type="button" class="restbar-btn" id="${prefix}-rest-minus" aria-label="15 seconds less">−15</button>
        <button type="button" class="restbar-btn" id="${prefix}-rest-plus" aria-label="15 seconds more">+15</button>
        <button type="button" class="restbar-btn restbar-skip" id="${prefix}-rest-skip">Skip</button>
      </div>
      <div class="restbar-track"><div class="restbar-drain" id="${prefix}-rest-drain"></div></div>
    </div>
  `;
}

function restBarHtml() {
  if (!restEndsAt || restEndsAt <= Date.now()) { restEndsAt = null; return ''; }
  const html = restBarMarkup('s', Math.ceil((restEndsAt - Date.now()) / 1000), restEntering);
  restEntering = false;
  return html;
}

async function slideAway(el) {
  if (!el) return;
  el.classList.add('leave');
  await wait(220);
  el.remove();
}

// t: { getEndsAt, setEndsAt, getTotal, setTotal, onEnd, onSkip }
function runRestBar(prefix, t) {
  const el = document.getElementById(`${prefix}-rest`);
  if (!el) return null;
  const timeEl = document.getElementById(`${prefix}-rest-time`);
  const drain = document.getElementById(`${prefix}-rest-drain`);
  const remaining = () => Math.max(0, Math.ceil((t.getEndsAt() - Date.now()) / 1000));
  const update = () => {
    const rem = remaining();
    timeEl.textContent = formatClock(rem);
    drain.style.transform = `scaleX(${Math.max(0, Math.min(1, (t.getEndsAt() - Date.now()) / (t.getTotal() || 1)))})`;
    el.classList.toggle('urgent', rem > 0 && rem <= 3);
  };
  update();

  document.getElementById(`${prefix}-rest-minus`).addEventListener('click', () => {
    t.setEndsAt(Math.max(Date.now() + 1000, t.getEndsAt() - REST_STEP_MS));
    t.setTotal(Math.max(REST_STEP_MS, t.getTotal() - REST_STEP_MS));
    update();
  });
  document.getElementById(`${prefix}-rest-plus`).addEventListener('click', () => {
    t.setEndsAt(t.getEndsAt() + REST_STEP_MS);
    t.setTotal(t.getTotal() + REST_STEP_MS);
    update();
  });

  let handle = null;
  let lastTicked = null;
  const finish = async (skipped) => {
    clearInterval(handle);
    if (!skipped && navigator.vibrate) navigator.vibrate([120, 60, 120]);
    await slideAway(el);
    (skipped ? t.onSkip : t.onEnd)();
  };
  document.getElementById(`${prefix}-rest-skip`).addEventListener('click', () => finish(true));

  handle = setInterval(() => {
    const rem = remaining();
    if (rem > 0 && rem <= 3 && rem !== lastTicked) {
      lastTicked = rem;
      tickRestEnding();
    }
    if (rem <= 0) { finish(false); return; }
    update();
  }, 250);
  return handle;
}

function wireMainRestBar() {
  restInterval = runRestBar('s', {
    getEndsAt: () => restEndsAt,
    setEndsAt: (v) => { restEndsAt = v; },
    getTotal: () => restTotalMs,
    setTotal: (v) => { restTotalMs = v; restDurationMs = v; },
    onEnd: () => { restEndsAt = null; restInterval = null; },
    onSkip: () => { restEndsAt = null; restInterval = null; }
  });
}

// An item's own rest (imported plans carry one) wins; 0 means no rest timer;
// otherwise the running default, which keeps any ±15 adjustment.
function startRest(item) {
  const own = item?.restSeconds;
  if (own === 0) { restEndsAt = null; return; }
  const ms = own > 0 ? own * 1000 : restDurationMs;
  restEndsAt = Date.now() + ms;
  restTotalMs = ms;
  restEntering = true;
}

// ========== Skill-hold auto-cycle (setup -> countdown -> holding -> resting -> repeat) ==========
//
// One confirmation up front (hold time / rest time), then it runs hands-free:
// a 5s lead-in, the hold counts down and auto-logs, rest starts immediately
// with quality chips available, and the next hold starts when rest ends.

function holdFrame(bodyHtml, footHtml, showRest = false) {
  section().innerHTML = frameHtml({ index: holdFlow ? holdFlow.chunkIndex : viewIndex, total: holdFlow ? holdFlow.total : 0, bodyHtml, footHtml, showRest });
  wireFrame();
}

function holdTitleHtml() {
  return `
    <h1 class="sess-title">${titleHtml(holdFlow.exerciseName)}</h1>
    <div class="sess-target">Set ${holdFlow.setNumbers[holdFlow.setIndex]} of ${holdFlow.chunkSize}</div>
  `;
}

async function renderHoldFlow(chunk, chunks, index, currentSet, exercise, item, workoutId) {
  stopIntervalHandles();
  if (!holdFlow || holdFlow.exerciseId !== exercise.id || holdFlow.chunkIndex !== index) {
    holdFlow = null;
    await renderHoldSetup(chunk, chunks, index, currentSet, exercise, item, workoutId);
    return;
  }
  if (holdFlow.phase === 'countdown') renderHoldCountdown();
  else if (holdFlow.phase === 'holding') renderHoldHolding();
  else renderHoldRestPhase();
}

function holdStepperHtml(key, label, value) {
  return `
    <div class="stepper-row">
      <span class="stepper-label">${label}</span>
      <div class="stepper big">
        <button type="button" id="hf-${key}-minus" aria-label="Less">${icon('minus')}</button>
        <span class="num" id="hf-${key}-display">${value}s</span>
        <button type="button" id="hf-${key}-plus" aria-label="More">${icon('plus')}</button>
      </div>
    </div>
  `;
}

async function renderHoldSetup(chunk, chunks, index, currentSet, exercise, item, workoutId) {
  if (!holdSetupDraft || holdSetupDraft.exerciseId !== exercise.id) {
    const planned = item.exerciseId === exercise.id;
    holdSetupDraft = {
      exerciseId: exercise.id,
      holdSeconds: currentSet.duration || (planned ? item.targetDuration : 20) || 20,
      restSeconds: item.restSeconds ?? Math.round(restDurationMs / 1000)
    };
  }
  const exerciseCache = { [exercise.id]: exercise };
  const rows = [];
  for (let i = 0; i < chunk.length; i++) {
    const s = chunk[i];
    if (!exerciseCache[s.exerciseId]) exerciseCache[s.exerciseId] = await db.exercises.get(s.exerciseId);
    const other = s.exerciseId !== exercise.id ? exerciseCache[s.exerciseId].name : null;
    rows.push(setRowHtml(s, s.id === currentSet.id, exerciseCache[s.exerciseId], i + 1, other));
  }
  justLoggedSetId = null;

  const bodyHtml = `
    ${firstWorkoutHintHtml('holdSetup')}
    ${await headerInfoHtml(exercise, item, chunks, index)}
    <div class="set-list">${rows.join('')}</div>
    <div class="card log-panel">
      ${exercise.rungs.length > 1 ? rungChipsHtml(exercise, currentSet.rung, 'hf-rungs') : ''}
      ${holdStepperHtml('hold', 'Hold time', holdSetupDraft.holdSeconds)}
      ${holdStepperHtml('rest', 'Rest between', holdSetupDraft.restSeconds)}
      <div class="log-panel-sound">${soundToggleHtml('hf-sound-toggle')}</div>
    </div>
    <div class="sess-secondary">
      <button type="button" class="btn-text" id="hf-skip">Skip set</button>
      <button type="button" class="btn-text" id="hf-swap">Swap exercise</button>
    </div>
  `;
  section().innerHTML = frameHtml({ index, total: chunks.length, bodyHtml, footHtml: `<button type="button" class="btn btn-log" id="hf-start">Start holds</button>` });
  wireFrame();
  wireFirstWorkoutHint();
  wireSoundToggle('hf-sound-toggle');
  section().querySelectorAll('[data-unskip]').forEach((row) => row.addEventListener('click', () => handleUnskip(row.dataset.unskip)));
  section().querySelectorAll('[data-edit-set]').forEach((row) => row.addEventListener('click', () => openEditSetSheet(row.dataset.editSet)));

  let rung = currentSet.rung;
  const rungChips = document.getElementById('hf-rungs');
  if (rungChips) {
    rungChips.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-rung]');
      if (!chip) return;
      rung = chip.dataset.rung;
      rungChips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === chip));
      updateSet(currentSet.id, { rung });
    });
  }
  const bump = (key, delta, min) => {
    holdSetupDraft[key] = Math.max(min, holdSetupDraft[key] + delta);
    const el = document.getElementById(`hf-${key === 'holdSeconds' ? 'hold' : 'rest'}-display`);
    el.textContent = `${holdSetupDraft[key]}s`;
    replayAnimation(el, delta > 0 ? 'tick-up' : 'tick-down');
  };
  document.getElementById('hf-hold-minus').addEventListener('click', () => bump('holdSeconds', -5, 5));
  document.getElementById('hf-hold-plus').addEventListener('click', () => bump('holdSeconds', 5, 5));
  document.getElementById('hf-rest-minus').addEventListener('click', () => bump('restSeconds', -15, 0));
  document.getElementById('hf-rest-plus').addEventListener('click', () => bump('restSeconds', 15, 15));
  document.getElementById('hf-swap').addEventListener('click', () => openSwapSheet(index));
  document.getElementById('hf-skip').addEventListener('click', () => handleSkipSet(currentSet));
  document.getElementById('hf-start').addEventListener('click', () => {
    primeSound();
    const open = chunk.filter(isUnresolved);
    if (holdSetupDraft.restSeconds > 0 && item.restSeconds == null) restDurationMs = holdSetupDraft.restSeconds * 1000;
    restEndsAt = null;
    holdFlow = {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      chunkIndex: index,
      total: chunks.length,
      chunkSize: chunk.length,
      setIds: open.map((s) => s.id),
      setNumbers: open.map((s) => chunk.indexOf(s) + 1),
      rung,
      holdSeconds: holdSetupDraft.holdSeconds,
      restSeconds: holdSetupDraft.restSeconds,
      phase: 'countdown',
      setIndex: 0,
      countdownValue: 5,
      workoutId
    };
    holdSetupDraft = null;
    renderHoldCountdown();
  });
}

function renderHoldCountdown() {
  stopIntervalHandles();
  holdFrame(`
    ${holdTitleHtml()}
    <div class="hold-countdown">
      <div class="hold-countdown-num" id="hf-countdown-num">${holdFlow.countdownValue}</div>
      <div class="hold-caption">get ready…</div>
    </div>
  `, `<button type="button" class="btn btn-soft btn-log" id="hf-skip-set">Skip this set</button>`);
  document.getElementById('hf-skip-set').addEventListener('click', skipCurrentHoldSet);

  holdFlowInterval = setInterval(() => {
    holdFlow.countdownValue -= 1;
    if (holdFlow.countdownValue <= 0) {
      clearInterval(holdFlowInterval);
      holdFlowInterval = null;
      holdFlow.phase = 'holding';
      holdFlow.phaseEndsAt = Date.now() + holdFlow.holdSeconds * 1000;
      renderHoldHolding();
      return;
    }
    const el = document.getElementById('hf-countdown-num');
    if (el) { el.textContent = holdFlow.countdownValue; replayAnimation(el, 'tick-down'); }
  }, 1000);
}

async function skipCurrentHoldSet() {
  stopIntervalHandles();
  await updateSet(holdFlow.setIds[holdFlow.setIndex], { skipped: true });
  if (holdFlow.setIndex + 1 < holdFlow.setIds.length) {
    holdFlow.setIndex += 1;
    holdFlow.phase = 'countdown';
    holdFlow.countdownValue = 5;
    renderHoldCountdown();
  } else {
    holdFlow = null;
    await advanceIfChunkResolved();
    await renderCurrent();
  }
}

function renderHoldHolding() {
  stopIntervalHandles();
  const remaining = Math.max(0, Math.ceil((holdFlow.phaseEndsAt - Date.now()) / 1000));
  holdFrame(`
    ${holdTitleHtml()}
    <div class="dial">
      <svg width="190" height="190" viewBox="0 0 150 150">
        <circle cx="75" cy="75" r="66" class="dial-track" stroke-width="7" fill="none"/>
        <circle id="hf-ring" cx="75" cy="75" r="66" class="dial-arc" stroke-width="7" fill="none" stroke-dasharray="${DIAL_CIRCUMFERENCE}" stroke-dashoffset="${DIAL_CIRCUMFERENCE}" stroke-linecap="round"/>
      </svg>
      <div class="t"><span class="big" id="hf-hold-num">${remaining}s</span><span class="sm">${escapeHtml(holdFlow.rung || '')} · holding</span></div>
    </div>
  `, `<button type="button" class="btn btn-ghost btn-clay btn-log" id="hf-stop-early">Stop hold</button>`);
  document.getElementById('hf-stop-early').addEventListener('click', () => {
    stopIntervalHandles();
    const rem = Math.max(0, Math.ceil((holdFlow.phaseEndsAt - Date.now()) / 1000));
    completeHold(Math.max(1, holdFlow.holdSeconds - rem));
  });

  let lastTicked = null;
  holdFlowInterval = setInterval(() => {
    const rem = Math.max(0, Math.ceil((holdFlow.phaseEndsAt - Date.now()) / 1000));
    const numEl = document.getElementById('hf-hold-num');
    const ring = document.getElementById('hf-ring');
    if (numEl) numEl.textContent = `${rem}s`;
    if (ring) {
      const progress = Math.min(1, (holdFlow.holdSeconds - rem) / holdFlow.holdSeconds);
      ring.style.strokeDashoffset = DIAL_CIRCUMFERENCE * (1 - progress);
    }
    if (rem > 0 && rem <= 3 && rem !== lastTicked) {
      lastTicked = rem;
      tickHoldEnding();
    }
    if (rem <= 0) {
      clearInterval(holdFlowInterval);
      holdFlowInterval = null;
      completeHold(holdFlow.holdSeconds);
    }
  }, 200);
}

// Writes the set the instant a hold ends (target or "Stop hold"), then
// moves straight into resting — no manual "Log set" tap in this flow.
async function completeHold(actualSeconds) {
  const setId = holdFlow.setIds[holdFlow.setIndex];
  const { exerciseId, workoutId, rung } = holdFlow;
  try {
    let preState = { state: 'holding' };
    try { preState = await getProgressionState(exerciseId, workoutId); } catch (err) { console.error('Progression check failed:', err); }

    await updateSet(setId, { done: true, duration: actualSeconds, rung, quality: 'Clean' });
    if (rung) await carryForward(setId, { rung });

    let postState = { state: 'holding' };
    try { postState = await getProgressionState(exerciseId, workoutId); } catch (err) { console.error('Progression check failed:', err); }

    if (preState.state !== 'ready' && postState.state === 'ready') {
      const exercise = await db.exercises.get(exerciseId);
      holdFlow = null;
      await advanceIfChunkResolved();
      renderLevelUp(exercise, workoutId, postState);
      return;
    }

    holdFlow.phase = 'resting';
    holdFlow.lastLoggedSetId = setId;
    holdFlow.lastLoggedDuration = actualSeconds;
    holdFlow.lastLoggedQuality = 'Clean';
    holdFlow.restTotalMs = holdFlow.restSeconds * 1000;
    holdFlow.phaseEndsAt = Date.now() + holdFlow.restTotalMs;
    holdFlow.restEntering = true;
    renderHoldRestPhase();
  } catch (err) {
    console.error('Failed to log that hold:', err);
    noticeSheet({ title: "Couldn't save that hold", message: "Something went wrong. If the hold isn't ticked in the list, try it again." });
  }
}

function renderHoldRestPhase() {
  stopIntervalHandles();
  const isLast = holdFlow.setIndex + 1 >= holdFlow.setIds.length;
  const remaining = Math.max(0, Math.ceil((holdFlow.phaseEndsAt - Date.now()) / 1000));
  holdFrame(`
    <h1 class="sess-title">${titleHtml(holdFlow.exerciseName)}</h1>
    <div class="sess-target">Set ${holdFlow.setNumbers[holdFlow.setIndex]} of ${holdFlow.chunkSize} logged · ${holdFlow.lastLoggedDuration}s</div>
    <div class="card log-panel">
      <div class="eyebrow ctl-label">How did that hold feel?</div>
      <div class="chips" id="hf-quality-chips">
        ${QUALITIES.map((q) => `<button type="button" class="chip ${q === holdFlow.lastLoggedQuality ? 'on' : ''}" data-quality="${q}">${q}</button>`).join('')}
      </div>
    </div>
    <div class="sess-upnext">${isLast ? 'Last set of this exercise' : `Next · set ${holdFlow.setNumbers[holdFlow.setIndex + 1]} of ${holdFlow.chunkSize} starts when rest ends`}</div>
  `, restBarMarkup('hf', remaining, holdFlow.restEntering));
  holdFlow.restEntering = false;

  document.getElementById('hf-quality-chips').addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-quality]');
    if (!chip) return;
    document.querySelectorAll('#hf-quality-chips .chip').forEach((c) => c.classList.toggle('on', c === chip));
    holdFlow.lastLoggedQuality = chip.dataset.quality;
    try { await updateSet(holdFlow.lastLoggedSetId, { quality: chip.dataset.quality }); } catch (err) { console.error('Failed to update quality:', err); }
  });

  holdFlowInterval = runRestBar('hf', {
    getEndsAt: () => holdFlow.phaseEndsAt,
    setEndsAt: (v) => { holdFlow.phaseEndsAt = v; },
    getTotal: () => holdFlow.restTotalMs,
    setTotal: (v) => { holdFlow.restTotalMs = v; holdFlow.restSeconds = Math.round(v / 1000); },
    onEnd: advanceAfterHoldRest,
    onSkip: advanceAfterHoldRest
  });
}

async function advanceAfterHoldRest() {
  stopIntervalHandles();
  if (!holdFlow) return;
  if (holdFlow.setIndex + 1 < holdFlow.setIds.length) {
    holdFlow.setIndex += 1;
    holdFlow.phase = 'holding';
    holdFlow.phaseEndsAt = Date.now() + holdFlow.holdSeconds * 1000;
    renderHoldHolding();
  } else {
    holdFlow = null;
    await advanceIfChunkResolved();
    await renderCurrent();
  }
}

// ========== Actions ==========

// After the shown exercise has no sets left, move on to the next unfinished one.
// A state passed in must have been read after the last write.
async function advanceIfChunkResolved(state) {
  const { chunks } = state ?? await loadState();
  if (!chunks || chunks[viewIndex]?.some(isUnresolved)) return false;
  const next = nextOpenChunk(chunks, viewIndex);
  if (next === -1) return false;
  await slideOut('fwd');
  viewIndex = next;
  slideDir = 'fwd';
  return true;
}

// After a set is logged, the later unlogged sets of the same exercise block
// pick up what was just used, so a change (e.g. 30 → 32.5 kg) sticks. Kept to
// one block so an exercise listed twice in a day keeps each block's own values.
// A given state may be read before the logged set's own write: chunks come
// from counting rows, and that write changes no other row.
async function carryForward(loggedSetId, fields, state) {
  const { chunks } = state ?? await loadState();
  const chunk = chunks?.find((c) => c.some((s) => s.id === loggedSetId));
  if (!chunk) return;
  const logged = chunk.find((s) => s.id === loggedSetId);
  const later = chunk.filter((s) => s.exerciseId === logged.exerciseId && s.order > logged.order && isUnresolved(s));
  await updateSets(later.map((s) => s.id), fields);
}

async function handleLogSet(set, exercise, workoutId, item) {
  try {
    primeSound();
    const fields = { reps: readNumber('s-reps', set.reps) };
    if (exercise.mode === MODES.WEIGHTED) fields.weight = readNumber('s-weight', set.weight);
    else fields.rung = section().querySelector('#s-rung-chips .chip.on')?.dataset.rung ?? set.rung;

    // Check the progression state before and after this write — if it just
    // crossed into "ready," this is the exact moment to celebrate (fires once).
    // Wrapped defensively: a problem here must never block the set from being logged.
    let preState = { state: 'holding' };
    try { preState = await getProgressionState(exercise.id, workoutId); } catch (err) { console.error('Progression check failed:', err); }

    const beforeWrite = await loadState();
    await updateSet(set.id, { done: true, ...fields });
    await carryForward(set.id, fields, beforeWrite);
    justLoggedSetId = set.id;
    startRest(item);

    let postState = { state: 'holding' };
    try { postState = await getProgressionState(exercise.id, workoutId); } catch (err) { console.error('Progression check failed:', err); }

    let latest = await loadState();
    const chunkDone = !latest.chunks[viewIndex].some(isUnresolved);
    if (chunkDone) {
      // Let the check pop land on this exercise before sliding to the next.
      await renderCurrent(latest);
      await wait(380);
      // Read again: a tap during the pause may have written.
      latest = await loadState();
      if (await advanceIfChunkResolved(latest)) latest = await loadState();
    }

    if (preState.state !== 'ready' && postState.state === 'ready') {
      renderLevelUp(exercise, workoutId, postState);
      return;
    }
    await renderCurrent(latest);
  } catch (err) {
    console.error('Failed to log set:', err);
    noticeSheet({ title: "Couldn't save that set", message: "Something went wrong. If the set isn't ticked in the list, tap Log set again." });
  }
}

async function handleSkipSet(set) {
  try {
    await updateSet(set.id, { skipped: true });
    await advanceIfChunkResolved();
    await renderCurrent();
  } catch (err) {
    console.error('Failed to skip set:', err);
    noticeSheet({ title: "Couldn't skip that set", message: 'Nothing was changed. Please try again.' });
  }
}

async function handleUnskip(setId) {
  await updateSet(setId, { skipped: false });
  await renderCurrent();
}

// ========== Swap sheet ==========

async function openSwapSheet(index) {
  const all = await db.exercises.orderBy('name').toArray();
  const sheet = openSheet({
    title: 'Swap for…',
    bodyHtml: `
      <p class="sheet-note">Replaces the not-yet-logged sets this session only. Your program stays as it is.</p>
      <div class="field"><input type="text" id="sw-search" placeholder="Search exercises" autocomplete="off"></div>
      <div class="sheet-list" id="sw-list"></div>
    `
  });
  const list = sheet.body.querySelector('#sw-list');
  const renderList = (q) => {
    const filtered = all.map((ex) => ({ ex, match: searchMatch(ex, q) })).filter(({ match }) => match);
    list.innerHTML = filtered.length === 0
      ? '<div class="empty-state">No matches.</div>'
      : filtered.map(({ ex, match }) => `
          <button type="button" class="lrow tap" data-swap-pick="${ex.id}">
            ${modeIconHtml(ex.mode)}
            <span class="tt"><span class="a">${escapeHtml(ex.name)}</span><span class="b">${modeLabel(ex.mode)}${match.level ? ` · Level: ${escapeHtml(match.level)}` : ''}</span></span>
          </button>
        `).join('');
  };
  renderList('');
  sheet.body.querySelector('#sw-search').addEventListener('input', (e) => renderList(e.target.value));
  list.addEventListener('click', async (e) => {
    const row = e.target.closest('[data-swap-pick]');
    if (!row) return;
    await sheet.close();
    performSwap(index, row.dataset.swapPick);
  });
}

async function performSwap(index, newExerciseId) {
  try {
    const { session, sets } = await loadState();
    const chunk = buildChunks(session.targetsSnapshot, sets)[index];
    const newExercise = await db.exercises.get(newExerciseId);
    const previous = await previousSetsCached(newExerciseId);
    let slot = 0;
    for (const set of chunk) {
      if (!isUnresolved(set)) continue;
      await updateSet(set.id, {
        exerciseId: newExerciseId,
        weight: null, reps: null, rung: null, duration: null, quality: null,
        ...prefillForSlot(newExercise, null, slot++, previous)
      });
    }
    holdFlow = null;
    holdSetupDraft = null;
    await renderCurrent();
  } catch (err) {
    console.error('Failed to swap exercise:', err);
    noticeSheet({ title: "Couldn't swap the exercise", message: 'Your workout is unchanged. Please try again.' });
  }
}

// ========== Level-up takeover (the one loud moment) ==========

function particlesHtml() {
  const colors = ['var(--gold)', '#EFF2EA', '#A9BBA8'];
  let html = '';
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.3;
    const dist = 70 + (i % 3) * 18;
    html += `<span class="lu-particle" style="--dx:${Math.round(Math.cos(angle) * dist)}px;--dy:${Math.round(Math.sin(angle) * dist)}px;--c:${colors[i % 3]};--d:${(i % 4) * 40}ms"></span>`;
  }
  return html;
}

function renderLevelUp(exercise, workoutId, state) {
  stopIntervalHandles();
  closeActiveSheet();
  const { suggestion } = state;
  const isWeight = suggestion.kind === 'weight';
  const headline = isWeight ? 'Time to add<br>weight' : "You've earned<br>the next level";
  const fromLabel = isWeight ? `${formatKg(suggestion.from)} kg` : escapeHtml(suggestion.from);
  const toLabel = suggestion.to == null ? null : (isWeight ? `${formatKg(suggestion.to)} kg` : escapeHtml(suggestion.to));

  section().innerHTML = `
    <div class="takeover">
      <div class="lu-burst" aria-hidden="true">${particlesHtml()}</div>
      <div class="ring">
        <svg class="ring-draw" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47"/></svg>
        ${icon('arrowUp', 'ring-arrow')}
      </div>
      <div class="eyebrow">Ready to progress · ${escapeHtml(exercise.name)}</div>
      <h2>${headline}</h2>
      <p>${escapeHtml(state.justification)}</p>
      <div class="rung-move">
        <span class="fr">${fromLabel}</span>
        ${toLabel ? `<span class="arrow">→</span><span class="to">${toLabel}</span>` : ''}
      </div>
      ${toLabel ? `<button type="button" class="btn" id="lu-apply">${isWeight ? `Bump to ${toLabel}` : `Move up to ${toLabel}`}</button>` : ''}
      <button type="button" class="later" id="lu-later">${toLabel ? `Stay at ${fromLabel} for now` : 'Continue'}</button>
    </div>
  `;
  chimeLevelUp();

  const applyBtn = document.getElementById('lu-apply');
  if (applyBtn) {
    applyBtn.addEventListener('click', async () => {
      await applyProgression(exercise.id, workoutId, suggestion);
      renderCurrent();
    });
  }
  document.getElementById('lu-later').addEventListener('click', () => renderCurrent());
}

// ========== Completion summary ==========

// The most recent earlier session of the same day with something logged.
async function previousSessionOfDay(session) {
  const sessions = (await db.sessions.where('workoutId').equals(session.workoutId).toArray())
    .filter((s) => s.id !== session.id && s.date <= session.date);
  const allSets = sessions.length ? await db.sets.where('sessionId').anyOf(sessions.map((s) => s.id)).toArray() : [];
  const setsBySession = groupSetsBySession(allSets);
  const withSets = [];
  for (const s of sessions) {
    const own = setsBySession[s.id] ?? [];
    const sets = own.filter((x) => x.done).sort((a, b) => a.order - b.order);
    if (sets.length > 0) withSets.push({ session: s, sets, lastActivity: lastActivityAt(s, own) });
  }
  withSets.sort(compareNewestFirst);
  return withSets.find((x) => x.session.date < session.date || x.lastActivity < session.modifiedAt) ?? null;
}

async function renderCompletion(session, sets, items) {
  leaveSessionScreen();
  const workout = await db.workouts.get(session.workoutId);
  const doneSets = sets.filter((s) => s.done);
  if (doneSets.length === 0) { exitSession(); return; }

  const exerciseIds = [...new Set(doneSets.map((s) => s.exerciseId))];
  const exerciseList = (await db.exercises.bulkGet(exerciseIds)).filter(Boolean);
  const exerciseById = Object.fromEntries(exerciseList.map((e) => [e.id, e]));

  const chunks = buildChunks(items, sets);
  let atTarget = 0;
  let comparable = 0;
  chunks.forEach((chunk, i) => {
    for (const set of chunk) {
      if (!set.done || set.exerciseId !== items[i].exerciseId) continue;
      comparable++;
      if (hitsTarget(set, items[i], exerciseById[set.exerciseId])) atTarget++;
    }
  });

  const totals = workoutTotals(doneSets, exerciseById);
  const volume = totals.kg;
  const prev = await previousSessionOfDay(session);
  let volumeDelta = null;
  const improved = [];
  if (prev) {
    const prevExerciseIds = [...new Set(prev.sets.map((s) => s.exerciseId))];
    for (const id of prevExerciseIds) {
      if (!exerciseById[id]) exerciseById[id] = await db.exercises.get(id);
    }
    const prevVolume = workoutTotals(prev.sets, exerciseById).kg;
    if (prevVolume > 0 || volume > 0) volumeDelta = volume - prevVolume;
    for (const ex of exerciseList) {
      const thisSets = doneSets.filter((s) => s.exerciseId === ex.id);
      const lastSets = prev.sets.filter((s) => s.exerciseId === ex.id);
      if (thisSets.length && lastSets.length && compareSessions(ex, thisSets, lastSets) > 0) improved.push(ex.name);
    }
  }

  // Personal records: this session's best set beats every earlier logged set.
  const prs = [];
  for (const ex of exerciseList) {
    const earlier = (await db.sets.where('exerciseId').equals(ex.id).toArray())
      .filter((s) => s.done && s.sessionId !== session.id);
    if (earlier.length === 0) continue;
    const thisTime = bestSet(ex, doneSets.filter((s) => s.exerciseId === ex.id));
    const allTime = bestSet(ex, earlier);
    if (thisTime && compareSets(ex, thisTime, allTime) > 0) {
      prs.push({
        name: ex.name,
        text: formatSet(ex, thisTime, { added: isAddedLoad(items, ex.id) }),
        levelUp: isLevelUp(ex, thisTime, allTime)
      });
    }
  }

  const times = doneSets.map((s) => s.modifiedAt).filter(Boolean);
  const minutes = times.length > 1 ? Math.round((Math.max(...times) - Math.min(...times)) / 60000) : 0;
  const durationText = minutes >= 1 && minutes < 300 ? ` · ${minutes} min` : '';

  const deltaHtml = volumeDelta == null
    ? ''
    : Math.round(volumeDelta) === 0
      ? '<span class="delta same">Same as last time</span>'
      : `<span class="delta ${volumeDelta > 0 ? 'up' : 'down'}">${volumeDelta > 0 ? '▲' : '▼'} ${Math.abs(Math.round(volumeDelta)).toLocaleString()} kg vs last time</span>`;
  const calisthenicsTileClass = totals.reps > 0 && totals.seconds > 0 ? 'stat' : 'stat stat-wide';

  section().classList.remove('flush');
  section().innerHTML = `
    <div class="complete-wrap">
      <div class="complete-mark" aria-hidden="true">${icon('check')}</div>
      <div class="eyebrow">Session complete</div>
      <h1 class="complete-title">${escapeHtml(workout?.name ?? 'Workout')}</h1>
      <div class="h-sub">${escapeHtml(humanDate(session.date))}${durationText}</div>

      <div class="stat-grid">
        <div class="stat"><span class="stat-num" id="c-sets">${doneSets.length}</span><span class="stat-label">sets logged</span></div>
        <div class="stat"><span class="stat-num" id="c-target">${atTarget}</span><span class="stat-label">of ${comparable} on target</span></div>
        ${volume > 0 ? `<div class="stat stat-wide"><span class="stat-num" id="c-volume">${Math.round(volume).toLocaleString()}</span><span class="stat-label">kg total volume ${deltaHtml}</span></div>` : ''}
        ${totals.reps > 0 ? `<div class="${calisthenicsTileClass}"><span class="stat-num" id="c-reps">${totals.reps.toLocaleString()}</span><span class="stat-label">bodyweight reps</span></div>` : ''}
        ${totals.seconds > 0 ? `<div class="${calisthenicsTileClass}"><span class="stat-num" id="c-hold">${Math.round(totals.seconds).toLocaleString()}</span><span class="stat-label">seconds held</span></div>` : ''}
      </div>

      ${prs.length > 0 ? `
        <div class="card complete-card">
          <div class="eyebrow eyebrow-gold">Personal records</div>
          ${prs.map((p, i) => `<div class="pr-row" style="--i:${i}"><span class="pill pill-gold">${p.levelUp ? 'Level-up' : 'PR'}</span><span class="pr-name">${escapeHtml(p.name)}</span><span class="pr-val">${escapeHtml(p.text)}</span></div>`).join('')}
        </div>
      ` : ''}
      ${improved.length > 0 ? `
        <div class="card complete-card">
          <div class="eyebrow">Better than last time</div>
          <div class="complete-list">${improved.map((n) => escapeHtml(n)).join(' · ')}</div>
        </div>
      ` : prev ? '' : '<div class="note complete-first">First time logging this day — next time you\'ll see how it compares.</div>'}

      <button type="button" class="btn complete-done" id="s-done">Back to Today</button>
    </div>
  `;

  countUp(document.getElementById('c-sets'), doneSets.length);
  countUp(document.getElementById('c-target'), atTarget);
  countUp(document.getElementById('c-volume'), Math.round(volume));
  countUp(document.getElementById('c-reps'), totals.reps);
  countUp(document.getElementById('c-hold'), Math.round(totals.seconds));
  document.getElementById('s-done').addEventListener('click', () => exitSession({ finished: true }));
}
