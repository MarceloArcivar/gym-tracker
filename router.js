// Shows/hides <section class="screen"> elements based on the active tab,
// and calls each screen module's render function. No history/back-stack —
// this is a single-level tab app. Also owns entering/exiting the full-screen
// live logging session, since that's the one cross-screen navigation the
// app needs (screens never import each other for navigation).
import { db } from './db.js';
import { renderTodayScreen } from './home.js';
import { renderProgramScreen, openCreateForm } from './programs.js';
import { renderExercisesScreen } from './exercises.js';
import { renderOnboardingScreen } from './onboarding.js';
import { getOrCreateSessionForWorkout, renderSessionScreen } from './session.js';
import { renderBodyScreen } from './body.js';
import { renderQuickTimerScreen } from './quick-timer.js';

const TABS = ['today', 'program', 'exercises', 'body'];

const RENDERERS = {
  today: () => renderTodayScreen(startWorkout, startQuickTimer),
  program: renderProgramScreen,
  exercises: renderExercisesScreen,
  body: renderBodyScreen
};

function showScreen(name) {
  for (const tab of TABS) {
    const section = document.getElementById(`screen-${tab}`);
    const tabButton = document.querySelector(`.tab[data-tab="${tab}"]`);
    const active = tab === name;
    section.hidden = !active;
    tabButton.classList.toggle('on', active);
  }
  document.getElementById('screen-onboarding').hidden = true;
  document.getElementById('screen-session').hidden = true;
  document.getElementById('tab-bar').hidden = false;
  RENDERERS[name]();
}

async function startWorkout(workoutId) {
  const session = await getOrCreateSessionForWorkout(workoutId);
  await renderSessionScreen(session.id, () => showScreen('today'));
}

function startQuickTimer() {
  renderQuickTimerScreen(() => showScreen('today'));
}

function initTabs() {
  document.querySelectorAll('.tab').forEach((button) => {
    button.addEventListener('click', () => showScreen(button.dataset.tab));
  });
}

async function enterApp(startTab) {
  document.getElementById('tab-bar').hidden = false;
  initTabs();
  showScreen(startTab);
}

async function start() {
  const programCount = await db.programs.count();

  if (programCount === 0) {
    document.getElementById('screen-onboarding').hidden = false;
    renderOnboardingScreen(async ({ jumpTo }) => {
      if (jumpTo === 'program-create') {
        openCreateForm();
        await enterApp('program');
      } else if (jumpTo === 'program') {
        await enterApp('program');
      } else {
        await enterApp('today');
      }
    });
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
