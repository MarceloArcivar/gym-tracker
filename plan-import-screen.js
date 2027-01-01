// "Import from text": paste a plan → review every line → save as a new
// program. Used by the Program tab and by onboarding, so it renders into
// whichever section it's given.
//
// Deliberate exception to "every write goes straight to Dexie": the review is
// a draft held in memory, and nothing is written until Save. Workout data
// (sets) is never involved, so a lost draft costs only a re-paste.
import { db, createProgramFromPlan } from './db.js';
import { parsePlan, normalizeName, suggestMuscle, FORMAT_EXAMPLE, AI_PROMPT, DEFAULT_RUNG } from './plan-import.js';
import { MODES, MUSCLES, escapeHtml, modeLabel, plural, targetText, restText, parseNumber } from './util.js';
import { icon, modeIconHtml, openSheet, noticeSheet, copyTextOrShow } from './ui.js';

const MODE_LIST = [MODES.WEIGHTED, MODES.BODYWEIGHT_PROGRESSION, MODES.SKILL_HOLD];
const AI_PROMPT_START = AI_PROMPT.slice(0, 50);

let ctx = null;          // { el, onBack, onSaved, backLabel }
let stage = 'paste';     // 'paste' | 'review'
let pastedText = '';
let draft = null;        // { programName, goal, days: [{ name, entries }], modeByName, muscleByName }
let library = [];
let nextEntryId = 1;
let saving = false;

export function resetPlanImport() {
  stage = 'paste';
  pastedText = '';
  draft = null;
  saving = false;
}

export async function renderPlanImportScreen(el, { onBack, onSaved, backLabel = 'Back' }) {
  ctx = { el, onBack, onSaved, backLabel };
  if (stage === 'review' && draft) await renderReview();
  else renderPaste();
}

const rerender = () => renderPlanImportScreen(ctx.el, ctx);

// ========== Paste ==========

