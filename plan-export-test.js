// Dev check for plan-import-test.html: writes a made-up program with
// planToText, reads the text back with parsePlan, and compares every line with
// what was planned. In memory only: never imports db.js or Dexie.
import { parsePlan, planToText, normalizeName, DEFAULT_RUNG } from './plan-import.js';
import { MODES, escapeHtml, modeLabel } from './util.js';

const W = MODES.WEIGHTED;
const L = MODES.BODYWEIGHT_PROGRESSION;
const H = MODES.SKILL_HOLD;

const LIBRARY = [
  { id: 'wpu', name: 'Weighted pull-up', mode: W },
  { id: 'curl', name: 'EZ-bar curl', mode: W },
  { id: 'row', name: 'Row (cable)', mode: W },
  { id: 'hammer', name: 'Curl | hammer', mode: W },
  { id: 'pullup', name: 'Pull-up', mode: L, rungs: ['Band-assisted', 'Negatives', 'Bodyweight'] },
  { id: 'mu', name: 'Muscle-up', mode: L, rungs: ['Heavy band', 'Medium band', 'Light band', 'Bodyweight'] },
  { id: 'fl', name: 'Front lever', mode: H, rungs: ['Tuck', 'Advanced tuck', 'Straddle', 'Full'] },
  { id: 'face', name: 'Face pull', mode: W },
  { id: 'lat', name: 'Lateral raise', mode: W },
  { id: 'squat', name: 'Back squat', mode: W },
  { id: 'bss', name: 'Bulgarian split squat', mode: W },
  { id: 'dip', name: 'Weighted dip', mode: W },
  { id: 'pistol', name: 'Pistol squat', mode: L, rungs: ['Assisted', 'Box', 'Full'] },
  { id: 'calf', name: 'Single-leg calf raise', mode: L, rungs: ['Bodyweight'] },
  { id: 'side', name: 'Side plank', mode: H, rungs: ['Bodyweight'] },
  { id: 'planche', name: 'Planche lean', mode: H, rungs: ['Bodyweight'] },
  { id: 'kick', name: 'Freestanding kick-ups', mode: L, rungs: ['Bodyweight'] },
  { id: 'hs', name: 'Handstand Hold', mode: H, rungs: ['Wall-assisted', 'Freestanding'] }
];

const it = (exerciseId, why, fields) => ({ exerciseId, why, ...fields });

const DAYS = [
  { name: 'Monday Pull', order: 0, exercises: [
    it('wpu', 'added weight, rest in seconds', { sets: 4, reps: 5, weight: 10, loadNote: 'added', restSeconds: 150 }),
    it('curl', 'rep range', { sets: 3, reps: 8, repsMax: 10, weight: 20, restSeconds: 75 }),
    it('row', 'decimal kg, name with ( ), default rest', { sets: 3, reps: 8, repsMax: 10, weight: 22.5, restSeconds: null }),
    it('hammer', '0 kg, name with |', { sets: 3, reps: 12, weight: 0, restSeconds: 60 }),
    it('pullup', 'ladder at a level (BW – Negatives), no rest timer', { sets: 3, targetReps: 5, targetRung: 'Negatives', restSeconds: 0 }),
    it('mu', 'ladder at a band level', { sets: 2, targetReps: 2, targetRung: 'Medium band', restSeconds: 150 }),
    it('fl', 'hold at a level (BW – Tuck)', { sets: 4, targetDuration: 8, targetRung: 'Tuck', restSeconds: 80 }),
    it('face', 'weight label still to fill in', { sets: 2, reps: 15, weight: 0, loadNote: 'Light', restSeconds: 60 }),
    it('lat', 'old label after a known weight', { sets: 2, reps: 15, weight: 20, loadNote: 'Light', restSeconds: 60 })
  ] },
  { name: 'Legs | core', order: 1, exercises: [
    it('squat', '0 kg warm-up, default rest', { sets: 2, reps: 5, weight: 0, restSeconds: null }),
    it('squat', 'same exercise twice in a day, rest in minutes', { sets: 4, reps: 5, weight: 50, restSeconds: 120 }),
    it('bss', 'per leg and per hand', { sets: 2, reps: 8, perSide: 'leg', weight: 16, loadNote: 'per hand', restSeconds: 90 }),
    it('dip', 'added and per hand', { sets: 3, reps: 6, weight: 10, loadNote: 'added, per hand', restSeconds: 120 }),
    it('pistol', 'ladder with range and per leg', { sets: 3, targetReps: 5, repsMax: 8, perSide: 'leg', targetRung: 'Assisted', restSeconds: 80 }),
    it('calf', 'ladder at Bodyweight (BW), per leg, no rest timer', { sets: 3, targetReps: 15, perSide: 'leg', targetRung: 'Bodyweight', restSeconds: 0 }),
    it('side', 'hold with per side', { sets: 3, targetDuration: 20, perSide: 'side', targetRung: 'Bodyweight', restSeconds: 60 })
  ] },
  { name: 'Rest day', order: 2, exercises: [] },
  { name: 'Day 3', order: 3, exercises: [
    it('planche', 'note, default rest', { sets: 1, targetDuration: 10, targetRung: 'Bodyweight', note: 'check set', restSeconds: null }),
    it('planche', 'same exercise again, no note', { sets: 3, targetDuration: 20, targetRung: 'Bodyweight', restSeconds: 60 }),
    it('kick', 'two-part note', { sets: 1, targetReps: 10, targetRung: 'Bodyweight', note: 'check set, attempts', restSeconds: 40 }),
    it('hs', 'hold in whole minutes; note with ( ), |, ×, —', { sets: 1, targetDuration: 300, targetRung: 'Wall-assisted', note: 'wall (chest in) | 3 × 10 — easy', restSeconds: 0 })
  ] }
];

