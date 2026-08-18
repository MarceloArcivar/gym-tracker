// Live logging session: one exercise at a time, all three mode shapes,
// pre-fill / never-blank, mark done/skip, auto-advance, rest timer,
// skill-hold stopwatch, per-set note, mid-session swap.
import { db, getLastLoggedSet, createSession, getSetsForSession, createSets, updateSet } from './db.js';
import { getProgressionState, applyProgression } from './progression.js';
import { MODES, escapeHtml, modeLabel, newId, now, todayString } from './util.js';
import { primeSound, tickHoldEnding, tickRestEnding, soundToggleHtml, wireSoundToggle } from './sound.js';

const section = () => document.getElementById('screen-session');

const DEFAULT_REST_MS = 120000; // 2 minutes
const REST_STEP_MS = 15000;

// ---- module-scoped ephemeral UI state (not persisted; a reload resets it) ----
let restEndsAt = null;
let restInterval = null;
let restDurationMs = DEFAULT_REST_MS; // adjustable in-session via the pill's +/- controls
let lastActiveIndex = null; // used to clear rest when the exercise changes
let stopwatchRunning = false;
let stopwatchStartedAt = null;
let stopwatchInterval = null;
let swapSearch = '';
let beforeUnloadHandler = null;

// ---- skill-hold auto-cycle state (setup -> countdown -> holding -> resting -> repeat) ----
let holdFlow = null;
let holdFlowInterval = null;
let holdSetupDraft = null;

// ========== Data helpers ==========

// "Never a blank set": pre-fill from the most recent time this exact exercise
// was logged anywhere; fall back to the workout's target if it never has been.
async function prefillFields(exercise, fallbackTarget) {
  const last = await getLastLoggedSet(exercise.id);
  if (last) {
    if (exercise.mode === MODES.WEIGHTED) return { weight: last.weight, reps: last.reps };
    if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) return { rung: last.rung, reps: last.reps };
    return { rung: last.rung, duration: last.duration, quality: last.quality || 'Clean' };
  }
  if (fallbackTarget) {
    if (exercise.mode === MODES.WEIGHTED) return { weight: fallbackTarget.weight, reps: fallbackTarget.reps };
    if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) return { rung: fallbackTarget.targetRung, reps: fallbackTarget.targetReps };
    return { rung: fallbackTarget.targetRung, duration: fallbackTarget.targetDuration, quality: 'Clean' };
  }
  if (exercise.mode === MODES.WEIGHTED) return { weight: 0, reps: 8 };
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) return { rung: exercise.rungs[0], reps: 5 };
  return { rung: exercise.rungs[0], duration: 20, quality: 'Clean' };
}

async function createSessionAndSets(workoutId) {
  const workout = await db.workouts.get(workoutId);
  const targetsSnapshot = JSON.parse(JSON.stringify(workout.exercises));
  const session = await createSession({
    workoutId, programId: workout.programId, date: todayString(), targetsSnapshot
  });

  const setsToCreate = [];
  let order = 0;
  for (const item of targetsSnapshot) {
    const exercise = await db.exercises.get(item.exerciseId);
    const fields = await prefillFields(exercise, item);
    for (let i = 0; i < item.sets; i++) {
      setsToCreate.push({
        id: newId(), sessionId: session.id, exerciseId: item.exerciseId, order: order++,
        done: false, skipped: false, comment: '', modifiedAt: now(),
        ...fields
      });
    }
  }
  await createSets(setsToCreate);
  return session;
}

// Resumes an in-progress session for this workout if one exists (so closing
// mid-session and coming back never creates a duplicate); otherwise starts fresh.
export async function getOrCreateSessionForWorkout(workoutId) {
  const sessions = await db.sessions.where('workoutId').equals(workoutId).toArray();
  sessions.sort((a, b) => b.modifiedAt - a.modifiedAt);
  for (const s of sessions) {
    const sets = await getSetsForSession(s.id);
    if (sets.some((x) => !x.done && !x.skipped)) return s;
  }
  return createSessionAndSets(workoutId);
}

// Splits the session's flat, order-sorted sets back into per-exercise groups
// matching the targetsSnapshot's item order and set counts.
function buildChunks(items, sets) {
  let idx = 0;
  return items.map((item) => {
    const chunk = sets.slice(idx, idx + item.sets);
    idx += item.sets;
    return chunk;
  });
}

function rungIndex(exercise, rungName) {
  return (exercise.rungs || []).indexOf(rungName);
}

function hitsTarget(set, item, exercise) {
  if (exercise.mode === MODES.WEIGHTED) {
    return set.weight >= item.weight && set.reps >= item.reps;
  }
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    return rungIndex(exercise, set.rung) >= rungIndex(exercise, item.targetRung) && set.reps >= item.targetReps;
  }
  return rungIndex(exercise, set.rung) >= rungIndex(exercise, item.targetRung) && set.duration >= item.targetDuration;
}

// ========== Rendering ==========

