// First-run wizard: shown instead of Today when zero programs exist.
import { db } from './db.js';
import { getSampleList, loadSampleProgram } from './seed.js';
import { escapeHtml, plural, targetText } from './util.js';
import { icon, modeIconHtml } from './ui.js';
import { renderPlanImportScreen } from './plan-import-screen.js';
import { openRestorePicker } from './restore.js';
import { installPlatform, shouldOfferInstall, onInstallStateChange, installStepsHtml, installButtonHtml, wireInstallButton } from './install-guide.js';

const section = () => document.getElementById('screen-onboarding');

let step = 'welcome'; // 'install' | 'welcome' | 'pick' | 'review' | 'import'
let loadedProgramId = null;
let continuedInBrowser = false;
let stopInstallUpdates = null;

const MARK_HTML = `
  <div class="mark" aria-hidden="true">
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="24" cy="24" r="17" opacity=".35"/>
      <path d="M24 32V16M17 22.5l7-7 7 7"/>
    </svg>
  </div>`;

export async function renderOnboardingScreen(onComplete) {
  if (step === 'welcome' || step === 'install') step = !continuedInBrowser && shouldOfferInstall() ? 'install' : 'welcome';
  if (step !== 'install') stopWatchingInstall();

  if (step === 'install') {
    renderInstall(onComplete);
  } else if (step === 'import') {
    await renderPlanImportScreen(section(), {
      backLabel: 'Back',
      onBack: () => { step = 'welcome'; renderOnboardingScreen(onComplete); },
      onSaved: () => { step = 'welcome'; onComplete({ jumpTo: 'today' }); }
    });
  } else if (step === 'pick') {
    renderPick(onComplete);
  } else if (step === 'review') {
    await renderReview(onComplete);
  } else {
    renderWelcome(onComplete);
  }
}

function stopWatchingInstall() {
  if (stopInstallUpdates) stopInstallUpdates();
  stopInstallUpdates = null;
}

function renderInstall(onComplete) {
  const ios = installPlatform() === 'ios';
  section().innerHTML = `
    <div class="welcome install-step">
      <div class="welcome-hero">
        ${MARK_HTML}
        <h1>Add Gym Tracker to your Home Screen</h1>
        <p>${ios
          ? 'Gym Tracker is a web app. On your Home Screen it works like a real app: it opens full screen, works offline in the gym, and keeps your workouts safe. Do this before you set anything up, because the Home Screen app starts fresh.'
          : 'Gym Tracker is a web app. On your Home Screen it works like a real app: it opens full screen and works offline in the gym.'}</p>
      </div>
      <div class="install-body">${installStepsHtml()}</div>
      <div class="welcome-actions">
        ${installButtonHtml()}
        <button type="button" class="btn btn-ghost" id="ob-continue">Continue in the browser</button>
        <div class="note">${ios
          ? "Your workouts will stay in this browser only. They won't move to a Home Screen app you add later."
          : "You can install it later from Settings. Everything you've logged comes with it."}</div>
      </div>
    </div>
  `;
  wireInstallButton(section());
  document.getElementById('ob-continue').addEventListener('click', () => {
    continuedInBrowser = true;
    step = 'welcome';
    renderOnboardingScreen(onComplete);
  });
  if (!stopInstallUpdates) {
    stopInstallUpdates = onInstallStateChange(() => {
      if (step === 'install') renderInstall(onComplete);
      else stopWatchingInstall();
    });
  }
}

