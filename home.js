// Today screen: hero card for the suggested workout day (or "Resume"), the
// weekly streak strip, the last workout, and the program's other days.
import { db, getActiveProgram, getWorkoutsForProgram, lastSessionForWorkout, findOpenSession, groupSetsBySession } from './db.js';
import { loggedSessionsFrom, getWeekProgress, getLastWorkout } from './progress.js';
import { escapeHtml, todayString, humanDate, parseDate, plural, targetText } from './util.js';
import { icon, openSheet, modeIconHtml, pastWorkoutsCardHtml } from './ui.js';
import { getUntaggedExercises, openMuscleTaggingSheet } from './muscle-tagging.js';

const section = () => document.getElementById('screen-today');

let lastArgs = null;

function lastDoneText(dateStr) {
  if (!dateStr) return 'Never done';
  const h = humanDate(dateStr);
  return h === 'Today' || h === 'Yesterday' ? `Done ${h.toLowerCase()}` : `Last done ${h}`;
}

function headerHtml(programName) {
  const longDate = parseDate(todayString()).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return `
    <div class="today-head">
      <div>
        <div class="eyebrow">${escapeHtml(longDate)}</div>
        <h1 class="h-title">Today</h1>
        ${programName ? `<div class="today-program">${escapeHtml(programName)}</div>` : ''}
      </div>
      <button type="button" class="icon-btn" id="h-settings" aria-label="Settings">${icon('settings')}</button>
    </div>
  `;
}

function quickTimerButtonHtml() {
  return `<button type="button" class="fab" id="h-quick-timer" aria-label="Quick timer">${icon('timer')}</button>`;
}

function weekStripHtml(week, justFinished) {
  const dots = week.days.map((d) => {
    const cls = ['wk-dot', d.done ? 'done' : '', d.isToday ? 'today' : '', d.future ? 'future' : '', d.isToday && d.done && justFinished ? 'fill-in' : '']
      .filter(Boolean).join(' ');
    return `<div class="wk-day"><span class="${cls}"></span><span class="wk-letter">${d.letter}</span></div>`;
  }).join('');
  const streak = week.weeksInRow > 0
    ? `${plural(week.weeksInRow, 'week')} in a row at your goal`
    : 'Hit your weekly goal to start a streak';
  return `
    <div class="card week-card">
      <div class="week-top">
        <span class="eyebrow">This week</span>
        <span class="pill ${week.thisWeek >= week.goal ? '' : 'pill-line'}">${week.thisWeek} / ${week.goal} days</span>
      </div>
      <div class="wk-strip">${dots}</div>
      <div class="week-streak">${streak}</div>
    </div>
  `;
}

function lastWorkoutHtml(last) {
  if (!last) return '';
  const parts = [plural(last.setCount, 'set'), plural(last.exerciseCount, 'exercise')];
  if (last.volume > 0) parts.push(`${last.volume.toLocaleString()} kg`);
  return `
    <div class="card last-card">
      <div class="eyebrow">Last workout · ${escapeHtml(humanDate(last.date))}</div>
      <div class="last-name">${escapeHtml(last.name)}</div>
      <div class="last-meta">${parts.join(' · ')}</div>
    </div>
  `;
}

function untaggedCardHtml(n) {
  if (n === 0) return '';
  return `
    <div class="card list-card">
      <button type="button" class="lrow tap" id="h-untagged">
        <span class="tt"><span class="a">${plural(n, 'exercise')} ${n === 1 ? 'has' : 'have'} no muscle group</span><span class="b">${n === 1 ? 'Tap to tag it' : 'Tap to tag them'}</span></span>
        <span class="more">${icon('chevronRight')}</span>
      </button>
    </div>
  `;
}

// A look at another day before committing to it — nothing is created until Start.
async function openDayPreview(workout, lastDate, onStart) {
  const exercises = await db.exercises.bulkGet(workout.exercises.map((it) => it.exerciseId));
  const rows = workout.exercises.map((item, i) => {
    const ex = exercises[i];
    if (!ex) return '';
    return `
      <div class="lrow">
        ${modeIconHtml(ex.mode)}
        <span class="tt"><span class="a">${escapeHtml(ex.name)}</span><span class="b">${escapeHtml(targetText(item, ex.mode))}</span></span>
      </div>`;
  }).join('');
  const sheet = openSheet({
    title: workout.name,
    bodyHtml: `
      <p class="sheet-note">${plural(workout.exercises.length, 'exercise')} · ${lastDoneText(lastDate)}</p>
      <div class="sheet-list">${rows || '<div class="empty-state">No exercises in this day yet.</div>'}</div>
      <button type="button" class="btn" id="dp-start" ${rows ? '' : 'disabled'}>Start workout</button>
      <button type="button" class="btn btn-soft" id="dp-cancel">Cancel</button>
    `
  });
  sheet.body.querySelector('#dp-cancel').addEventListener('click', () => sheet.close());
  sheet.body.querySelector('#dp-start').addEventListener('click', async () => {
    await sheet.close({ instant: true });
    onStart(workout.id);
  });
}