export async function renderSessionScreen(sessionId, onExit) {
  document.querySelectorAll('.screen').forEach((el) => {
    el.hidden = el.id !== 'screen-session';
  });
  document.getElementById('tab-bar').hidden = true;
  lastActiveIndex = null;

  // Every set write already saves immediately, so nothing is ever lost —
  // this is just a native "are you sure" if the tab is closed mid-workout.
  beforeUnloadHandler = (e) => { e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', beforeUnloadHandler);

  await renderCurrent(sessionId, onExit);
}

function leaveSessionScreen() {
  if (beforeUnloadHandler) {
    window.removeEventListener('beforeunload', beforeUnloadHandler);
    beforeUnloadHandler = null;
  }
  stopIntervalHandles();
  restEndsAt = null;
  holdFlow = null;
  holdSetupDraft = null;
}

function stopIntervalHandles() {
  if (restInterval) { clearInterval(restInterval); restInterval = null; }
  if (stopwatchInterval) { clearInterval(stopwatchInterval); stopwatchInterval = null; }
  if (holdFlowInterval) { clearInterval(holdFlowInterval); holdFlowInterval = null; }
}

function resetStopwatchState() {
  stopwatchRunning = false;
  stopwatchStartedAt = null;
  if (stopwatchInterval) { clearInterval(stopwatchInterval); stopwatchInterval = null; }
}

async function renderCurrent(sessionId, onExit) {
  stopIntervalHandles();
  const session = await db.sessions.get(sessionId);
  if (!session) { onExit(); return; }

  const sets = await getSetsForSession(sessionId);
  const items = session.targetsSnapshot;
  const chunks = buildChunks(items, sets);
  const activeIndex = chunks.findIndex((chunk) => chunk.some((s) => !s.done && !s.skipped));

  // Rest is tied to the exercise you just finished a set of — moving on to
  // a different exercise clears it rather than letting it bleed across.
  if (lastActiveIndex !== null && activeIndex !== lastActiveIndex) {
    restEndsAt = null;
    holdFlow = null;
    holdSetupDraft = null;
  }
  lastActiveIndex = activeIndex;

  if (activeIndex === -1) {
    await renderCompletion(session, sets, items, onExit);
  } else {
    await renderExercise(session, chunks, activeIndex, sessionId, onExit);
  }
}

async function renderExercise(session, chunks, activeIndex, sessionId, onExit) {
  const chunk = chunks[activeIndex];
  const currentSet = chunk.find((s) => !s.done && !s.skipped);
  const currentExercise = await db.exercises.get(currentSet.exerciseId);
  const targetItem = session.targetsSnapshot[activeIndex];

  if (currentExercise.mode === MODES.SKILL_HOLD) {
    renderHoldFlow(chunk, chunks.length, activeIndex, currentSet, currentExercise, targetItem, session.workoutId, sessionId, onExit);
    return;
  }

  resetStopwatchState();
  const exerciseCache = {};
  const rowsHtml = [];
  for (let i = 0; i < chunk.length; i++) {
    const s = chunk[i];
    if (!exerciseCache[s.exerciseId]) exerciseCache[s.exerciseId] = await db.exercises.get(s.exerciseId);
    const otherExerciseName = s.exerciseId !== currentSet.exerciseId ? exerciseCache[s.exerciseId].name : null;
    rowsHtml.push(setRowHtml(s, s.id === currentSet.id, exerciseCache[s.exerciseId], i + 1, otherExerciseName));
  }

  const nextItem = session.targetsSnapshot[activeIndex + 1];
  let upNextHtml = '';
  if (nextItem) {
    const nextExercise = await db.exercises.get(nextItem.exerciseId);
    upNextHtml = `<div class="h-sub" style="opacity:.65">Up next: ${escapeHtml(nextExercise.name)}</div>`;
  }

  section().innerHTML = `
    <button class="btn-ghost btn btn-small" id="s-end-early" style="width:auto;margin-bottom:10px">‹ End workout early</button>
    ${restPillHtml()}
    <div class="ex-head"><span class="n">${escapeHtml(currentExercise.name)}</span><span class="c">Exercise ${activeIndex + 1}/${chunks.length}</span></div>
    <div class="h-sub">${targetSublineText(targetItem, currentExercise)}</div>
    ${upNextHtml}
    ${rowsHtml.join('')}
    ${modePanelHtml(currentExercise, currentSet, targetItem)}
    <div class="field" style="margin-top:6px">
      <label class="fl">Note (optional)</label>
      <input type="text" id="s-note" value="${escapeHtml(currentSet.comment || '')}" placeholder="Add a note for this set">
    </div>
    <button class="btn" id="s-log" style="margin-top:6px">Log set ✓</button>
    <div class="btn-row">
      <button class="btn btn-soft" id="s-skip">Skip set</button>
      <button class="btn btn-soft" id="s-swap">Swap exercise</button>
    </div>
  `;

  document.getElementById('s-end-early').addEventListener('click', () => {
    if (confirm("End this workout now? Everything you've logged so far is saved — you can resume this session later from Today.")) {
      leaveSessionScreen();
      onExit();
    }
  });
  wireRestPill(sessionId, onExit);
  wireModePanel(currentExercise);
  section().querySelectorAll('[data-unskip]').forEach((row) => {
    row.addEventListener('click', () => handleUnskip(sessionId, row.dataset.unskip, onExit));
  });
  document.getElementById('s-log').addEventListener('click', () => handleLogSet(sessionId, currentSet, currentExercise, session.workoutId, onExit));
  document.getElementById('s-skip').addEventListener('click', () => handleSkipSet(sessionId, currentSet, onExit));
  document.getElementById('s-swap').addEventListener('click', () => renderSwap(sessionId, activeIndex, onExit));
}

function targetSublineText(item, exercise) {
  if (exercise.mode === MODES.WEIGHTED) return `Target ${item.sets} × ${item.reps} @ ${item.weight} kg`;
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) return `Target ${item.sets} × ${item.targetReps} @ ${escapeHtml(item.targetRung)}`;
  return `Target ${item.sets} × ${item.targetDuration}s @ ${escapeHtml(item.targetRung)}`;
}