function renderPaste() {
  ctx.el.innerHTML = `
    <button type="button" class="back-btn" id="pi-back">${icon('chevronLeft')}${escapeHtml(ctx.backLabel)}</button>
    <h1 class="h-title">Paste your plan</h1>
    <div class="h-sub">Paste a plan written in the format below. You'll check every line before anything is saved.</div>
    <div class="field">
      <label class="fl" for="pi-text">Your plan</label>
      <textarea id="pi-text" class="pi-text" rows="12" spellcheck="false" autocapitalize="off" autocomplete="off"
        placeholder="MONDAY – Pull&#10;Weighted pull-up | 4x5 | +10 kg | 150s">${escapeHtml(pastedText)}</textarea>
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-soft" id="pi-paste">Paste</button>
      <button type="button" class="btn btn-soft" id="pi-clear">Clear</button>
    </div>
    <div class="btn-row">
      <button type="button" class="btn btn-soft" id="pi-ai">Copy instructions for an AI chat</button>
    </div>
    <div class="note">Plan written another way? Paste these instructions and your plan into any AI chat, then copy its answer into the box above.</div>
    <details class="card pi-format">
      <summary>Show the format</summary>
      <ul class="pi-format-list">
        <li>A <b>day</b> is a line without <code>|</code>, e.g. <code>MONDAY – Pull</code>. A weekday or "Day 1" at the start is dropped; the rest is the day's name.</li>
        <li>Each <b>exercise</b>: <code>Name | sets x target | load | rest</code>. Load and rest can be left out.</li>
        <li><b>Target:</b> <code>4x5</code> · <code>3x8-10</code> (range) · <code>3x40s</code> or <code>1x5 min</code> (a hold) · <code>3x8/leg</code> · <code>1x10 attempts</code> · <code>3x8s + 10</code> (two exercises in one line).</li>
        <li><b>Load:</b> <code>50 kg</code> · <code>+10 kg</code> (added to bodyweight) · <code>20 kg per hand</code> · <code>BW</code> · <code>BW – Tuck</code> (bodyweight at a level) · <code>Medium band</code>.</li>
        <li><b>Rest:</b> <code>90s</code> · <code>2 min</code> · <code>-</code> for no rest timer.</li>
        <li>Words in brackets, like <code>(check set)</code>, are kept as a note.</li>
        <li>Tip: <b>Copy my plan as text</b> on the Program tab writes your current plan in this format.</li>
        <li>Plan written another way? Use <b>Copy instructions for an AI chat</b> above.</li>
      </ul>
      <pre class="pi-example">${escapeHtml(FORMAT_EXAMPLE)}</pre>
      <button type="button" class="btn-text" id="pi-copy">Copy example</button>
    </details>
    <button type="button" class="btn" id="pi-read" ${pastedText.trim() ? '' : 'disabled'}>Read my plan</button>
  `;

  const textarea = document.getElementById('pi-text');
  const readBtn = document.getElementById('pi-read');
  textarea.addEventListener('input', () => {
    pastedText = textarea.value;
    readBtn.disabled = !pastedText.trim();
  });
  document.getElementById('pi-back').addEventListener('click', () => { resetPlanImport(); ctx.onBack(); });
  document.getElementById('pi-clear').addEventListener('click', () => {
    pastedText = '';
    textarea.value = '';
    readBtn.disabled = true;
    textarea.focus();
  });
  document.getElementById('pi-paste').addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      pastedText = text;
      textarea.value = text;
      readBtn.disabled = !text.trim();
    } catch (err) {
      console.error('Clipboard read failed:', err);
      noticeSheet({ title: "Couldn't read the clipboard", message: 'Your browser didn\'t allow it. Long-press inside the box and choose Paste instead.' });
    }
  });
  document.getElementById('pi-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(FORMAT_EXAMPLE);
      noticeSheet({ title: 'Example copied', message: 'Paste it into Notes and replace it with your own plan.' });
    } catch (err) {
      console.error('Clipboard write failed:', err);
      noticeSheet({ title: "Couldn't copy", message: 'Your browser didn\'t allow it. Long-press the example to select and copy it.' });
    }
  });
  // No await before copyTextOrShow: iPhone Safari refuses a clipboard write that isn't straight from the tap.
  document.getElementById('pi-ai').addEventListener('click', () => {
    copyTextOrShow(AI_PROMPT, {
      copied: {
        title: 'Instructions copied',
        message: "Now open any AI chat, paste them in, and add your plan on the line after MY PLAN:. Send it, copy the chat's whole answer (most chats have a copy button under it), then come back here and tap Paste. Don't paste the instructions into this box: they're for the AI chat. The app only copied text and sends nothing anywhere."
      },
      byHand: {
        title: 'Copy it by hand',
        message: "Your browser didn't let the app copy. The instructions are in the box below: tap and hold inside it, choose Select All, then Copy.",
        label: 'Instructions for the AI chat',
        note: 'Nothing was changed. Paste them into any AI chat, add your plan after MY PLAN:, then copy its answer back into the box on this screen.'
      }
    });
  });
  readBtn.addEventListener('click', readPlan);
}

async function readPlan() {
  if (pastedText.includes(AI_PROMPT_START)) {
    noticeSheet({
      title: "That's the AI instructions",
      message: "The box has the instructions for the AI chat, not a plan. Paste them into an AI chat with your plan, then paste the chat's answer here. Nothing was changed."
    });
    return;
  }
  const parsed = parsePlan(pastedText);
  const lineCount = parsed.days.reduce((n, d) => n + d.entries.length, 0);
  if (lineCount === 0) {
    noticeSheet({
      title: 'No exercises found',
      message: 'Each exercise needs its parts separated by |, like "Back squat | 4x5 | 50 kg | 150s". Tap "Show the format" for more.'
    });
    return;
  }
  library = await db.exercises.toArray();
  draft = {
    programName: 'My plan',
    goal: Math.min(7, Math.max(1, parsed.days.filter((d) => d.entries.length).length)),
    days: parsed.days.map((d) => ({ name: d.name, entries: d.entries.flatMap(toEntries) })),
    modeByName: {},
    muscleByName: {},  // missing = use the suggestion; null = left untagged on purpose
    rungByName: {}  // library ladder level chosen for a missing rung, per exercise
  };
  stage = 'review';
  window.scrollTo(0, 0);
  await renderReview();
}

