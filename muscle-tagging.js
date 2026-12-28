// Quick tagging sheet for exercises with no muscle group, shared by Today and
// Settings → Check my library. Writes only the exercise's `muscles` field.
import { db, updateExercise } from './db.js';
import { MUSCLES, isUntagged, escapeHtml } from './util.js';
import { icon, openSheet, noticeSheet, modeIconHtml } from './ui.js';

export async function getUntaggedExercises() {
  return (await db.exercises.orderBy('name').toArray()).filter(isUntagged);
}

function tagBodyHtml(exercises) {
  const rows = exercises.map((ex) => {
    const current = ex.muscles?.[0];
    return `
      <div class="check-item">
        <div class="check-head">${modeIconHtml(ex.mode)}<div class="check-name">${escapeHtml(ex.name)}</div></div>
        <div class="chips">
          ${MUSCLES.map((m) => `<button type="button" class="chip ${m === current ? 'on' : ''}" data-tag-id="${ex.id}" data-muscle="${escapeHtml(m)}">${escapeHtml(m)}</button>`).join('')}
        </div>
      </div>`;
  }).join('');
  const allTagged = !exercises.some(isUntagged);
  return `
    <p class="sheet-note">Tap the main muscle for each exercise. Each tap is saved straight away. Logged sets aren't changed.</p>
    <div>${rows}</div>
    ${allTagged ? `<div class="check-done">${icon('check')}<div>All tagged. Every exercise here has a muscle group now.</div></div>` : ''}
    <button type="button" class="btn" id="mt-done">Done</button>
  `;
}

export async function openMuscleTaggingSheet({ onClose = null } = {}) {
  const initial = await getUntaggedExercises();
  const ids = initial.map((ex) => ex.id);
  const sheet = openSheet({ title: 'Tag muscle groups', bodyHtml: tagBodyHtml(initial), onClose });

  const rerender = async () => {
    const exercises = (await db.exercises.bulkGet(ids)).filter(Boolean);
    const scrollTop = sheet.body.scrollTop;
    sheet.body.innerHTML = tagBodyHtml(exercises);
    sheet.body.scrollTop = scrollTop;
  };

  sheet.body.addEventListener('click', async (ev) => {
    if (ev.target.closest('#mt-done')) { sheet.close(); return; }
    const chip = ev.target.closest('[data-tag-id]');
    if (!chip) return;
    try {
      await updateExercise(chip.dataset.tagId, { muscles: [chip.dataset.muscle] });
    } catch (err) {
      console.error(err);
      noticeSheet({ title: "Couldn't tag that exercise", message: 'Nothing was changed. Please try again.' });
      return;
    }
    await rerender();
  });
}