function setRowHtml(set, isCurrent, exercise, num, otherExerciseName) {
  if (set.skipped) {
    return `
      <div class="setrow" style="cursor:pointer;font-style:italic;color:var(--ink-sub)" data-unskip="${set.id}">
        <div class="sn">–</div>
        <span class="val" style="color:var(--ink-sub);font-weight:500">Skipped · tap to undo</span>
        <span class="grow"></span>
      </div>
    `;
  }

  let valueHtml;
  if (isCurrent && exercise.mode === MODES.WEIGHTED) {
    valueHtml = `
      <input type="text" id="s-weight" inputmode="decimal" value="${set.weight}" style="width:60px;background:var(--surface-sub);border:none;border-radius:8px;padding:6px 8px;font:600 15px 'Inter';color:var(--ink)">
      <span class="unit">kg</span><span class="val">·</span>
      <input type="text" id="s-reps" inputmode="numeric" value="${set.reps}" style="width:48px;background:var(--surface-sub);border:none;border-radius:8px;padding:6px 8px;font:600 15px 'Inter';color:var(--ink)">
      <span class="unit">reps</span>
    `;
  } else if (exercise.mode === MODES.WEIGHTED) {
    valueHtml = `<span class="val">${set.weight}</span><span class="unit">kg</span><span class="val">·</span><span class="val">${set.reps}</span><span class="unit">reps</span>`;
  } else if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    const rungId = isCurrent ? ' id="s-row-rung"' : '';
    const repsId = isCurrent ? ' id="s-row-reps"' : '';
    valueHtml = `<span class="val"${rungId}>${escapeHtml(set.rung || '')}</span><span class="val">·</span><span class="val"${repsId}>${set.reps}</span><span class="unit">reps</span>`;
  } else {
    const rungId = isCurrent ? ' id="s-row-rung"' : '';
    const durationId = isCurrent ? ' id="s-row-duration"' : '';
    valueHtml = `<span class="val"${rungId}>${escapeHtml(set.rung || '')}</span><span class="val">·</span><span class="val"${durationId}>${set.duration || 0}s</span>`;
  }

  return `
    <div class="setrow ${set.done ? 'done' : isCurrent ? 'cur' : 'upcoming'}">
      <div class="sn">${set.done ? '✓' : num}</div>
      ${otherExerciseName ? `<span class="unit" style="font-style:italic">${escapeHtml(otherExerciseName)} ·</span>` : ''}
      ${valueHtml}
      <span class="grow"></span>
      <div class="check"></div>
    </div>
  `;
}

function modePanelHtml(exercise, set, item) {
  if (exercise.mode === MODES.WEIGHTED) return '';

  // SKILL_HOLD never reaches here — it's routed to the auto-cycling hold flow instead.
  return `
    <div class="card" style="margin-top:6px">
      <div class="eyebrow" style="margin-bottom:9px">Rung</div>
      <div class="chips" id="s-rung-chips" style="margin-bottom:16px">
        ${exercise.rungs.map((r) => `<span class="chip ${r === set.rung ? 'on' : ''}" data-rung="${escapeHtml(r)}">${escapeHtml(r)}</span>`).join('')}
      </div>
      <div class="eyebrow" style="margin-bottom:9px">Reps</div>
      <div class="stepper">
        <button type="button" id="s-reps-minus">−</button>
        <span class="num" id="s-reps-display">${set.reps}</span>
        <button type="button" id="s-reps-plus">+</button>
      </div>
      <input type="hidden" id="s-rung-value" value="${escapeHtml(set.rung || '')}">
      <input type="hidden" id="s-reps-value" value="${set.reps}">
    </div>
  `;
}

function wireChipGroup(containerId, dataAttr, hiddenInputId, mirrorRowId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      container.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
      chip.classList.add('on');
      const value = chip.getAttribute(dataAttr);
      document.getElementById(hiddenInputId).value = value;
      const rowEl = mirrorRowId && document.getElementById(mirrorRowId);
      if (rowEl) rowEl.textContent = value;
    });
  });
}

function wireModePanel(exercise) {
  if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
    wireChipGroup('s-rung-chips', 'data-rung', 's-rung-value', 's-row-rung');
    document.getElementById('s-reps-minus').addEventListener('click', () => stepReps(-1));
    document.getElementById('s-reps-plus').addEventListener('click', () => stepReps(1));
  }
}

function stepReps(delta) {
  const hidden = document.getElementById('s-reps-value');
  const next = Math.max(1, Number(hidden.value) + delta);
  hidden.value = next;
  document.getElementById('s-reps-display').textContent = next;
  const rowEl = document.getElementById('s-row-reps');
  if (rowEl) rowEl.textContent = next;
}

const DIAL_CIRCUMFERENCE = 414;

// ========== Skill-hold auto-cycle (setup -> countdown -> holding -> resting -> repeat) ==========
//
// One confirmation up front (sets / hold time / rest time), then it runs
// hands-free: a 5s lead-in, hold counts down to 0 and auto-logs, rest starts
// immediately with quality chips available (not blocking), and the next
// hold starts the instant rest ends — no taps required in between.