const exerciseById = Object.fromEntries(LIBRARY.map((e) => [e.id, e]));
const libraryMatch = (name) => LIBRARY.find((e) => normalizeName(e.name) === normalizeName(name)) ?? null;
const tidy = (s) => String(s).replace(/[()|]/g, ' ').replace(/[×✕✖]/g, 'x').replace(/[–—−]/g, '-').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const show = (v) => (v === null || v === undefined ? 'none' : JSON.stringify(v));

function planned(item, ex) {
  const p = { sets: item.sets, restSeconds: item.restSeconds ?? null, note: item.note?.trim() || null, perSide: item.perSide ?? null };
  if (ex.mode === W) {
    return { ...p, reps: item.reps, repsMax: item.repsMax > item.reps ? item.repsMax : null, weight: item.weight ?? 0, loadNote: item.loadNote || null };
  }
  if (ex.mode === H) return { ...p, targetDuration: item.targetDuration, targetRung: item.targetRung ?? DEFAULT_RUNG };
  return { ...p, targetReps: item.targetReps, repsMax: item.repsMax > item.targetReps ? item.repsMax : null, targetRung: item.targetRung ?? DEFAULT_RUNG };
}

// What the import review would save for this line on the same phone: the
// library match decides the mode, as resolve() in plan-import-screen.js does.
// A weight question is answered "Fill in at the first session".
function readBack(p, ex) {
  const r = { sets: p.sets, restSeconds: p.restSeconds, note: p.note ?? null, perSide: p.perSide ?? null };
  const weightQ = p.questions.find((q) => q.kind === 'weight') ?? null;
  const otherQ = p.questions.filter((q) => q.kind !== 'weight');
  if (ex.mode === W) {
    r.reps = p.reps ?? p.targetReps ?? 5;
    r.repsMax = p.repsMax ?? null;
    if (p.weight != null) { r.weight = p.weight; r.loadNote = p.loadNote ?? null; }
    else { r.weight = 0; r.loadNote = weightQ ? p.loadNote ?? null : null; }
  } else if (ex.mode === H) {
    r.targetDuration = p.targetDuration ?? 20;
    r.targetRung = p.targetRung ?? DEFAULT_RUNG;
  } else {
    r.targetReps = p.targetReps ?? p.reps ?? 5;
    r.repsMax = p.repsMax ?? null;
    r.targetRung = p.targetRung ?? DEFAULT_RUNG;
  }
  return { fields: r, weightQ: ex.mode === W ? weightQ : null, otherQ };
}

function checkLine(item, entry) {
  const ex = exerciseById[item.exerciseId];
  const fails = [];
  const expectedDiffs = [];
  const notes = [];
  if (!entry) return { status: 'fail', fails: ['missing from the text'], expectedDiffs, notes };
  if (entry.status === 'unreadable') return { status: 'fail', fails: [`unreadable: ${entry.reason}`], expectedDiffs, notes };
  if (entry.kind !== 'item') return { status: 'fail', fails: ['read as two exercises in one line'], expectedDiffs, notes };

  const p = entry.item;
  const match = libraryMatch(p.name);
  if (!match || match.id !== ex.id) fails.push(`name "${p.name}" matches ${match ? `"${match.name}"` : 'nothing in the library'}, not "${ex.name}"`);

  const want = planned(item, ex);
  const { fields, weightQ, otherQ } = readBack(p, ex);
  for (const q of otherQ) fails.push(`the importer would ask: ${q.text}`);
  if (weightQ) {
    if (want.weight === 0 && want.loadNote && fields.loadNote === want.loadNote) notes.push(`asks "${weightQ.text}"; Fill in at the first session restores it`);
    else fails.push(`the importer would ask: ${weightQ.text}`);
  }
  if (ex.mode !== W && !(ex.rungs || []).includes(fields.targetRung)) fails.push(`level "${fields.targetRung}" isn't in the library's ladder, so the importer would ask`);

  for (const key of Object.keys(want)) {
    const a = fields[key];
    const b = want[key];
    if (a === b) continue;
    if (key === 'loadNote' && typeof b === 'string' && a === b.toLowerCase()) expectedDiffs.push(`load label comes back lower case (${show(a)})`);
    else if (key === 'perSide' && ex.mode === H && a === null) expectedDiffs.push(`per ${b} isn't carried on a hold`);
    else if (key === 'note' && typeof b === 'string' && a === tidy(b)) expectedDiffs.push(`note tidied to ${show(a)}`);
    else fails.push(`${key}: planned ${show(b)}, read back ${show(a)}`);
  }
  const status = fails.length ? 'fail' : expectedDiffs.length ? 'expected' : 'pass';
  return { status, fails, expectedDiffs, notes };
}