function renderWelcome(onComplete) {
  section().innerHTML = `
    <div class="welcome">
      <div class="welcome-hero">
        ${MARK_HTML}
        <h1>Let's set up your training</h1>
        <p>Log fast in the gym, and get told — with reasons — when you've earned the next step.</p>
      </div>
      <div class="welcome-actions">
        <button type="button" class="btn" id="ob-sample">Start with a sample</button>
        <button type="button" class="btn btn-ghost" id="ob-paste">Paste my own plan</button>
        <button type="button" class="btn btn-ghost" id="ob-custom">Build my own</button>
        <button type="button" class="btn-text" id="ob-restore">Restore from a backup</button>
      </div>
    </div>
  `;
  document.getElementById('ob-sample').addEventListener('click', () => {
    step = 'pick';
    renderOnboardingScreen(onComplete);
  });
  document.getElementById('ob-paste').addEventListener('click', () => {
    step = 'import';
    renderOnboardingScreen(onComplete);
  });
  document.getElementById('ob-custom').addEventListener('click', () => {
    step = 'welcome';
    onComplete({ jumpTo: 'program-create' });
  });
  document.getElementById('ob-restore').addEventListener('click', () => openRestorePicker({
    section: section(),
    backLabel: 'Back',
    onBack: () => { step = 'welcome'; renderOnboardingScreen(onComplete); }
  }));
}

function renderPick(onComplete) {
  const samples = getSampleList();
  section().innerHTML = `
    <button type="button" class="back-btn" id="ob-back">${icon('chevronLeft')}Back</button>
    <h1 class="h-title">Choose a starting point</h1>
    <div class="h-sub">Every day, exercise and target is editable after.</div>
    ${samples.map((s) => `
      <button type="button" class="card pick-card ${s.recommended ? 'recommended' : ''}" data-pick-sample="${s.key}">
        ${s.recommended ? '<span class="pill">Recommended</span>' : ''}
        ${s.advanced ? '<span class="pill pill-line">Advanced</span>' : ''}
        <span class="pick-name">${escapeHtml(s.name)}</span>
        <span class="pick-desc">${escapeHtml(s.description)}</span>
        <span class="pick-meta">${escapeHtml(s.meta)}</span>
      </button>
    `).join('')}
  `;
  document.getElementById('ob-back').addEventListener('click', () => {
    step = 'welcome';
    renderOnboardingScreen(onComplete);
  });
  section().querySelectorAll('[data-pick-sample]').forEach((card) => {
    card.addEventListener('click', async () => {
      card.disabled = true;
      const program = await loadSampleProgram(card.dataset.pickSample);
      loadedProgramId = program.id;
      step = 'review';
      renderOnboardingScreen(onComplete);
    });
  });
}

async function renderReview(onComplete) {
  const program = await db.programs.get(loadedProgramId);
  const workouts = await db.workouts.where('programId').equals(program.id).sortBy('order');
  const exerciseIds = [...new Set(workouts.flatMap((w) => w.exercises.map((it) => it.exerciseId)))];
  const exercises = await db.exercises.bulkGet(exerciseIds);
  const exerciseById = Object.fromEntries(exercises.filter(Boolean).map((e) => [e.id, e]));

  section().innerHTML = `
    <h1 class="h-title">${escapeHtml(program.name)}</h1>
    <div class="h-sub">${plural(workouts.length, 'workout day')} · Goal: ${plural(program.sessionsPerWeekGoal, 'day')} a week. You can fine-tune anything later.</div>
    ${workouts.map((w) => `
      <div class="card review-day">
        <span class="eyebrow">${escapeHtml(w.name)}</span>
        ${w.exercises.map((item) => {
          const ex = exerciseById[item.exerciseId];
          if (!ex) return '';
          return `
            <div class="lrow">
              ${modeIconHtml(ex.mode)}
              <span class="tt"><span class="a">${escapeHtml(ex.name)}</span><span class="b">${escapeHtml(targetText(item, ex.mode))}</span></span>
            </div>
          `;
        }).join('')}
      </div>
    `).join('')}
    <div class="sticky-actions">
      <button type="button" class="btn" id="ob-start">Looks good — start training</button>
      <button type="button" class="btn btn-ghost" id="ob-edit">Edit before starting</button>
    </div>
  `;

  document.getElementById('ob-start').addEventListener('click', () => { step = 'welcome'; onComplete({ jumpTo: 'today' }); });
  document.getElementById('ob-edit').addEventListener('click', () => { step = 'welcome'; onComplete({ jumpTo: 'program' }); });
}
