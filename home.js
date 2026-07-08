// Today screen. Phase 1: shows the active program and its days, read-only —
// starting a live session is built in Phase 2.
import { getActiveProgram, getWorkoutsForProgram } from './db.js';
import { escapeHtml } from './util.js';

const section = () => document.getElementById('screen-today');

export async function renderTodayScreen() {
  const program = await getActiveProgram();

  if (!program) {
    section().innerHTML = `
      <div class="ex-head"><span class="n">Today</span></div>
      <div class="empty-state">No active program yet. Set one up in the Program tab.</div>
    `;
    return;
  }

  const workouts = await getWorkoutsForProgram(program.id);

  section().innerHTML = `
    <div class="eyebrow">${escapeHtml(program.name)}</div>
    <div class="h-title" style="margin-top:4px">Today</div>
    ${workouts.length === 0
      ? '<div class="empty-state">This program has no days yet. Add some in the Program tab.</div>'
      : `<div class="card" style="padding:6px 16px">${workouts.map((w) => `
          <div class="lrow">
            <div class="tt"><div class="a">${escapeHtml(w.name)}</div><div class="b">${w.exercises.length} exercise${w.exercises.length === 1 ? '' : 's'}</div></div>
          </div>
        `).join('')}</div>`
    }
    <div class="note" style="margin-top:14px">Live workout logging arrives in Phase 2 — for now, build out your program in the Program tab.</div>
  `;
}
