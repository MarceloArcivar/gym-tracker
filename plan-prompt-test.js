// Dev check for plan-import-test.html: reads the AI prompt's example plan with
// parsePlan and compares every line with what the prompt promises, plus one
// extra line for each form the example doesn't show. In memory only: never
// imports db.js or Dexie.
import { parsePlan, AI_PROMPT, AI_PROMPT_EXAMPLE } from './plan-import.js';
import { MODES, escapeHtml, modeLabel } from './util.js';

const W = MODES.WEIGHTED;
const L = MODES.BODYWEIGHT_PROGRESSION;
const H = MODES.SKILL_HOLD;

const day = (line, name) => ({ line, day: name });
const ex = (line, want) => ({ line, want });

const EXAMPLE_EXPECTED = [
  day('Day 1 – Pull', 'Pull'),
  ex('Weighted pull-up | 4x5 | +10 kg | 150s', { status: 'ok', name: 'Weighted pull-up', mode: W, sets: 4, reps: 5, weight: 10, label: 'added', rest: 150 }),
  ex('Barbell row | 3x8-10 | 62.5 kg | 2 min', { status: 'ok', name: 'Barbell row', mode: W, sets: 3, reps: 8, top: 10, weight: 62.5, rest: 120 }),
  ex('Lat pulldown (slow negatives) | 3x10-12 | - | 90s', { status: 'question', question: 'weight', name: 'Lat pulldown', mode: W, sets: 3, reps: 10, top: 12, note: 'slow negatives', rest: 90 }),
  ex('Dumbbell curl | 3x12 | 12.5 kg per hand | 1:30', { status: 'ok', name: 'Dumbbell curl', mode: W, sets: 3, reps: 12, weight: 12.5, label: 'per hand', rest: 90 }),
  ex('Pull-up | 3x8 | BW', { status: 'ok', name: 'Pull-up', mode: L, sets: 3, reps: 8, level: 'Bodyweight', rest: null }),
  ex('Front lever | 4x8s | BW – Tuck | 80s', { status: 'ok', name: 'Front lever', mode: H, sets: 4, seconds: 8, level: 'Tuck', rest: 80 }),
  ex('Muscle-up | 2x3 | Medium band | 150s', { status: 'ok', name: 'Muscle-up', mode: L, sets: 2, reps: 3, level: 'Medium band', rest: 150 }),
  day('Day 2 – Legs', 'Legs'),
  ex('Back squat (RPE 8) | 5x5 | 100 kg | 3 min', { status: 'ok', name: 'Back squat', mode: W, sets: 5, reps: 5, weight: 100, note: 'RPE 8', rest: 180 }),
  ex('Bulgarian split squat | 3x10/leg | 20 kg per hand | 90s', { status: 'ok', name: 'Bulgarian split squat', mode: W, sets: 3, reps: 10, perSide: 'leg', weight: 20, label: 'per hand', rest: 90 }),
  ex('Pistol squat | 3x5/leg | BW – Assisted | 90s', { status: 'ok', name: 'Pistol squat', mode: L, sets: 3, reps: 5, perSide: 'leg', level: 'Assisted', rest: 90 }),
  ex('Side plank (each side) | 3x30s | BW | 30s', { status: 'ok', name: 'Side plank', mode: H, sets: 3, seconds: 30, level: 'Bodyweight', note: 'each side', rest: 30 }),
  ex('Handstand practice | 1x5 min | BW | -', { status: 'ok', name: 'Handstand practice', mode: H, sets: 1, seconds: 300, level: 'Bodyweight', rest: 0 }),
  ex('Kick-up to handstand | 1x10 attempts | BW', { status: 'ok', name: 'Kick-up to handstand', mode: L, sets: 1, reps: 10, level: 'Bodyweight', note: 'attempts', rest: null })
];

const EXTRA_EXPECTED = [
  ex('Wall shift | 3x8/side | BW', { status: 'ok', name: 'Wall shift', mode: L, sets: 3, reps: 8, perSide: 'side', level: 'Bodyweight', rest: null, why: '/side' }),
  ex('Dumbbell row | 3x10/arm | 30 kg | 90s', { status: 'ok', name: 'Dumbbell row', mode: W, sets: 3, reps: 10, perSide: 'arm', weight: 30, rest: 90, why: '/arm' }),
  ex('Wrist curl | 3x15/hand | 8 kg | 60s', { status: 'ok', name: 'Wrist curl', mode: W, sets: 3, reps: 15, perSide: 'hand', weight: 8, rest: 60, why: '/hand' }),
  ex('Cable fly | 3x12 | 15 kg | -', { status: 'ok', name: 'Cable fly', mode: W, sets: 3, reps: 12, weight: 15, rest: 0, why: 'rest - on a weighted line' })
];

const FIELDS = ['status', 'question', 'name', 'mode', 'sets', 'reps', 'seconds', 'top', 'perSide', 'weight', 'label', 'level', 'note', 'rest'];

const show = (v) => (v === null || v === undefined ? 'none' : JSON.stringify(v));

function readAs(entry) {
  if (entry.status === 'unreadable') return { status: 'unreadable' };
  if (entry.kind !== 'item') return { status: `${entry.status} (${entry.kind})` };
  const it = entry.item;
  return {
    status: entry.status,
    question: it.questions.length ? it.questions.map((q) => q.kind).join(', ') : null,
    name: it.name,
    mode: it.mode,
    sets: it.sets,
    reps: it.reps ?? it.targetReps ?? null,
    seconds: it.targetDuration ?? null,
    top: it.repsMax ?? null,
    perSide: it.perSide ?? null,
    weight: it.weight ?? null,
    label: it.loadNote ?? null,
    level: it.targetRung ?? null,
    note: it.note ?? null,
    rest: it.restSeconds ?? null
  };
}

