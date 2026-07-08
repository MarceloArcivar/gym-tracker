// First-run wizard: shown instead of Today when zero programs exist.
import { db } from './db.js';
import { getSampleList, loadSampleProgram } from './seed.js';
import { escapeHtml, modeLabel } from './util.js';

const section = () => document.getElementById('screen-onboarding');

let step = 'welcome'; // 'welcome' | 'pick' | 'review'
let loadedProgramId = null;

export async function renderOnboardingScreen(onComplete) {
  if (step === 'pick') {
    renderPick(onComplete);
  } else if (step === 'review') {
    await renderReview(onComplete);
  } else {
    renderWelcome(onComplete);
  }
}

function renderWelcome(onComplete) {
  section().innerHTML = `
    <div class="welcome">
      <div class="mark"></div>
      <h2>Let's set up your training</h2>
      <p>Build a program from scratch, or start from one and make it yours.</p>
      <button class="btn" id="ob-sample" style="margin-bottom:10px">Start with a sample</button>
      <button class="btn btn-ghost" id="ob-custom">Build my own</button>
    </div>
  `;
  document.getElementById('ob-sample').addEventListener('click', () => {
    step = 'pick';
    renderOnboardingScreen(onComplete);
  });
  document.getElementById('ob-custom').addEventListener('click', () => {
    step = 'welcome'; // reset for any future first-run edge case
    onComplete({ jumpTo: 'program-create' });
  });
}

function renderPick(onComplete) {
  const samples = getSampleList();
  section().innerHTML = `
    <div class="screen" style="padding:0">
      <div class="h-title" style="margin-top:12px">Choose a starting point</div>
      <div class="h-sub">Every day, exercise and target is editable after.</div>
      ${samples.map((s) => `
        <div class="card" data-pick-sample="${s.key}" style="cursor:pointer;${s.recommended ? 'border-color:var(--forest);border-width:1.5px' : ''}">
          ${s.recommended ? '<span class="pill">Recommended</span>' : ''}
          <div class="ex-head" style="margin-top:${s.recommended ? '8px' : '0'}"><span class="n" style="font-size:18px">${escapeHtml(s.name)}</span></div>
          <div class="h-sub" style="margin:2px 0 0">${escapeHtml(s.description)}</div>
        </div>
      `).join('')}
    </div>
  `;
  section().querySelectorAll('[data-pick-sample]').forEach((card) => {
    card.addEventListener('click', async () => {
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
    <div class="screen" style="padding:0">
      <div class="h-title" style="margin-top:12px">${escapeHtml(program.name)}</div>
      <div class="h-sub">Looks good? You can fine-tune anything.</div>
      ${workouts.map((w) => `
        <div class="card">
          <span class="eyebrow">${escapeHtml(w.name)}</span>
          ${w.exercises.map((item) => {
            const ex = exerciseById[item.exerciseId];
            if (!ex) return '';
            return `
              <div class="lrow">
                <div class="ico">${ex.mode === 'weighted' ? 'W' : ex.mode === 'bodyweight-progression' ? 'P' : 'S'}</div>
                <div class="tt"><div class="a">${escapeHtml(ex.name)}</div><div class="b">${item.sets} sets · ${modeLabel(ex.mode)}</div></div>
              </div>
            `;
          }).join('')}
        </div>
      `).join('')}
      <button class="btn" id="ob-start" style="margin-top:14px">Looks good — start training</button>
      <button class="btn btn-ghost" id="ob-edit" style="margin-top:10px">Edit before starting</button>
    </div>
  `;

  document.getElementById('ob-start').addEventListener('click', () => onComplete({ jumpTo: 'today' }));
  document.getElementById('ob-edit').addEventListener('click', () => onComplete({ jumpTo: 'program' }));
}