function endEarlyButtonHtml() {
  return '<button class="btn-ghost btn btn-small" id="s-end-early" style="width:auto;margin-bottom:10px">‹ End workout early</button>';
}

function wireEndEarly(onExit) {
  document.getElementById('s-end-early').addEventListener('click', () => {
    if (confirm("End this workout now? Everything you've logged so far is saved — you can resume this session later from Today.")) {
      leaveSessionScreen();
      onExit();
    }
  });
}

function renderHoldFlow(chunk, totalExercises, activeIndex, currentSet, exercise, targetItem, workoutId, sessionId, onExit) {
  stopIntervalHandles();
  if (!holdFlow || holdFlow.exerciseId !== exercise.id) {
    holdFlow = null;
    renderHoldSetup(chunk, totalExercises, activeIndex, currentSet, exercise, targetItem, workoutId, sessionId, onExit);
    return;
  }
  if (holdFlow.phase === 'countdown') renderHoldCountdown(sessionId, onExit);
  else if (holdFlow.phase === 'holding') renderHoldHolding(sessionId, onExit);
  else renderHoldRestPhase(sessionId, onExit);
}

function renderHoldSetup(chunk, totalExercises, activeIndex, currentSet, exercise, targetItem, workoutId, sessionId, onExit) {
  if (!holdSetupDraft || holdSetupDraft.exerciseId !== exercise.id) {
    holdSetupDraft = {
      exerciseId: exercise.id,
      holdSeconds: targetItem.targetDuration,
      restSeconds: Math.round(restDurationMs / 1000)
    };
  }
  const remainingCount = chunk.filter((s) => !s.done && !s.skipped).length;

  section().innerHTML = `
    ${endEarlyButtonHtml()}
    <div class="ex-head"><span class="n">${escapeHtml(exercise.name)}</span><span class="c">Exercise ${activeIndex + 1}/${totalExercises}</span></div>
    <div class="h-sub">${targetSublineText(targetItem, exercise)}</div>
    <div class="card" style="margin-top:14px">
      <div class="eyebrow" style="margin-bottom:9px">Sets remaining</div>
      <div style="font-family:'Fraunces',serif;font-size:26px;font-weight:600;color:var(--forest-deep);margin-bottom:16px">${remainingCount}</div>
      <div class="eyebrow" style="margin-bottom:9px">Hold time</div>
      <div class="stepper" style="margin-bottom:16px">
        <button type="button" id="hf-hold-minus">−</button>
        <span class="num" id="hf-hold-display">${holdSetupDraft.holdSeconds}s</span>
        <button type="button" id="hf-hold-plus">+</button>
      </div>
      <div class="eyebrow" style="margin-bottom:9px">Rest between sets</div>
      <div class="stepper">
        <button type="button" id="hf-rest-minus">−</button>
        <span class="num" id="hf-rest-display">${holdSetupDraft.restSeconds}s</span>
        <button type="button" id="hf-rest-plus">+</button>
      </div>
      <div style="margin-top:16px">${soundToggleHtml('hf-sound-toggle')}</div>
    </div>
    <button class="btn" id="hf-start" style="margin-top:14px">Start</button>
    <button class="btn btn-soft" id="hf-swap" style="margin-top:8px">Swap exercise</button>
  `;

  wireEndEarly(onExit);
  wireSoundToggle('hf-sound-toggle');
  document.getElementById('hf-hold-minus').addEventListener('click', () => {
    holdSetupDraft.holdSeconds = Math.max(5, holdSetupDraft.holdSeconds - 5);
    document.getElementById('hf-hold-display').textContent = `${holdSetupDraft.holdSeconds}s`;
  });
  document.getElementById('hf-hold-plus').addEventListener('click', () => {
    holdSetupDraft.holdSeconds += 5;
    document.getElementById('hf-hold-display').textContent = `${holdSetupDraft.holdSeconds}s`;
  });
  document.getElementById('hf-rest-minus').addEventListener('click', () => {
    holdSetupDraft.restSeconds = Math.max(15, holdSetupDraft.restSeconds - 15);
    document.getElementById('hf-rest-display').textContent = `${holdSetupDraft.restSeconds}s`;
  });
  document.getElementById('hf-rest-plus').addEventListener('click', () => {
    holdSetupDraft.restSeconds += 15;
    document.getElementById('hf-rest-display').textContent = `${holdSetupDraft.restSeconds}s`;
  });
  document.getElementById('hf-swap').addEventListener('click', () => renderSwap(sessionId, activeIndex, onExit));
  document.getElementById('hf-start').addEventListener('click', () => {
    primeSound();
    const setIds = chunk.filter((s) => !s.skipped).map((s) => s.id);
    const startIndex = setIds.indexOf(currentSet.id);
    restDurationMs = holdSetupDraft.restSeconds * 1000; // keep the shared default in step with what was just confirmed
    holdFlow = {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      exerciseIndexLabel: `${activeIndex + 1}/${totalExercises}`,
      setIds,
      rung: currentSet.rung,
      holdSeconds: holdSetupDraft.holdSeconds,
      restSeconds: holdSetupDraft.restSeconds,
      phase: 'countdown',
      setIndex: startIndex,
      countdownValue: 5,
      workoutId
    };
    holdSetupDraft = null;
    renderHoldCountdown(sessionId, onExit);
  });
}