function describe(got) {
  if (!got.mode) return got.status;
  const target = got.seconds !== null ? `${got.sets} × ${got.seconds} s` : `${got.sets} × ${got.reps}${got.top ? `, top ${got.top}` : ''}`;
  return [
    modeLabel(got.mode),
    target,
    got.perSide && `per ${got.perSide}`,
    got.weight !== null ? `${got.weight} kg` : got.mode === W && 'no weight',
    got.label && `label "${got.label}"`,
    got.level && `level "${got.level}"`,
    got.note && `note "${got.note}"`,
    got.rest === null ? 'default rest' : `rest ${got.rest}`,
    got.question && `asks: ${got.question}`
  ].filter(Boolean).join(', ');
}

function checkEntry(expected, entry) {
  if (!entry) return { pass: false, text: 'missing from the parsed text' };
  const got = readAs(entry);
  const fails = [];
  if (entry.line !== expected.line) fails.push(`line reads ${show(entry.line)}`);
  for (const key of FIELDS) {
    const want = expected.want[key] ?? null;
    const have = got[key] ?? null;
    if (want !== have) fails.push(`${key}: expected ${show(want)}, got ${show(have)}`);
  }
  return { pass: fails.length === 0, text: fails.length ? fails.join(' · ') : describe(got) };
}

function checkDay(expected, parsedDay) {
  if (!parsedDay) return { pass: false, text: 'missing from the parsed text' };
  if (parsedDay.name !== expected.day) return { pass: false, text: `day name: expected ${show(expected.day)}, got ${show(parsedDay.name)}` };
  return { pass: true, text: `day "${parsedDay.name}"` };
}

function flatten(parsed, withDays) {
  const rows = [];
  for (const d of parsed.days) {
    if (withDays) rows.push({ day: d });
    for (const e of d.entries) rows.push({ entry: e });
  }
  return rows;
}

function compare(expectedList, rows) {
  const results = [];
  for (let i = 0; i < Math.max(expectedList.length, rows.length); i++) {
    const expected = expectedList[i];
    const row = rows[i];
    if (!expected) {
      results.push({ line: row.entry?.line ?? row.day?.header ?? '', pass: false, text: 'an extra line in the parsed text' });
      continue;
    }
    const check = 'day' in expected
      ? (row && !row.day ? { pass: false, text: 'expected a day line, got an exercise line' } : checkDay(expected, row?.day))
      : (row && !row.entry ? { pass: false, text: 'expected an exercise line, got a day line' } : checkEntry(expected, row?.entry));
    results.push({ line: expected.line, why: expected.want?.why, ...check });
  }
  return results;
}

function render() {
  const out = document.getElementById('prompt-out');
  const exampleResults = compare(EXAMPLE_EXPECTED, flatten(parsePlan(AI_PROMPT_EXAMPLE), true));
  const extraResults = compare(EXTRA_EXPECTED, flatten(parsePlan(EXTRA_EXPECTED.map((e) => e.line).join('\n')), false));
  const promptChecks = [
    { line: 'The prompt contains the example word for word', pass: AI_PROMPT.includes(`\nEXAMPLE\n${AI_PROMPT_EXAMPLE}\n`), text: '' },
    { line: 'The prompt ends with the "MY PLAN:" line', pass: AI_PROMPT.split('\n').pop() === 'MY PLAN:', text: '' }
  ];
  const all = [...exampleResults, ...extraResults, ...promptChecks];
  const passed = all.filter((r) => r.pass).length;

  const rows = (list, start) => list.map((r, i) => `<tr class="${r.pass ? '' : 'unreadable'}">
      <td>${start + i}</td>
      <td>${escapeHtml(r.line)}${r.why ? ` <span class="src">${escapeHtml(r.why)}</span>` : ''}</td>
      <td><b>${r.pass ? 'PASS' : 'FAIL'}</b>${r.text ? ` · ${escapeHtml(r.text)}` : ''}</td>
    </tr>`).join('');

  out.innerHTML = `
    <p>Reads the AI prompt's example plan (<code>AI_PROMPT_EXAMPLE</code>) with <code>parsePlan()</code> and checks every line against what the prompt promises, then ${EXTRA_EXPECTED.length} extra lines for the forms the example doesn't show, then two checks on the whole prompt (<code>AI_PROMPT</code>).</p>
    <div class="summary">${passed} / ${all.length} as expected</div>
    <h2>Example lines</h2>
    <table><tr><th>#</th><th>Line</th><th>Result</th></tr>${rows(exampleResults, 1)}</table>
    <h2>Extra lines</h2>
    <table><tr><th>#</th><th>Line</th><th>Result</th></tr>${rows(extraResults, exampleResults.length + 1)}</table>
    <h2>The whole prompt</h2>
    <table><tr><th>#</th><th>Check</th><th>Result</th></tr>${rows(promptChecks, exampleResults.length + extraResults.length + 1)}</table>
    <p>${AI_PROMPT.length} characters.</p>
    <textarea id="prompt-box" readonly>${escapeHtml(AI_PROMPT)}</textarea>
  `;
}

render();
