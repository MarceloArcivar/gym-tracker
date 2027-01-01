// Edit-a-past-set page, shared by Exercise History and Past workouts.
// Renders into the section the caller gives it; onDone returns to the caller.
import { db, updateSet, clearSet } from './db.js';
import { MODES, QUALITIES, escapeHtml, humanDate, formatSet, isAddedLoad, parseNumber, rungPos } from './util.js';
import { icon, confirmSheet, noticeSheet } from './ui.js';

function isClearedSet(set) {
  return set.skipped && set.weight == null && set.reps == null && set.rung == null && set.duration == null;
}

export async function renderSetEditor({ section, setId, backLabel, onDone }) {
  const set = await db.sets.get(setId);
  const exercise = set ? await db.exercises.get(set.exerciseId) : null;
  if (!set || !exercise) { onDone(); return; }
  const session = await db.sessions.get(set.sessionId);

  const cleared = isClearedSet(set);
  const unlogged = !set.done && !set.skipped;
  const added = isAddedLoad(session?.targetsSnapshot, set.exerciseId);

  const removedRung = typeof set.rung === 'string' && set.rung !== '' && rungPos(exercise, set.rung) === -1;
  const rungSelect = () => `
    <div class="field">
      <label class="fl" for="es-rung">Level</label>
      <select id="es-rung">${removedRung ? `<option value="${escapeHtml(set.rung)}" selected>${escapeHtml(set.rung)} (removed)</option>` : ''}${exercise.rungs.map((r) => `<option value="${escapeHtml(r)}" ${r === set.rung ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}</select>
    </div>`;

  section.innerHTML = `
    <button type="button" class="back-btn" id="es-back">${icon('chevronLeft')}${escapeHtml(backLabel ?? exercise.name)}</button>
    <h1 class="h-title">Edit set</h1>
    <div class="h-sub">${escapeHtml(humanDate(session?.date))}${set.skipped ? ' · Skipped' : unlogged ? ' · Not logged' : ''}</div>
    ${exercise.mode === MODES.WEIGHTED ? `
      <div class="field-row">
        <div class="field"><label class="fl" for="es-weight">${added ? 'Added weight (kg)' : 'Weight (kg)'}</label><input type="text" inputmode="decimal" id="es-weight" value="${set.weight ?? 0}"></div>
        <div class="field"><label class="fl" for="es-reps">Reps</label><input type="text" inputmode="numeric" id="es-reps" value="${set.reps ?? 0}"></div>
      </div>
    ` : exercise.mode === MODES.BODYWEIGHT_PROGRESSION ? `
      ${rungSelect()}
      <div class="field"><label class="fl" for="es-reps">Reps</label><input type="text" inputmode="numeric" id="es-reps" value="${set.reps ?? 0}"></div>
    ` : `
      ${rungSelect()}
      <div class="field"><label class="fl" for="es-duration">Duration (seconds)</label><input type="text" inputmode="numeric" id="es-duration" value="${set.duration ?? 0}"></div>
      <div class="field">
        <label class="fl" for="es-quality">Quality</label>
        <select id="es-quality">${QUALITIES.map((q) => `<option ${q === (set.quality || 'Clean') ? 'selected' : ''}>${q}</option>`).join('')}</select>
      </div>
    `}
    <div class="field"><label class="fl" for="es-note">Note</label><input type="text" id="es-note" value="${escapeHtml(set.comment || '')}"></div>
    ${cleared ? '' : `
    <div class="card-actions">
      <button type="button" class="pill pill-line pill-btn" id="es-toggle-skip">${set.skipped ? 'Mark not skipped' : 'Mark skipped'}</button>
      <button type="button" class="pill pill-line pill-btn danger" id="es-clear">Clear set</button>
    </div>`}
    <div class="warn-note">${cleared
      ? 'This set was cleared. To log it again, type what you did and tap Save changes.'
      : unlogged
        ? 'This set wasn\'t logged. To log it, type what you did and tap Save changes; this may change the progression note. To leave it out, tap Mark skipped.'
        : 'Editing this may change the progression note for this exercise.'}</div>
    <button type="button" class="btn" id="es-save">Save changes</button>
  `;

  document.getElementById('es-back').addEventListener('click', () => onDone());
  document.getElementById('es-toggle-skip')?.addEventListener('click', async () => {
    try {
      // touch: false so editing an old set can't revive that session for 12 h (same as clearSet).
      await updateSet(set.id, { skipped: !set.skipped }, { touch: false });
    } catch (err) {
      console.error(err);
      noticeSheet({ title: "Couldn't update that set", message: 'Nothing was changed. Please try again.' });
      return;
    }
    onDone();
  });
  document.getElementById('es-clear')?.addEventListener('click', async () => {
    const when = humanDate(session?.date);
    const ok = await confirmSheet({
      title: 'Clear this set?',
      message: set.done
        ? `${formatSet(exercise, set, { added })} from ${when} will be emptied and kept as a skipped set. Its values and note are removed for good. This can't be undone.`
        : unlogged
          ? `This set from ${when} was never logged. It will be emptied and kept as a skipped set.${set.comment ? ' Its note is removed for good.' : ''}`
          : `This skipped set from ${when} will be emptied. Its values and note are removed for good. This can't be undone.`,
      confirmLabel: 'Clear set',
      danger: true
    });
    if (!ok) return;
    try {
      await clearSet(set.id);
    } catch (err) {
      console.error(err);
      noticeSheet({ title: "Couldn't clear that set", message: 'Nothing was changed. Please try again.' });
      return;
    }
    onDone();
  });
  document.getElementById('es-save').addEventListener('click', async () => {
    const num = (id) => parseNumber(document.getElementById(id).value) ?? 0;
    const comment = document.getElementById('es-note').value.trim();
    let fields;
    if (exercise.mode === MODES.WEIGHTED) {
      fields = { weight: num('es-weight'), reps: num('es-reps') };
    } else if (exercise.mode === MODES.BODYWEIGHT_PROGRESSION) {
      fields = { rung: document.getElementById('es-rung').value, reps: num('es-reps') };
    } else {
      fields = { rung: document.getElementById('es-rung').value, duration: num('es-duration'), quality: document.getElementById('es-quality').value };
    }
    try {
      await updateSet(set.id, { comment, done: true, skipped: false, ...fields }, { touch: false });
    } catch (err) {
      console.error(err);
      noticeSheet({ title: "Couldn't save that set", message: 'Nothing was changed. Please try again.' });
      return;
    }
    onDone();
  });
}