function checkDayName(planName, readName) {
  const want = planName.trim();
  if (readName === want) return { status: 'pass', text: '' };
  if (readName === tidy(want.replace(/\|/g, '/'))) return { status: 'expected', text: '| in a day name is written as /' };
  return { status: 'fail', text: `planned ${show(want)}, read back ${show(readName)}` };
}

const LABEL = { pass: 'PASS', expected: 'expected difference', fail: 'FAIL' };
const ROW_CLASS = { pass: '', expected: 'question', fail: 'unreadable' };

function render() {
  const out = document.getElementById('rt-out');
  const result = planToText(DAYS, exerciseById);
  const parsed = parsePlan(result.text);
  const writtenDays = DAYS.filter((d) => d.exercises.some((i) => exerciseById[i.exerciseId]));
  const plannedLines = writtenDays.reduce((n, d) => n + d.exercises.length, 0);

  let lineOk = 0;
  let lineTotal = 0;
  let dayOk = 0;
  let rows = '';
  const dayTotal = Math.max(writtenDays.length, parsed.days.length);
  for (let d = 0; d < dayTotal; d++) {
    const day = writtenDays[d];
    const back = parsed.days[d];
    const dayCheck = !day ? { status: 'fail', text: 'an extra day in the text' }
      : !back ? { status: 'fail', text: 'day missing from the text' }
      : checkDayName(day.name, back.name);
    if (dayCheck.status !== 'fail') dayOk++;
    rows += `<tr class="${ROW_CLASS[dayCheck.status]}"><td></td><td><b>Day: ${escapeHtml(day?.name ?? '—')}</b></td><td>${escapeHtml(back?.header ?? '')}</td><td><b>${LABEL[dayCheck.status]}</b>${dayCheck.text ? ` · ${escapeHtml(dayCheck.text)}` : ''}</td></tr>`;

    const items = day?.exercises ?? [];
    const entries = back?.entries ?? [];
    for (let i = 0; i < Math.max(items.length, entries.length); i++) {
      lineTotal++;
      const item = items[i];
      const entry = entries[i];
      const check = item ? checkLine(item, entry) : { status: 'fail', fails: ['an extra line in the text'], expectedDiffs: [], notes: [] };
      if (check.status !== 'fail') lineOk++;
      const ex = item && exerciseById[item.exerciseId];
      const detail = [...check.fails, ...check.expectedDiffs, ...check.notes].join(' · ');
      rows += `<tr class="${ROW_CLASS[check.status]}">
        <td>${lineTotal}</td>
        <td>${ex ? `${escapeHtml(ex.name)} <span class="src">${escapeHtml(modeLabel(ex.mode))} · ${escapeHtml(item.why)}</span>` : '—'}</td>
        <td>${escapeHtml(entry?.line ?? '')}</td>
        <td><b>${LABEL[check.status]}</b>${detail ? ` · ${escapeHtml(detail)}` : ''}</td>
      </tr>`;
    }
  }

  const countsOk = result.dayCount === writtenDays.length && result.exerciseCount === plannedLines;
  out.innerHTML = `
    <p>Writes a made-up program (${DAYS.length} days, one of them empty) with <code>planToText()</code>, reads the text back with <code>parsePlan()</code>, and checks every line against the plan as the import review would save it on the same phone.</p>
    <div class="summary">${lineOk} / ${lineTotal} lines round-trip · days ${dayOk} / ${dayTotal}</div>
    <p>planToText counts: ${result.dayCount} days, ${result.exerciseCount} exercises · ${countsOk ? 'PASS' : `<b>FAIL</b> (expected ${writtenDays.length} days, ${plannedLines} exercises)`}</p>
    <h2>Written text</h2>
    <pre>${escapeHtml(result.text)}</pre>
    <h2>Read back</h2>
    <table><tr><th>#</th><th>Planned</th><th>Written line</th><th>Result</th></tr>${rows}</table>
  `;
}

render();