// The callbacks are supplied by router.js — home.js never navigates itself.
export async function renderTodayScreen(args) {
  lastArgs = args;
  const { onStartWorkout, onQuickTimer, onSettings, onPastWorkouts, onOpenProgram, justFinished = false } = args;
  const program = await getActiveProgram();

  const wireCommon = () => {
    document.getElementById('h-quick-timer').addEventListener('click', () => onQuickTimer());
    document.getElementById('h-settings').addEventListener('click', () => onSettings());
    document.getElementById('h-past-workouts').addEventListener('click', () => onPastWorkouts());
  };

  if (!program) {
    section().innerHTML = `
      ${headerHtml(null)}
      <div class="empty-state">No active program yet. Set one up in the Program tab.</div>
      ${pastWorkoutsCardHtml('h-past-workouts')}
      ${quickTimerButtonHtml()}
    `;
    wireCommon();
    return;
  }

  const workouts = await getWorkoutsForProgram(program.id);
  if (workouts.length === 0) {
    section().innerHTML = `
      ${headerHtml(program.name)}
      <div class="empty-state">This program has no days yet.</div>
      <button type="button" class="btn" id="h-add-first-day">${icon('plus')}Add your first day</button>
      ${pastWorkoutsCardHtml('h-past-workouts')}
      ${quickTimerButtonHtml()}
    `;
    wireCommon();
    document.getElementById('h-add-first-day').addEventListener('click', () => onOpenProgram?.());
    return;
  }

  const [sessions, sets, untagged] = await Promise.all([
    db.sessions.toArray(),
    db.sets.toArray(),
    getUntaggedExercises()
  ]);
  const setsBySession = groupSetsBySession(sets);
  const logged = loggedSessionsFrom(sessions, sets);
  const inProgress = findOpenSession(workouts, sessions, setsBySession);
  const week = getWeekProgress(logged, program.sessionsPerWeekGoal || 3);
  const last = await getLastWorkout(logged, setsBySession);

  const withLastDate = workouts.map((w) => ({
    workout: w,
    lastDate: lastSessionForWorkout(w.id, sessions, setsBySession)?.date ?? null
  }));

  // Suggested = whichever day was done longest ago, or never.
  withLastDate.sort((a, b) => ((a.lastDate ?? '0000-00-00') < (b.lastDate ?? '0000-00-00') ? -1 : 1));
  const heroEntry = inProgress
    ? withLastDate.find((w) => w.workout.id === inProgress.workout.id) ?? { workout: inProgress.workout, lastDate: null }
    : withLastDate[0];
  const rest = withLastDate.filter((w) => w.workout.id !== heroEntry.workout.id);

  section().innerHTML = `
    ${headerHtml(program.name)}
    <div class="hero">
      <div class="lg"></div>
      <div class="eyebrow">${inProgress ? 'Continue where you left off' : 'Up next · rested longest'}</div>
      <h2>${escapeHtml(heroEntry.workout.name)}</h2>
      <div class="meta">${inProgress ? `Started ${escapeHtml(humanDate(inProgress.session.date).toLowerCase())} · in progress` : `${plural(heroEntry.workout.exercises.length, 'exercise')} · ${lastDoneText(heroEntry.lastDate)}`}</div>
      <button type="button" class="btn" id="h-start">${inProgress ? 'Resume workout' : 'Start workout'}</button>
    </div>
    ${weekStripHtml(week, justFinished)}
    ${lastWorkoutHtml(last)}
    ${pastWorkoutsCardHtml('h-past-workouts')}
    ${untaggedCardHtml(untagged.length)}
    ${rest.length > 0 ? `
      <div class="section-label">Or pick another day</div>
      <div class="card list-card">
        ${rest.map(({ workout, lastDate }) => `
          <button type="button" class="lrow tap" data-pick-workout="${workout.id}">
            <span class="tt"><span class="a">${escapeHtml(workout.name)}</span><span class="b">${plural(workout.exercises.length, 'exercise')} · ${lastDoneText(lastDate)}</span></span>
            <span class="more">${icon('chevronRight')}</span>
          </button>
        `).join('')}
      </div>
    ` : ''}
    ${quickTimerButtonHtml()}
  `;

  document.getElementById('h-start').addEventListener('click', () => onStartWorkout(heroEntry.workout.id));
  wireCommon();
  document.getElementById('h-untagged')?.addEventListener('click', () => {
    openMuscleTaggingSheet({ onClose: () => renderTodayScreen({ ...lastArgs, justFinished: false }) });
  });
  section().querySelectorAll('[data-pick-workout]').forEach((row) => {
    row.addEventListener('click', () => {
      const entry = rest.find((w) => w.workout.id === row.dataset.pickWorkout);
      openDayPreview(entry.workout, entry.lastDate, onStartWorkout);
    });
  });
}