function toEntries(e) {
  const id = nextEntryId++;
  if (e.status === 'unreadable') return [{ id, type: 'unreadable', line: e.line, reason: e.reason, editing: false, skipped: false }];
  if (e.kind === 'combo') return [{ id, type: 'combo', name: e.name, line: e.line, parts: e.parts, question: e.question.text }];
  return [itemEntry(e.item, e.line, id)];
}

function itemEntry(item, line, id = nextEntryId++) {
  return {
    id, type: 'item', line, item: { ...item },
    weightQ: item.questions.find((q) => q.kind === 'weight')?.text ?? null,
    restQ: item.questions.find((q) => q.kind === 'rest')?.text ?? null,
    weightAnswer: null,   // number | 'skip' | null
    restAnswered: false,
    skipped: false
  };
}

// ========== Resolving a draft line into what will be saved ==========

function libraryMatch(name) {
  const key = normalizeName(name);
  return library.find((ex) => normalizeName(ex.name) === key) ?? null;
}

// One exercise has one mode: a library match decides it; otherwise the first
// line with that name does, and a mode change applies to every line of it.
function modeFor(entry, match) {
  if (match) return match.mode;
  const key = normalizeName(entry.item.name);
  draft.modeByName[key] ??= entry.item.mode;
  return draft.modeByName[key];
}

function muscleFor(name) {
  const key = normalizeName(name);
  return key in draft.muscleByName ? draft.muscleByName[key] : suggestMuscle(name);
}

function resolve(entry) {
  const it = entry.item;
  const match = libraryMatch(it.name);
  const mode = modeFor(entry, match);
  const questions = [];
  const fields = {
    sets: it.sets,
    restSeconds: it.restSeconds,
    repsMax: null,
    perSide: it.perSide ?? null,
    loadNote: null,
    note: it.note ?? null
  };
  if (entry.restQ && !entry.restAnswered) questions.push({ kind: 'rest', text: entry.restQ });

  if (mode === MODES.WEIGHTED) {
    fields.reps = it.reps ?? it.targetReps ?? 5;
    fields.repsMax = it.repsMax ?? null;
    if (it.weight != null) {
      fields.weight = it.weight;
      fields.loadNote = it.loadNote ?? null;
    } else if (entry.weightQ) {
      if (typeof entry.weightAnswer === 'number') {
        fields.weight = entry.weightAnswer;
      } else {
        fields.weight = 0;
        fields.loadNote = it.loadNote ?? null;
        if (entry.weightAnswer !== 'skip') questions.push({ kind: 'weight', text: entry.weightQ });
      }
    } else {
      fields.weight = 0;
    }
  } else {
    if (mode === MODES.SKILL_HOLD) {
      fields.targetDuration = it.targetDuration ?? 20;
    } else {
      fields.targetReps = it.targetReps ?? it.reps ?? 5;
      fields.repsMax = it.repsMax ?? null;
    }
    const wanted = it.targetRung ?? DEFAULT_RUNG;
    const chosen = draft.rungByName[`${normalizeName(it.name)}|${wanted}`];
    if (match && !(match.rungs || []).includes(wanted)) {
      if (chosen) fields.targetRung = chosen;
      else {
        fields.targetRung = null;
        questions.push({ kind: 'rung', key: `${normalizeName(it.name)}|${wanted}`, text: `${match.name}: your library's ladder doesn't have "${wanted}". Which level?`, rungs: match.rungs || [] });
      }
    } else {
      fields.targetRung = wanted;
    }
  }

  const modeNote = match && match.mode !== it.mode ? `logged as ${modeLabel(mode)}, like your library` : '';
  const muscle = match ? null : muscleFor(it.name);
  return { name: match ? match.name : it.name, mode, muscle, match, fields, questions, modeNote };
}

// The same missing rung on several days is one question (it's one exercise).
function collectQuestions() {
  const list = [];
  const seenRung = new Set();
  for (const day of draft.days) {
    for (const e of day.entries) {
      if (e.type === 'combo') list.push({ kind: 'split', text: e.question, entry: e });
      else if (e.type === 'unreadable' && !e.skipped) list.push({ kind: 'unreadable', text: `"${e.line}" couldn't be read. Edit it or skip it below.`, entry: e });
      else if (e.type === 'item' && !e.skipped) {
        for (const q of resolve(e).questions) {
          if (q.kind === 'rung') { if (seenRung.has(q.key)) continue; seenRung.add(q.key); }
          list.push({ ...q, entry: e });
        }
      }
    }
  }
  return list;
}

