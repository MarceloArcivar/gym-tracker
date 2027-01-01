// Shows/hides <section class="screen"> elements based on the active tab,
// and calls each screen module's render function. No history/back-stack —
// this is a single-level tab app. Also owns the full-screen moments that
// cross screens (live session, quick timer, settings, past workouts), since screens never
// import each other for navigation.
import { db } from './db.js';
import { renderTodayScreen } from './home.js';
import { renderProgressScreen } from './progress-screen.js';
import { renderProgramScreen, openCreateForm } from './programs.js';
import { renderExercisesScreen, openExerciseHistory } from './exercises.js';
import { renderOnboardingScreen } from './onboarding.js';
import { addStarterLibraryIfNewPhone } from './starter-exercises.js';
import { keepDataOnPhone } from './backup.js';
import { getOrCreateSessionForWorkout, renderSessionScreen } from './session.js';
import { renderBodyScreen } from './body.js';
import { renderQuickTimerScreen } from './quick-timer.js';
import { renderSettingsScreen } from './settings.js';
import { renderPastWorkoutsScreen } from './past-workouts.js';
import { icon, replayAnimation } from './ui.js';

const TABS = ['today', 'progress', 'program', 'exercises', 'body'];
const TAB_LABELS = { today: 'Today', progress: 'Progress', program: 'Program', exercises: 'Exercises', body: 'Body' };
const FULL_SCREENS = ['onboarding', 'session', 'settings', 'past-workouts'];

const RENDERERS = {
  today: (opts) => renderTodayScreen({
    onStartWorkout: startWorkout,
    onQuickTimer: startQuickTimer,
    onSettings: openSettings,
    onPastWorkouts: () => openPastWorkouts('today'),
    onOpenProgram: () => showScreen('program', { fromTab: true }),
    justFinished: !!opts.finished
  }),
  progress: (opts) => renderProgressScreen({
    keepPeriod: !!opts.keepPeriod,
    onPastWorkouts: () => openPastWorkouts('progress'),
    onOpenExercise: (id) => {
      openExerciseHistory(id, { backLabel: TAB_LABELS.progress, onBack: () => showScreen('progress', { keepPeriod: true }) });
      showScreen('exercises');
    }
  }),
  program: () => renderProgramScreen({ onGoToday: () => showScreen('today') }),
  exercises: renderExercisesScreen,
  body: renderBodyScreen
};

let currentTab = null;

function showScreen(name, opts = {}) {
  for (const tab of TABS) {
    const active = tab === name;
    document.getElementById(`screen-${tab}`).hidden = !active;
    const button = document.querySelector(`.tab[data-tab="${tab}"]`);
    button.classList.toggle('on', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  for (const s of FULL_SCREENS) document.getElementById(`screen-${s}`).hidden = true;
  document.getElementById('tab-bar').hidden = false;
  const section = document.getElementById(`screen-${name}`);
  if (currentTab !== name || opts.finished) replayAnimation(section, 'fade-in');
  currentTab = name;
  RENDERERS[name](opts);
}

async function startWorkout(workoutId) {
  const session = await getOrCreateSessionForWorkout(workoutId);
  currentTab = null;
  await renderSessionScreen(session.id, (opts) => showScreen('today', opts));
}

function startQuickTimer() {
  currentTab = null;
  renderQuickTimerScreen(() => showScreen('today'));
}

function openSettings() {
  for (const tab of TABS) document.getElementById(`screen-${tab}`).hidden = true;
  const section = document.getElementById('screen-settings');
  section.hidden = false;
  replayAnimation(section, 'fade-in');
  currentTab = null;
  renderSettingsScreen(() => showScreen('today'));
}

function openPastWorkouts(backTo = 'today') {
  for (const tab of TABS) document.getElementById(`screen-${tab}`).hidden = true;
  for (const s of FULL_SCREENS) document.getElementById(`screen-${s}`).hidden = true;
  const section = document.getElementById('screen-past-workouts');
  section.hidden = false;
  replayAnimation(section, 'fade-in');
  currentTab = null;
  renderPastWorkoutsScreen(() => showScreen(backTo, { keepPeriod: true }), TAB_LABELS[backTo]);
}

let tabsReady = false;

function initTabs() {
  if (tabsReady) return;
  tabsReady = true;
  document.querySelectorAll('.tab').forEach((button) => {
    const tab = button.dataset.tab;
    button.innerHTML = `${icon(tab)}<span class="tab-label">${TAB_LABELS[tab]}</span>`;
    button.addEventListener('click', () => showScreen(tab, { fromTab: true }));
  });
}

async function enterApp(startTab) {
  document.getElementById('tab-bar').hidden = false;
  initTabs();
  showScreen(startTab);
  if (await db.programs.count() > 0) keepDataOnPhone();
}

// The welcome screen (onboarding). Build my own opens the Program tab's
// create form with the tab bar hidden, so setup isn't left by accident:
// Cancel comes back here, Create program shows the tab bar.
function showWelcome() {
  for (const tab of TABS) document.getElementById(`screen-${tab}`).hidden = true;
  for (const s of FULL_SCREENS) document.getElementById(`screen-${s}`).hidden = true;
  document.getElementById('tab-bar').hidden = true;
  currentTab = null;
  document.getElementById('screen-onboarding').hidden = false;
  renderOnboardingScreen(async ({ jumpTo }) => {
    if (jumpTo === 'program-create') {
      openCreateForm({
        onCancel: showWelcome,
        onCreated: () => { document.getElementById('tab-bar').hidden = false; keepDataOnPhone(); }
      });
      await enterApp('program');
      document.getElementById('tab-bar').hidden = true;
    } else if (jumpTo === 'program') {
      await enterApp('program');
    } else {
      await enterApp('today');
    }
  });
}

async function start() {
  const programCount = await db.programs.count();

  if (programCount === 0) {
    try {
      await addStarterLibraryIfNewPhone();
    } catch (err) {
      console.error('Failed to add the starter exercises:', err);
    }
    showWelcome();
  } else {
    await enterApp('today');
  }
}

db.open()
  .then(start)
  .catch((err) => {
    console.error('Failed to open database:', err);
  });

export { showScreen };
