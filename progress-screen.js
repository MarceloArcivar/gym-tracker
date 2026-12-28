// Progress tab: reads only, writes nothing. Engine states come from
// getProgressionState and are never stored.
import { db, getActiveProgram } from './db.js';
import { periodStart, countTrainedDays } from './progress.js';
import { escapeHtml, humanDate, todayString, findPrs, MUSCLES, isUntagged } from './util.js';
import { noticeSheet } from './ui.js';

const section = () => document.getElementById('screen-progress');

const PERIODS = { week: 'This week', '4weeks': 'Last 4 weeks' };

let period = 'week'; // 'week' | '4weeks'
let lastArgs = {};

export async function renderProgressScreen(args = {}) {
  lastArgs = args;
  if (!args.keepPeriod) period = 'week';
  await render();
}

async function loadData() {
  const [sessions, sets, exercises, program] = await Promise.all([
    db.sessions.toArray(),
    db.sets.toArray(),
    db.exercises.toArray(),
    getActiveProgram()
  ]);
  return {
    sessions,
    exerciseById: Object.fromEntries(exercises.map((e) => [e.id, e])),
    sessionById: Object.fromEntries(sessions.map((s) => [s.id, s])),
    allDone: sets.filter((s) => s.done),
    goal: program?.sessionsPerWeekGoal || 3
  };
}

async function render() {
  try {
    const { sessions, exerciseById, sessionById, allDone, goal } = await loadData();
    if (allDone.length === 0) {
      renderEmpty();
      return;
    }

    const weeks = period === 'week' ? 1 : 4;
    const from = periodStart(weeks);
    const to = todayString();
    const inPeriod = (session) => session && session.date >= from && session.date <= to;
    const periodDone = allDone.filter((s) => inPeriod(sessionById[s.sessionId]));

    const days = await countTrainedDays(from);
    const prs = findPrs(exerciseById, sessions, allDone);
    let prCount = 0;
    let levelUpCount = 0;
    for (const session of sessions) {
      if (!inPeriod(session)) continue;
      for (const p of prs[session.id] ?? []) {
        if (p.levelUp) levelUpCount++;
        else prCount++;
      }
    }

    const muscleRows = countByMuscle(periodDone, exerciseById);

    renderFigures({ from, days, goalTotal: goal * weeks, setCount: periodDone.length, prCount, levelUpCount, muscleRows });
  } catch (err) {
    console.error(err);
    section().innerHTML = `
      <h1 class="h-title">Progress</h1>
      <div class="empty-state">Your progress couldn't be loaded. Your workouts are safe.</div>
    `;
    noticeSheet({ title: 'Couldn\'t load your progress', message: 'Nothing was changed. Open the Progress tab again to retry.' });
  }
}

function renderEmpty() {
  section().innerHTML = `
    <h1 class="h-title">Progress</h1>
    <div class="empty-state">
      <div>Nothing to show yet.</div>
      <div>After your first workout, this screen shows days trained against your goal, sets logged, PRs, which exercises are progressing, holding or stalled, and your sets per muscle group.</div>
    </div>
  `;
}

function statHtml(num, label) {
  return `<div class="stat"><span class="stat-num">${num}</span><span class="stat-label">${label}</span></div>`;
}

function countByMuscle(periodDone, exerciseById) {
  const counts = Object.fromEntries(MUSCLES.map((m) => [m, 0]));
  let untagged = 0;
  for (const set of periodDone) {
    const ex = exerciseById[set.exerciseId];
    if (ex && !isUntagged(ex)) counts[ex.muscles[0]]++;
    else untagged++;
  }
  const rows = MUSCLES.map((name) => ({ name, count: counts[name], untagged: false }))
    .sort((a, b) => b.count - a.count);
  if (untagged > 0) rows.push({ name: 'Untagged', count: untagged, untagged: true });
  return rows;
}

function muscleBarsHtml(rows, setCount) {
  const heading = '<div class="section-label">Sets per muscle group</div>';
  if (setCount === 0) {
    const empty = period === 'week' ? 'No sets logged this week yet.' : 'No sets logged in the last 4 weeks.';
    return `${heading}<div class="note">${empty}</div>`;
  }
  const max = Math.max(...rows.map((r) => r.count));
  const rowHtml = (r) => {
    const fill = r.count > 0 ? `<div class="mbar-fill" style="width:${(r.count / max * 100).toFixed(1)}%"></div>` : '';
    return `
      <div class="mbar-row${r.untagged ? ' untagged' : ''}${r.count === 0 ? ' zero' : ''}">
        <span class="mbar-label">${escapeHtml(r.name)}</span>
        <div class="mbar-track" aria-hidden="true">${fill}</div>
        <span class="mbar-count">${r.count}</span>
      </div>`;
  };
  const showUntaggedNote = rows.some((r) => r.untagged);
  return `
    ${heading}
    <div class="card mbar-card">${rows.map(rowHtml).join('')}</div>
    ${showUntaggedNote ? '<div class="note">Untagged counts sets from exercises with no muscle group. Tag them from the card on Today.</div>' : ''}
  `;
}

function renderFigures({ from, days, goalTotal, setCount, prCount, levelUpCount, muscleRows }) {
  const since = period === 'week' ? 'Since Monday' : `Since ${humanDate(from)}`;
  section().innerHTML = `
    <h1 class="h-title">Progress</h1>
    <div class="chips range-chips" role="group" aria-label="Period">
      ${Object.entries(PERIODS).map(([key, label]) => `<button type="button" class="chip ${key === period ? 'on' : ''}" data-period="${key}">${label}</button>`).join('')}
    </div>
    <div class="h-sub">${escapeHtml(since)}</div>
    <div class="stat-grid">
      ${statHtml(`${days} / ${goalTotal}`, 'days trained / goal')}
      ${statHtml(setCount, setCount === 1 ? 'set logged' : 'sets logged')}
      ${statHtml(prCount, prCount === 1 ? 'PR' : 'PRs')}
      ${statHtml(levelUpCount, levelUpCount === 1 ? 'level-up' : 'level-ups')}
    </div>
    <div class="note">Days trained counts each day with a workout of 3 or more logged sets, the same as Today's week strip.</div>
    ${muscleBarsHtml(muscleRows, setCount)}
  `;

  section().querySelectorAll('[data-period]').forEach((chip) => {
    chip.addEventListener('click', () => { period = chip.dataset.period; render(); });
  });
}