function findEntry(id) {
  for (const day of draft.days) {
    const idx = day.entries.findIndex((e) => e.id === id);
    if (idx !== -1) return { day, idx, entry: day.entries[idx] };
  }
  return null;
}

// ========== Review ==========

async function renderReview() {
  const questions = collectQuestions();
  const items = draft.days.flatMap((d) => d.entries.filter((e) => e.type === 'item' && !e.skipped));
  const matched = new Set();
  const created = new Set();
  for (const e of items) {
    const r = resolve(e);
    (r.match ? matched : created).add(r.match ? r.match.id : normalizeName(e.item.name));
  }
  const dayCount = draft.days.filter((d) => d.entries.some((e) => e.type === 'item' && !e.skipped)).length;
  const canSave = questions.length === 0 && dayCount > 0 && !saving;

  ctx.el.innerHTML = `
    <button type="button" class="back-btn" id="pi-back">${icon('chevronLeft')}Edit text</button>
    <h1 class="h-title">Check your plan</h1>
    <div class="h-sub">${plural(dayCount, 'day')} · ${plural(matched.size, 'exercise')} from your library · ${created.size} new. Nothing is saved until you tap Save.</div>
    <div class="field-row">
      <div class="field"><label class="fl" for="pi-name">Program name</label><input type="text" id="pi-name" value="${escapeHtml(draft.programName)}"></div>
      <div class="field pi-goal"><label class="fl" for="pi-goal">Days per week</label><input type="text" id="pi-goal" inputmode="numeric" value="${draft.goal}"></div>
    </div>
    ${questions.length ? `
      <div class="card pi-questions">
        <div class="eyebrow eyebrow-gold">${plural(questions.length, 'thing')} to decide</div>
        ${questions.map(questionHtml).join('')}
      </div>
    ` : ''}
    ${draft.days.map((day, di) => `
      <div class="card review-day">
        <input type="text" class="pi-dayname" data-day-name="${di}" value="${escapeHtml(day.name)}" aria-label="Day name">
        ${day.entries.length ? day.entries.map(entryHtml).join('') : '<div class="pi-empty">No exercises under this day — it will be left out.</div>'}
      </div>
    `).join('')}
    <div class="sticky-actions">
      <button type="button" class="btn" id="pi-save" ${canSave ? '' : 'disabled'}>Save as new program</button>
      ${!canSave && !saving ? `<div class="pi-save-hint">${questions.length ? `Answer the ${plural(questions.length, 'question')} at the top to save.` : 'Add at least one exercise to save.'}</div>` : ''}
    </div>
  `;
  wireReview();
}

function questionHtml(q) {
  const id = q.entry.id;
  let controls = '';
  if (q.kind === 'split') {
    const [a, b] = q.entry.parts;
    controls = `
      <div class="pi-q-sub">Split: ${escapeHtml(a.name)} (${escapeHtml(targetText(a, a.mode))}) and ${escapeHtml(b.name)} (${escapeHtml(targetText(b, b.mode))})</div>
      <div class="btn-row">
        <button type="button" class="btn" data-split="${id}">Split into 2</button>
        <button type="button" class="btn btn-soft" data-keep="${id}">Keep as one</button>
      </div>`;
  } else if (q.kind === 'weight') {
    controls = `
      <div class="pi-q-weight">
        <input type="text" inputmode="decimal" id="pi-w-${id}" placeholder="kg" aria-label="Weight in kg">
        <button type="button" class="btn" data-set-weight="${id}">Set</button>
      </div>
      <button type="button" class="btn-text" data-skip-weight="${id}">Fill in at the first session</button>`;
  } else if (q.kind === 'rung') {
    controls = `<div class="chips">${q.rungs.map((r) => `<button type="button" class="chip" data-rung-key="${escapeHtml(q.key)}" data-rung="${escapeHtml(r)}">${escapeHtml(r)}</button>`).join('')}</div>`;
  } else if (q.kind === 'rest') {
    controls = `<button type="button" class="btn btn-soft" data-rest-ok="${id}">Use the default rest</button>`;
  }
  return `<div class="pi-q"><div class="pi-q-text">${escapeHtml(q.text)}</div>${controls}</div>`;
}

