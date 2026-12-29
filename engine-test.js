// Dev check page runner: feeds each scenario's in-memory world to the real
// judging code. Never loads db.js, Dexie or progression.js, so it can't touch the app's data.
import { judgeProgression } from './progression-rules.js';
import { SCENARIOS } from './engine-test-scenarios.js';
import { MODES, escapeHtml } from './util.js';

const STATE_NAMES = { ready: 'Ready', holding: 'Holding', plateau: 'Plateau', regression: 'Regression' };

function levelText(exercise, level) {
  if (level === undefined || level === null) return '';
  return exercise?.mode === MODES.WEIGHTED ? `${level} kg` : String(level);
}

function resultText(result, exercise) {
  const name = STATE_NAMES[result.state] ?? String(result.state);
  const at = levelText(exercise, result.level);
  if (result.state === 'holding') {
    return `${name}, ${result.cleanStreak} of ${result.needed}${at ? ` at ${at}` : ''}`;
  }
  if (result.state === 'ready') {
    const to = result.suggestion?.to;
    return `${name}: ${at} → ${to === null || to === undefined ? '(top rung, nothing next)' : levelText(exercise, to)}`;
  }
  return `${name}${at ? ` at ${at}` : ''}`;
}

function matches(expect, result) {
  if (result.state !== expect.state) return false;
  if ('level' in expect && result.level !== expect.level) return false;
  if ('cleanStreak' in expect && result.cleanStreak !== expect.cleanStreak) return false;
  if ('suggestionTo' in expect && result.suggestion?.to !== expect.suggestionTo) return false;
  return true;
}

function runPart(part, previous) {
  try {
    const { world } = part;
    const exercise = world.exercises.find((e) => e.id === part.exerciseId);
    const workout = world.workouts.find((w) => w.id === part.workoutId);
    const result = judgeProgression(
      { exercise, workout, sessions: world.sessions, sets: world.sets },
      part.exerciseId,
      part.workoutId
    );
    let pass = matches(part.expect, result);
    let actual = resultText(result, exercise);
    if ('celebrate' in part) {
      const fires = !!previous?.result && previous.result.state !== 'ready' && result.state === 'ready';
      if (fires !== part.celebrate) pass = false;
      actual += fires ? ', celebration fires' : ', no celebration';
    }
    return { result, pass, actual };
  } catch (err) {
    console.error(`Engine check failed on "${part.label ?? 'part'}":`, err);
    return { result: null, pass: false, actual: `Error: ${err?.message ?? err}` };
  }
}

function runScenario(scenario) {
  const outcomes = [];
  for (const part of scenario.parts) outcomes.push(runPart(part, outcomes[outcomes.length - 1]));
  return { pass: outcomes.length > 0 && outcomes.every((o) => o.pass), outcomes };
}

function lines(parts, texts) {
  return parts.map((p, i) => `<div>${p.label ? `${escapeHtml(p.label)}: ` : ''}${escapeHtml(texts[i])}</div>`).join('');
}

function checkScenario(scenario) {
  let outcome;
  try {
    outcome = runScenario(scenario);
  } catch (err) {
    console.error(`Engine check failed on scenario ${scenario.n}:`, err);
    outcome = { pass: false, outcomes: scenario.parts.map(() => ({ actual: `Error: ${err?.message ?? err}` })) };
  }
  const row = `<tr class="${outcome.pass ? 'pass' : 'fail'}">
      <td>${escapeHtml(String(scenario.n))}</td>
      <td>${escapeHtml(scenario.name)}</td>
      <td>${lines(scenario.parts, scenario.parts.map((p) => p.expectText))}</td>
      <td>${lines(scenario.parts, outcome.outcomes.map((o) => o.actual))}</td>
      <td class="verdict">${outcome.pass ? 'PASS' : 'FAIL'}</td>
    </tr>`;
  return { pass: outcome.pass, row };
}

// Scenario 1's data with a wrong expectation, so the page can be seen to show a FAIL.
function deliberateFailure() {
  const part = SCENARIOS.find((s) => s.n === 1).parts[0];
  return {
    n: '—',
    name: 'Deliberate failure (not counted): scenario 1 with a wrong expectation, must show FAIL',
    parts: [{ ...part, expect: { state: 'holding' }, expectText: 'Holding (wrong on purpose)' }]
  };
}

function run() {
  let passed = 0;
  let rows = '';
  for (const scenario of SCENARIOS) {
    const { pass, row } = checkScenario(scenario);
    if (pass) passed++;
    rows += row;
  }
  if (new URLSearchParams(location.search).has('show-fail')) rows += checkScenario(deliberateFailure()).row;
  document.getElementById('summary').textContent = `${passed} / ${SCENARIOS.length} passed`;
  document.getElementById('out').innerHTML = `<table>
    <tr><th>#</th><th>Scenario</th><th>Expected</th><th>Actual</th><th>Result</th></tr>
    ${rows}
  </table>`;
}

document.getElementById('run').addEventListener('click', run);