function renderHoldCountdown(sessionId, onExit) {
  stopIntervalHandles();
  section().innerHTML = `
    ${endEarlyButtonHtml()}
    <div class="ex-head"><span class="n">${escapeHtml(holdFlow.exerciseName)}</span><span class="c">Exercise ${holdFlow.exerciseIndexLabel}</span></div>
    <div class="h-sub">Set ${holdFlow.setIndex + 1} of ${holdFlow.setIds.length}</div>
    <div style="text-align:center;margin-top:56px">
      <div style="font-family:'Fraunces',serif;font-size:96px;font-weight:700;color:var(--forest-deep)" id="hf-countdown-num">${holdFlow.countdownValue}</div>
      <div class="sm" style="color:var(--ink-sub);margin-top:6px">get ready…</div>
    </div>
  `;
  wireEndEarly(onExit);

  holdFlowInterval = setInterval(() => {
    holdFlow.countdownValue -= 1;
    if (holdFlow.countdownValue <= 0) {
      clearInterval(holdFlowInterval);
      holdFlowInterval = null;
      holdFlow.phase = 'holding';
      holdFlow.phaseEndsAt = Date.now() + holdFlow.holdSeconds * 1000;
      renderHoldHolding(sessionId, onExit);
      return;
    }
    const el = document.getElementById('hf-countdown-num');
    if (el) el.textContent = holdFlow.countdownValue;
  }, 1000);
}

function renderHoldHolding(sessionId, onExit) {
  stopIntervalHandles();
  const remaining = Math.max(0, Math.ceil((holdFlow.phaseEndsAt - Date.now()) / 1000));
  section().innerHTML = `
    ${endEarlyButtonHtml()}
    <div class="ex-head"><span class="n">${escapeHtml(holdFlow.exerciseName)}</span><span class="c">Exercise ${holdFlow.exerciseIndexLabel}</span></div>
    <div class="h-sub">Set ${holdFlow.setIndex + 1} of ${holdFlow.setIds.length} · Hold</div>
    <div class="dial" style="margin:24px auto">
      <svg width="150" height="150" viewBox="0 0 150 150">
        <circle cx="75" cy="75" r="66" stroke="#DDD8C7" stroke-width="7" fill="none"/>
        <circle id="hf-ring" cx="75" cy="75" r="66" stroke="#2E4034" stroke-width="7" fill="none" stroke-dasharray="${DIAL_CIRCUMFERENCE}" stroke-dashoffset="${DIAL_CIRCUMFERENCE}" stroke-linecap="round"/>
      </svg>
      <div class="t"><span class="big" id="hf-hold-num">${remaining}s</span><span class="sm">holding…</span></div>
    </div>
    <button class="btn btn-soft" id="hf-stop-early">Stop early</button>
  `;
  wireEndEarly(onExit);
  document.getElementById('hf-stop-early').addEventListener('click', () => {
    stopIntervalHandles();
    const rem = Math.max(0, Math.ceil((holdFlow.phaseEndsAt - Date.now()) / 1000));
    const elapsed = Math.max(1, holdFlow.holdSeconds - rem);
    completeHold(sessionId, onExit, elapsed);
  });

  let lastTickedSecond = null;
  holdFlowInterval = setInterval(() => {
    const rem = Math.max(0, Math.ceil((holdFlow.phaseEndsAt - Date.now()) / 1000));
    const numEl = document.getElementById('hf-hold-num');
    const ring = document.getElementById('hf-ring');
    if (numEl) numEl.textContent = `${rem}s`;
    if (ring) {
      const progress = Math.min(1, (holdFlow.holdSeconds - rem) / holdFlow.holdSeconds);
      ring.style.strokeDashoffset = DIAL_CIRCUMFERENCE * (1 - progress);
    }
    if (rem > 0 && rem <= 3 && rem !== lastTickedSecond) {
      lastTickedSecond = rem;
      tickHoldEnding();
    }
    if (rem <= 0) {
      clearInterval(holdFlowInterval);
      holdFlowInterval = null;
      completeHold(sessionId, onExit, holdFlow.holdSeconds);
    }
  }, 200);
}

// Writes the set the instant a hold ends (target or "Stop early"), then
// moves straight into resting — no manual "Log set" tap in this flow.
async function completeHold(sessionId, onExit, actualSeconds) {
  const setId = holdFlow.setIds[holdFlow.setIndex];
  const exerciseId = holdFlow.exerciseId;
  const workoutId = holdFlow.workoutId;
  const rung = holdFlow.rung;
  try {
    let preState = { state: 'holding' };
    try { preState = await getProgressionState(exerciseId, workoutId); } catch (err) { console.error('Progression check failed:', err); }

    await updateSet(setId, { done: true, duration: actualSeconds, rung, quality: 'Clean', comment: '' });

    let postState = { state: 'holding' };
    try { postState = await getProgressionState(exerciseId, workoutId); } catch (err) { console.error('Progression check failed:', err); }

    if (preState.state !== 'ready' && postState.state === 'ready') {
      const exercise = await db.exercises.get(exerciseId);
      holdFlow = null;
      renderLevelUp(sessionId, exercise, workoutId, postState, onExit);
      return;
    }

    holdFlow.phase = 'resting';
    holdFlow.lastLoggedSetId = setId;
    holdFlow.lastLoggedDuration = actualSeconds;
    holdFlow.lastLoggedQuality = 'Clean';
    holdFlow.phaseEndsAt = Date.now() + holdFlow.restSeconds * 1000;
    renderHoldRestPhase(sessionId, onExit);
  } catch (err) {
    console.error('Failed to log that hold:', err);
    alert(`Couldn't log that hold — ${err.message}. Please tell Claude this exact message.`);
  }
}