function entryHtml(e) {
  if (e.type === 'unreadable') {
    if (e.skipped) {
      return `<div class="lrow pi-row-off"><span class="tt"><span class="a">${escapeHtml(e.line)}</span><span class="b">Skipped</span></span><button type="button" class="btn-text" data-unskip-line="${e.id}">Undo</button></div>`;
    }
    if (e.editing) {
      return `
        <div class="pi-bad">
          <input type="text" class="pi-line-input" id="pi-line-${e.id}" value="${escapeHtml(e.line)}" autocapitalize="off" spellcheck="false" aria-label="Edit line">
          <div class="btn-row">
            <button type="button" class="btn" data-reread="${e.id}">Read again</button>
            <button type="button" class="btn btn-soft" data-cancel-edit="${e.id}">Cancel</button>
          </div>
        </div>`;
    }
    return `
      <div class="pi-bad">
        <div class="pi-bad-line">${escapeHtml(e.line)}</div>
        <div class="pi-bad-reason">${escapeHtml(e.reason)}</div>
        <div class="card-actions">
          <button type="button" class="btn-text" data-edit-line="${e.id}">Edit line</button>
          <button type="button" class="btn-text" data-skip-line="${e.id}">Skip line</button>
        </div>
      </div>`;
  }
  if (e.type === 'combo') {
    return `<div class="lrow pi-row-q"><span class="tt"><span class="a">${escapeHtml(e.name)}</span><span class="b">Two exercises in one line — answer above</span></span></div>`;
  }
  const r = resolve(e);
  if (e.skipped) {
    return `<div class="lrow tap pi-row-off" data-entry="${e.id}" role="button" tabindex="0"><span class="tt"><span class="a">${escapeHtml(r.name)}</span><span class="b">Left out · tap to put back</span></span></div>`;
  }
  const shown = { ...r.fields, targetRung: r.fields.targetRung ?? '?' };
  const rest = restText(r.fields);
  const line = `${modeLabel(r.mode)} · ${targetText(shown, r.mode)}${rest ? ` · ${rest}` : ''}`;
  return `
    <div class="lrow tap pi-item ${r.questions.length ? 'pi-row-q' : ''}" data-entry="${e.id}" role="button" tabindex="0">
      ${modeIconHtml(r.mode)}
      <span class="tt">
        <span class="a">${escapeHtml(r.name)}</span>
        <span class="b">${escapeHtml(line)}</span>
        <span class="pi-tag ${r.match ? '' : 'new'}">${r.match ? 'Matches your library' : `New · ${escapeHtml(r.muscle ?? 'Pick muscle')}`}${r.modeNote ? ` · ${escapeHtml(r.modeNote)}` : ''}</span>
      </span>
      <span class="more">${icon('chevronRight')}</span>
    </div>`;
}

