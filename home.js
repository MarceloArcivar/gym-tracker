// Today screen: hero card for the suggested workout day, one tap to start it,
// and a list of the program's other days with when they were last done.
import { getActiveProgram, getWorkoutsForProgram, getLastSessionForWorkout } from './db.js';
import { escapeHtml, todayString } from './util.js';

const section = () => document.getElementById('screen-today');

function daysAgoText(dateStr) {
  if (!dateStr) return 'Never done';
  const diffDays = Math.round((new Date(todayString()) - new Date(dateStr)) / 86400000);
  if (diffDays <= 0) return 'Done today';
  if (diffDays === 1) return 'Done yesterday';
  return `Done ${diffDays} days ago`;
}

// onStartWorkout(workoutId) is supplied by router.js — home.js never
// navigates to the session screen itself, it just asks to start one.
export async function renderTodayScreen(onStartWorkout) {
  const program = await getActiveProgram();

  if (!program) {
    section().innerHTML = `
      <div class="ex-head"><span class="n">Today</span></div>
      <div class="empty-state">No active program yet. Set one up in the Program tab.</div>
    `;
    return;
  }

  const workouts = await getWorkoutsForProgram(program.id);

  if (workouts.length === 0) {
    section().innerHTML = `
      <div class="eyebrow">${escapeHtml(program.name)}</div>
      <div class="h-title" style="margin-top:4px">Today</div>
      <div class="empty-state">This program has no days yet. Add some in the Program tab.</div>
    `;
    return;
  }

  const withLastDate = await Promise.all(workouts.map(async (w) => {
    const lastSession = await getLastSessionForWorkout(w.id);
    return { workout: w, lastDate: lastSession?.date ?? null };
  }));

  // Suggested = whichever day was done longest ago, or never.
  withLastDate.sort((a, b) => (a.lastDate ?? '0000-00-00') < (b.lastDate ?? '0000-00-00') ? -1 : 1);
  const suggested = withLastDate[0];
  const rest = withLastDate.slice(1);

  section().innerHTML = `
    <div class="eyebrow">${escapeHtml(program.name)}</div>
    <div class="hero" style="margin-top:10px">
      <div class="lg"></div>
      <div class="eyebrow">Up next · rested longest</div>
      <h2>${escapeHtml(suggested.workout.name)}</h2>
      <div class="meta">${suggested.workout.exercises.length} exercises · ${daysAgoText(suggested.lastDate)}</div>
      <button class="btn" id="h-start">Start workout</button>
    </div>
    ${rest.length > 0 ? `
      <div style="font-size:12px;color:var(--ink-sub);margin:16px 0 8px;font-weight:600">Or pick another day</div>
      <div class="card" style="padding:6px 16px">
        ${rest.map(({ workout, lastDate }) => `
          <div class="lrow" data-pick-workout="${workout.id}" style="cursor:pointer">
            <div class="tt"><div class="a">${escapeHtml(workout.name)}</div><div class="b">${daysAgoText(lastDate)}</div></div>
            <span class="more">›</span>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;

  document.getElementById('h-start').addEventListener('click', () => onStartWorkout(suggested.workout.id));
  section().querySelectorAll('[data-pick-workout]').forEach((row) => {
    row.addEventListener('click', () => onStartWorkout(row.dataset.pickWorkout));
  });
}