function renderHoldRestPhase(sessionId, onExit) {
  stopIntervalHandles();
  const remaining = Math.max(0, Math.round((holdFlow.phaseEndsAt - Date.now()) / 1000));
  const mm = Math.floor(remaining / 60);
  const ss = String(remaining % 60).padStart(2, '0');
  const isLast = holdFlow.setIndex + 1 >= holdFlow.setIds.length;

  section().innerHTML = `
    ${endEarlyButtonHtml()}
    <div class="ex-head"><span class="n">${escapeHtml(holdFlow.exerciseName)}</span><span class="c">Exercise ${holdFlow.exerciseIndexLabel}</span></div>
    <div class="h-sub">Set ${holdFlow.setIndex + 1} of ${holdFlow.setIds.length} logged · ${holdFlow.lastLoggedDuration}s</div>
    <div class="rest" style="position:static;margin-top:14px">
      <div class="rest-top">
        <span class="rest-label">Rest</span>
        <button type="button" id="hf-rest-skip">Skip ›</button>
      </div>
      <div class="rest-main">
        <button type="button" class="rest-step" id="hf-rest-minus" title="15s less">−</button>
        <span class="rest-time" id="hf-rest-time">${mm}:${ss}</span>
        <button type="button" class="rest-step" id="hf-rest-plus" title="15s more">+</button>
      </div>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="eyebrow" style="margin-bottom:9px">How did that hold feel?</div>
      <div class="chips" id="hf-quality-chips">
        ${['Clean', 'Wobbly', 'Wall touch'].map((q) => `<span class="chip ${q === holdFlow.lastLoggedQuality ? 'on' : ''}" data-quality="${q}">${q}</span>`).join('')}
      </div>
    </div>
    ${isLast ? '' : `<div class="h-sub" style="margin-top:14px;opacity:.65">Next: Set ${holdFlow.setIndex + 2} of ${holdFlow.setIds.length}</div>`}
  `;

  wireEndEarly(onExit);
  document.querySelectorAll('#hf-quality-chips .chip').forEach((chip) => {
    chip.addEventListener('click', async () => {
      document.querySelectorAll('#hf-quality-chips .chip').forEach((c) => c.classList.remove('on'));
      chip.classList.add('on');
      const quality = chip.getAttribute('data-quality');
      holdFlow.lastLoggedQuality = quality;
      try { await updateSet(holdFlow.lastLoggedSetId, { quality }); } catch (err) { console.error('Failed to update quality:', err); }
    });
  });

  const updateDisplay = () => {
    const rem = Math.max(0, Math.round((holdFlow.phaseEndsAt - Date.now()) / 1000));
    const m = Math.floor(rem / 60);
    const s = String(rem % 60).padStart(2, '0');
    const el = document.getElementById('hf-rest-time');
    if (el) el.textContent = `${m}:${s}`;
  };

  document.getElementById('hf-rest-skip').addEventListener('click', () => advanceAfterRest(sessionId, onExit));
  document.getElementById('hf-rest-minus').addEventListener('click', () => {
    holdFlow.phaseEndsAt = Math.max(Date.now(), holdFlow.phaseEndsAt - REST_STEP_MS);
    holdFlow.restSeconds = Math.max(15, holdFlow.restSeconds - 15);
    updateDisplay();
  });
  document.getElementById('hf-rest-plus').addEventListener('click', () => {
    holdFlow.phaseEndsAt += REST_STEP_MS;
    holdFlow.restSeconds += 15;
    updateDisplay();
  });

  let lastTickedSecond = null;
  holdFlowInterval = setInterval(() => {
    const rem = Math.max(0, Math.round((holdFlow.phaseEndsAt - Date.now()) / 1000));
    if (rem > 0 && rem <= 3 && rem !== lastTickedSecond) {
      lastTickedSecond = rem;
      tickRestEnding();
    }
    if (rem <= 0) {
      clearInterval(holdFlowInterval);
      holdFlowInterval = null;
      advanceAfterRest(sessionId, onExit);
      return;
    }
    updateDisplay();
  }, 1000);
}

async function advanceAfterRest(sessionId, onExit) {
  stopIntervalHandles();
  if (holdFlow.setIndex + 1 < holdFlow.setIds.length) {
    holdFlow.setIndex += 1;
    holdFlow.phase = 'holding';
    holdFlow.phaseEndsAt = Date.now() + holdFlow.holdSeconds * 1000;
    renderHoldHolding(sessionId, onExit);
  } else {
    holdFlow = null;
    await renderCurrent(sessionId, onExit);
  }
}