function wireReview() {
  const el = ctx.el;
  const on = (sel, fn) => el.querySelectorAll(sel).forEach((node) => node.addEventListener('click', (ev) => fn(node, ev)));
  const entryOf = (node, attr) => findEntry(Number(node.dataset[attr]));

  document.getElementById('pi-back').addEventListener('click', () => { stage = 'paste'; draft = null; rerender(); });
  document.getElementById('pi-name').addEventListener('input', (e) => { draft.programName = e.target.value; });
  document.getElementById('pi-goal').addEventListener('change', (e) => {
    draft.goal = Math.min(7, Math.max(1, Math.round(parseNumber(e.target.value) ?? NaN) || draft.goal));
    e.target.value = draft.goal;
  });
  el.querySelectorAll('[data-day-name]').forEach((input) => {
    input.addEventListener('input', () => { draft.days[Number(input.dataset.dayName)].name = input.value; });
  });

  on('[data-split]', (n) => {
    const f = entryOf(n, 'split');
    f.day.entries.splice(f.idx, 1, ...f.entry.parts.map((p) => itemEntry(p, f.entry.line)));
    rerender();
  });
  on('[data-keep]', (n) => {
    const f = entryOf(n, 'keep');
    const [first, second] = f.entry.parts;
    const merged = { ...first, name: f.entry.name, note: [first.note, `+ ${targetText(second, second.mode)}`].filter(Boolean).join(', ') };
    f.day.entries.splice(f.idx, 1, itemEntry(merged, f.entry.line));
    rerender();
  });
  on('[data-set-weight]', (n) => {
    const f = entryOf(n, 'setWeight');
    const kg = parseNumber(document.getElementById(`pi-w-${f.entry.id}`).value);
    if (kg === null || kg <= 0) { noticeSheet({ title: 'Enter a weight', message: 'Type the kilograms, e.g. 7.5 — or choose "Fill in at the first session".' }); return; }
    f.entry.weightAnswer = kg;
    rerender();
  });
  on('[data-skip-weight]', (n) => { entryOf(n, 'skipWeight').entry.weightAnswer = 'skip'; rerender(); });
  on('[data-rung-key]', (n) => { draft.rungByName[n.dataset.rungKey] = n.dataset.rung; rerender(); });
  on('[data-rest-ok]', (n) => { entryOf(n, 'restOk').entry.restAnswered = true; rerender(); });

  on('[data-edit-line]', (n) => { entryOf(n, 'editLine').entry.editing = true; rerender(); });
  on('[data-cancel-edit]', (n) => { entryOf(n, 'cancelEdit').entry.editing = false; rerender(); });
  on('[data-skip-line]', (n) => { entryOf(n, 'skipLine').entry.skipped = true; rerender(); });
  on('[data-unskip-line]', (n) => { entryOf(n, 'unskipLine').entry.skipped = false; rerender(); });
  on('[data-reread]', (n) => {
    const f = entryOf(n, 'reread');
    const text = document.getElementById(`pi-line-${f.entry.id}`).value.trim();
    const parsedEntries = parsePlan(text).days.flatMap((d) => d.entries);
    if (parsedEntries.length === 0) {
      Object.assign(f.entry, { line: text, reason: 'An exercise line needs its parts separated by |', editing: false });
    } else {
      f.day.entries.splice(f.idx, 1, ...parsedEntries.flatMap(toEntries));
    }
    rerender();
  });

  el.querySelectorAll('[data-entry]').forEach((row) => {
    const open = () => openEntrySheet(Number(row.dataset.entry));
    row.addEventListener('click', open);
    row.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') open(); });
  });

  const saveBtn = document.getElementById('pi-save');
  if (saveBtn) saveBtn.addEventListener('click', save);
}