function restPillHtml() {
  if (!restEndsAt) return '';
  const remaining = Math.max(0, Math.round((restEndsAt - Date.now()) / 1000));
  if (remaining <= 0) { restEndsAt = null; return ''; }
  const mm = Math.floor(remaining / 60);
  const ss = String(remaining % 60).padStart(2, '0');
  return `
    <div class="rest" id="s-rest-pill">
      <div class="rest-top">
        <span class="rest-label">Rest</span>
        <button type="button" id="s-rest-skip">Skip ›</button>
      </div>
      <div class="rest-main">
        <button type="button" class="rest-step" id="s-rest-minus" title="15s less">−</button>
        <span class="rest-time" id="s-rest-time">${mm}:${ss}</span>
        <button type="button" class="rest-step" id="s-rest-plus" title="15s more">+</button>
      </div>
    </div>
  `;
}

function wireRestPill(sessionId, onExit) {
  const pill = document.getElementById('s-rest-pill');
  if (!pill) return;

  const updateDisplay = () => {
    const remaining = Math.max(0, Math.round((restEndsAt - Date.now()) / 1000));
    const mm = Math.floor(remaining / 60);
    const ss = String(remaining % 60).padStart(2, '0');
    const el = document.getElementById('s-rest-time');
    if (el) el.textContent = `${mm}:${ss}`;
  };

  document.getElementById('s-rest-skip').addEventListener('click', () => {
    restEndsAt = null;
    stopIntervalHandles();
    renderCurrent(sessionId, onExit);
  });
  document.getElementById('s-rest-minus').addEventListener('click', () => {
    restEndsAt = Math.max(Date.now(), restEndsAt - REST_STEP_MS);
    restDurationMs = Math.max(REST_STEP_MS, restDurationMs - REST_STEP_MS);
    updateDisplay();
  });
  document.getElementById('s-rest-plus').addEventListener('click', () => {
    restEndsAt += REST_STEP_MS;
    restDurationMs += REST_STEP_MS;
    updateDisplay();
  });

  let lastTickedSecond = null;
  restInterval = setInterval(() => {
    if (!restEndsAt) return;
    const remaining = Math.max(0, Math.round((restEndsAt - Date.now()) / 1000));
    if (remaining > 0 && remaining <= 3 && remaining !== lastTickedSecond) {
      lastTickedSecond = remaining;
      tickRestEnding();
    }
    if (remaining <= 0) {
      restEndsAt = null;
      clearInterval(restInterval);
      renderCurrent(sessionId, onExit);
      return;
    }
    updateDisplay();
  }, 1000);
}

// ========== Actions ==========

async function handleLogSet(sessionId, set, exercise, workoutId, onExit) {
  try {
    primeSound();
    const comment = document.getElementById('s-note').value.trim();
    let fields = {};
    if (exercise.mode === MODES.WEIGHTED) {
      fields = {
        weight: Number(document.getElementById('s-weight').value) || 0,
        reps: Number(document.getElementById('s-reps').value) || 0
      };
    } else {
      fields = {
        rung: document.getElementById('s-rung-value').value,
        reps: Number(document.getElementById('s-reps-value').value) || 0
      };
    }

    // Check the progression state before and after this write — if it just
    // crossed into "ready," this is the exact moment to celebrate (fires once).
    // Wrapped defensively: a problem here must never block the actual set
    // from being logged, since that's the one thing this screen can't fail at.
    let preState = { state: 'holding' };
    try { preState = await getProgressionState(exercise.id, workoutId); } catch (err) { console.error('Progression check failed:', err); }

    await updateSet(set.id, { done: true, comment, ...fields });
    resetStopwatchState();
    restEndsAt = Date.now() + restDurationMs;

    let postState = { state: 'holding' };
    try { postState = await getProgressionState(exercise.id, workoutId); } catch (err) { console.error('Progression check failed:', err); }

    if (preState.state !== 'ready' && postState.state === 'ready') {
      renderLevelUp(sessionId, exercise, workoutId, postState, onExit);
      return;
    }
    await renderCurrent(sessionId, onExit);
  } catch (err) {
    console.error('Failed to log set:', err);
    alert(`Couldn't log that set — ${err.message}. Please tell Claude this exact message.`);
  }
}

function renderLevelUp(sessionId, exercise, workoutId, state, onExit) {
  stopIntervalHandles();
  const { suggestion } = state;
  const isWeight = suggestion.kind === 'weight';
  const headline = isWeight ? 'Time to add<br>weight' : "You've earned<br>the next rung";
  const fromLabel = isWeight ? `${suggestion.from} kg` : escapeHtml(suggestion.from);
  const toLabel = suggestion.to == null ? null : (isWeight ? `${suggestion.to} kg` : escapeHtml(suggestion.to));

  section().innerHTML = `
    <div class="takeover">
      <div class="ring"><svg viewBox="0 0 24 24"><path d="M12 3v13M6 9l6-6 6 6M5 21h14"/></svg></div>
      <div class="eyebrow">Ready to progress</div>
      <h2>${headline}</h2>
      <p>${escapeHtml(state.justification)}</p>
      ${toLabel ? `<div class="rung-move"><span class="fr">${fromLabel}</span><span>→</span><span class="to">${toLabel}</span></div>` : `<div class="rung-move"><span class="fr">${fromLabel}</span></div>`}
      ${toLabel ? `<button class="btn" id="lu-apply">${isWeight ? `Bump to ${toLabel}` : `Move up to ${toLabel}`}</button>` : ''}
      <div class="later" id="lu-later">${toLabel ? `Stay at ${fromLabel} for now` : 'Continue'}</div>
    </div>
  `;

  const applyBtn = document.getElementById('lu-apply');
  if (applyBtn) {
    applyBtn.addEventListener('click', async () => {
      await applyProgression(exercise.id, workoutId, suggestion);
      renderCurrent(sessionId, onExit);
    });
  }
  document.getElementById('lu-later').addEventListener('click', () => renderCurrent(sessionId, onExit));
}

async function handleSkipSet(sessionId, set, onExit) {
  try {
    await updateSet(set.id, { skipped: true });
    resetStopwatchState();
    await renderCurrent(sessionId, onExit);
  } catch (err) {
    console.error('Failed to skip set:', err);
    alert(`Couldn't skip that set — ${err.message}. Please tell Claude this exact message.`);
  }
}

async function handleUnskip(sessionId, setId, onExit) {
  await updateSet(setId, { skipped: false });
  await renderCurrent(sessionId, onExit);
}

async function renderSwap(sessionId, activeIndex, onExit) {
  stopIntervalHandles();
  const all = await db.exercises.orderBy('name').toArray();
  const filtered = all.filter((ex) => ex.name.toLowerCase().includes(swapSearch.toLowerCase()));

  section().innerHTML = `
    <div class="ex-head"><span class="n">Swap for…</span></div>
    <div class="h-sub">Replaces the not-yet-logged sets this session only. Your template stays put.</div>
    <div class="field"><input type="text" id="sw-search" placeholder="Search exercises" value="${escapeHtml(swapSearch)}"></div>
    ${filtered.length === 0
      ? '<div class="empty-state">No matches.</div>'
      : `<div class="card" style="padding:6px 16px">${filtered.map((ex) => `
          <div class="lrow" data-swap-pick="${ex.id}" style="cursor:pointer">
            <div class="tt"><div class="a">${escapeHtml(ex.name)}</div><div class="b">${modeLabel(ex.mode)}</div></div>
          </div>
        `).join('')}</div>`
    }
    <button class="btn btn-ghost" id="sw-cancel" style="margin-top:14px">Cancel</button>
  `;

  document.getElementById('sw-search').addEventListener('input', (e) => {
    swapSearch = e.target.value;
    renderSwap(sessionId, activeIndex, onExit);
  });
  document.getElementById('sw-cancel').addEventListener('click', () => {
    swapSearch = '';
    renderCurrent(sessionId, onExit);
  });
  section().querySelectorAll('[data-swap-pick]').forEach((row) => {
    row.addEventListener('click', () => performSwap(sessionId, activeIndex, row.dataset.swapPick, onExit));
  });
}

async function performSwap(sessionId, activeIndex, newExerciseId, onExit) {
  try {
    swapSearch = '';
    const session = await db.sessions.get(sessionId);
    const sets = await getSetsForSession(sessionId);
    const chunks = buildChunks(session.targetsSnapshot, sets);
    const chunk = chunks[activeIndex];
    const newExercise = await db.exercises.get(newExerciseId);
    const fields = await prefillFields(newExercise, null);

    for (const set of chunk) {
      if (!set.done && !set.skipped) {
        await updateSet(set.id, {
          exerciseId: newExerciseId,
          weight: null, reps: null, rung: null, duration: null, quality: null,
          ...fields
        });
      }
    }
    await renderCurrent(sessionId, onExit);
  } catch (err) {
    console.error('Failed to swap exercise:', err);
    alert(`Couldn't swap that exercise — ${err.message}. Please tell Claude this exact message.`);
  }
}

// ========== Completion ==========

async function renderCompletion(session, sets, items, onExit) {
  leaveSessionScreen(); // nothing left to lose once every set is resolved
  const workout = await db.workouts.get(session.workoutId);
  const chunks = buildChunks(items, sets);

  const exerciseCache = {};
  let volume = 0;
  let atTarget = 0;
  let comparable = 0;

  for (let i = 0; i < chunks.length; i++) {
    const item = items[i];
    for (const set of chunks[i]) {
      if (!set.done) continue;
      if (!exerciseCache[set.exerciseId]) exerciseCache[set.exerciseId] = await db.exercises.get(set.exerciseId);
      const exercise = exerciseCache[set.exerciseId];
      if (exercise.mode === MODES.WEIGHTED) volume += (set.weight || 0) * (set.reps || 0);
      if (set.exerciseId === item.exerciseId) {
        comparable++;
        if (hitsTarget(set, item, exercise)) atTarget++;
      }
    }
  }

  const doneCount = sets.filter((s) => s.done).length;

  section().innerHTML = `
    <div class="complete-wrap">
      <div style="font-family:'Fraunces',serif;font-size:52px;margin-bottom:6px">🎉</div>
      <div class="h-title" style="font-size:28px">Session complete</div>
      <div class="h-sub">${escapeHtml(workout?.name ?? '')} · ${doneCount} sets logged</div>
      <div class="card" style="text-align:left;margin-top:8px">
        <div class="metric"><span class="ml">Total volume</span><span class="mv">${volume} kg</span></div>
        <div class="metric"><span class="ml">Sets at / above target</span><span class="mv">${atTarget} / ${comparable}</span></div>
      </div>
      <button class="btn" id="s-done" style="margin-top:16px">Back to Today</button>
    </div>
  `;

  document.getElementById('s-done').addEventListener('click', () => onExit());
}