function openEntrySheet(id) {
  const f = findEntry(id);
  if (!f) return;
  const entry = f.entry;
  if (entry.skipped) { entry.skipped = false; rerender(); return; }
  const r = resolve(entry);
  const shownMuscle = r.match ? r.match.muscles?.[0] ?? null : r.muscle;
  const sheet = openSheet({
    title: r.name,
    bodyHtml: `
      <div class="field">
        <label class="fl" for="pi-ename">Name</label>
        <input type="text" id="pi-ename" value="${escapeHtml(entry.item.name)}">
      </div>
      <div class="field">
        <span class="fl">Mode</span>
        <div class="chips" id="pi-modes">
          ${MODE_LIST.map((m) => `<button type="button" class="chip ${m === r.mode ? 'on' : ''}" data-mode="${m}" ${r.match ? 'disabled' : ''}>${modeLabel(m)}</button>`).join('')}
        </div>
        <div class="field-hint">${r.match
          ? `"${escapeHtml(r.match.name)}" is already in your library as ${modeLabel(r.match.mode)} — it keeps that mode so its history carries over.`
          : 'Applies to every line with this name — they become one exercise.'}</div>
      </div>
      <div class="field">
        <span class="fl">Muscle</span>
        <div class="chips" id="pi-muscles">
          ${MUSCLES.map((m) => `<button type="button" class="chip ${m === shownMuscle ? 'on' : ''}" data-muscle="${escapeHtml(m)}" ${r.match ? 'disabled' : ''}>${escapeHtml(m)}</button>`).join('')}
        </div>
        <div class="field-hint" id="pi-muscle-hint">${r.match
          ? `"${escapeHtml(r.match.name)}" is already in your library, so it keeps its own muscle. Change it in Exercises → Edit exercise.`
          : muscleHint(r.muscle)}</div>
      </div>
      <div class="field-hint pi-sheet-line">From: ${escapeHtml(entry.line)}</div>
      <button type="button" class="btn" id="pi-edone">Done</button>
      <button type="button" class="btn btn-soft" id="pi-eskip">Leave out of the plan</button>
    `,
    onClose: () => rerender()
  });
  const nameInput = sheet.body.querySelector('#pi-ename');
  sheet.body.querySelector('#pi-modes').addEventListener('click', (ev) => {
    const chip = ev.target.closest('[data-mode]');
    if (!chip || chip.disabled) return;
    draft.modeByName[normalizeName(entry.item.name)] = chip.dataset.mode;
    sheet.body.querySelectorAll('#pi-modes .chip').forEach((c) => c.classList.toggle('on', c === chip));
  });
  sheet.body.querySelector('#pi-muscles').addEventListener('click', (ev) => {
    const chip = ev.target.closest('[data-muscle]');
    if (!chip || chip.disabled) return;
    draft.muscleByName[normalizeName(entry.item.name)] = chip.dataset.muscle;
    sheet.body.querySelectorAll('#pi-muscles .chip').forEach((c) => c.classList.toggle('on', c === chip));
    sheet.body.querySelector('#pi-muscle-hint').textContent = muscleHint(chip.dataset.muscle);
  });
  sheet.body.querySelector('#pi-edone').addEventListener('click', () => {
    const name = nameInput.value.trim();
    if (name && name !== entry.item.name) {
      const oldKey = normalizeName(entry.item.name);
      const newKey = normalizeName(name);
      const oldMode = draft.modeByName[oldKey];
      entry.item.name = name;
      if (oldMode && !draft.modeByName[newKey]) draft.modeByName[newKey] = oldMode;
      if (oldKey in draft.muscleByName && !(newKey in draft.muscleByName)) draft.muscleByName[newKey] = draft.muscleByName[oldKey];
    }
    sheet.close();
  });
  sheet.body.querySelector('#pi-eskip').addEventListener('click', () => { entry.skipped = true; sheet.close(); });
}

function muscleHint(muscle) {
  return muscle
    ? 'Main muscle worked. Applies to every line with this name.'
    : 'Not sure? Leave it. The exercise still saves, and you can tag it later.';
}

// ========== Save ==========

async function save() {
  if (saving || collectQuestions().length) return;
  saving = true;
  try {
    library = await db.exercises.toArray();
    const newByKey = new Map();
    const days = [];
    for (const day of draft.days) {
      const items = [];
      for (const e of day.entries) {
        if (e.type !== 'item' || e.skipped) continue;
        const r = resolve(e);
        if (r.match) {
          items.push({ exerciseId: r.match.id, fields: r.fields });
          continue;
        }
        const key = normalizeName(r.name);
        if (!newByKey.has(key)) newByKey.set(key, { key, name: r.name, mode: r.mode, muscle: r.muscle, rungs: [] });
        const ex = newByKey.get(key);
        if (r.mode !== MODES.WEIGHTED && !ex.rungs.includes(r.fields.targetRung)) ex.rungs.push(r.fields.targetRung);
        items.push({ exerciseKey: key, fields: r.fields });
      }
      if (items.length) days.push({ name: day.name.trim() || `Day ${days.length + 1}`, items });
    }
    await createProgramFromPlan({
      name: draft.programName.trim() || 'My plan',
      sessionsPerWeekGoal: draft.goal,
      newExercises: [...newByKey.values()],
      days
    });
    resetPlanImport();
    ctx.onSaved();
  } catch (err) {
    saving = false;
    console.error('Saving the imported plan failed:', err);
    noticeSheet({ title: "Couldn't save the plan", message: 'Nothing was saved. Please try again.' });
    rerender();
  }
}
