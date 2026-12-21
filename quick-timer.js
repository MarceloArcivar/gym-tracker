// Standalone interval timer — not tied to any exercise, program, or set.
// Nothing here is written to the database; it's a pure sets/hold/rest
// countdown for whatever you're doing that isn't part of the plan
// (mobility, breathing, an ice bath, anything). Same auto-cycle shape as
// the skill-hold flow in session.js, deliberately kept separate since one
// writes training data and the other never does.
import { escapeHtml } from './util.js';
import { icon, replayAnimation } from './ui.js';
import { primeSound, tickHoldEnding, tickRestEnding, soundToggleHtml, wireSoundToggle } from './sound.js';

const section = () => document.getElementById('screen-session');

const REST_STEP = 15;
const HOLD_STEP = 5;
const DIAL_CIRCUMFERENCE = 414;

let qt = null;
let qtDraft = null;
let qtInterval = null;

function stopQtInterval() {
  if (qtInterval) { clearInterval(qtInterval); qtInterval = null; }
}

export function renderQuickTimerScreen(onExit) {
  document.querySelectorAll('.screen').forEach((el) => { el.hidden = true; });
  document.getElementById('screen-session').hidden = false;
  document.getElementById('tab-bar').hidden = true;
  document.getElementById('screen-session').classList.remove('flush');
  qt = null;
  renderSetup(onExit);
}

function closeButtonHtml() {
  return `<button type="button" class="back-btn" id="qt-close">${icon('chevronLeft')}Close timer</button>`;
}

function wireClose(onExit) {
  document.getElementById('qt-close').addEventListener('click', () => {
    stopQtInterval();
    qt = null;
    onExit();
  });
}

function renderSetup(onExit) {
  stopQtInterval();
  if (!qtDraft) {
    qtDraft = { label: '', sets: 4, holdSeconds: 40, restSeconds: 60 };
  }

  section().innerHTML = `
    ${closeButtonHtml()}
    <div class="ex-head"><span class="n">Quick timer</span></div>
    <div class="h-sub">Not tied to any exercise — just a sets / hold / rest countdown.</div>
    <div class="field">
      <label class="fl" for="qt-label">What are you timing? (optional)</label>
      <input type="text" id="qt-label" value="${escapeHtml(qtDraft.label)}" placeholder="e.g. Ice bath, Breathing, Abs">
    </div>
    <div class="card log-panel">
      ${stepperRow('sets', 'Sets', qtDraft.sets)}
      ${stepperRow('hold', 'Hold time', `${qtDraft.holdSeconds}s`)}
      ${stepperRow('rest', 'Rest between', `${qtDraft.restSeconds}s`)}
      <div class="log-panel-sound">${soundToggleHtml('qt-sound-toggle')}</div>
    </div>
    <button type="button" class="btn btn-log qt-start" id="qt-start">Start</button>
  `;

  wireClose(onExit);
  wireSoundToggle('qt-sound-toggle');
  document.getElementById('qt-label').addEventListener('input', (e) => { qtDraft.label = e.target.value; });
  document.getElementById('qt-sets-minus').addEventListener('click', () => {
    qtDraft.sets = Math.max(1, qtDraft.sets - 1);
    document.getElementById('qt-sets-display').textContent = qtDraft.sets;
  });
  document.getElementById('qt-sets-plus').addEventListener('click', () => {
    qtDraft.sets += 1;
    document.getElementById('qt-sets-display').textContent = qtDraft.sets;
  });
  document.getElementById('qt-hold-minus').addEventListener('click', () => {
    qtDraft.holdSeconds = Math.max(5, qtDraft.holdSeconds - HOLD_STEP);
    document.getElementById('qt-hold-display').textContent = `${qtDraft.holdSeconds}s`;
  });
  document.getElementById('qt-hold-plus').addEventListener('click', () => {
    qtDraft.holdSeconds += HOLD_STEP;
    document.getElementById('qt-hold-display').textContent = `${qtDraft.holdSeconds}s`;
  });
  document.getElementById('qt-rest-minus').addEventListener('click', () => {
    qtDraft.restSeconds = Math.max(REST_STEP, qtDraft.restSeconds - REST_STEP);
    document.getElementById('qt-rest-display').textContent = `${qtDraft.restSeconds}s`;
  });
  document.getElementById('qt-rest-plus').addEventListener('click', () => {
    qtDraft.restSeconds += REST_STEP;
    document.getElementById('qt-rest-display').textContent = `${qtDraft.restSeconds}s`;
  });
  document.getElementById('qt-start').addEventListener('click', () => {
    primeSound();
    qt = {
      label: qtDraft.label.trim(),
      totalSets: qtDraft.sets,
      holdSeconds: qtDraft.holdSeconds,
      restSeconds: qtDraft.restSeconds,
      phase: 'countdown',
      setIndex: 0,
      countdownValue: 5
    };
    qtDraft = null;
    renderCountdown(onExit);
  });
}

function stepperRow(key, label, value) {
  return `
    <div class="stepper-row">
      <span class="stepper-label">${label}</span>
      <div class="stepper big">
        <button type="button" id="qt-${key}-minus" aria-label="Less">${icon('minus')}</button>
        <span class="num" id="qt-${key}-display">${value}</span>
        <button type="button" id="qt-${key}-plus" aria-label="More">${icon('plus')}</button>
      </div>
    </div>
  `;
}

function labelSubline() {
  return qt.label ? escapeHtml(qt.label) : 'Quick timer';
}

function renderCountdown(onExit) {
  stopQtInterval();
  section().innerHTML = `
    ${closeButtonHtml()}
    <div class="ex-head"><span class="n">${labelSubline()}</span></div>
    <div class="h-sub">Set ${qt.setIndex + 1} of ${qt.totalSets}</div>
    <div class="hold-countdown">
      <div class="hold-countdown-num" id="qt-countdown-num">${qt.countdownValue}</div>
      <div class="hold-caption">get ready…</div>
    </div>
  `;
  wireClose(onExit);

  qtInterval = setInterval(() => {
    qt.countdownValue -= 1;
    if (qt.countdownValue <= 0) {
      clearInterval(qtInterval);
      qtInterval = null;
      qt.phase = 'holding';
      qt.phaseEndsAt = Date.now() + qt.holdSeconds * 1000;
      renderHolding(onExit);
      return;
    }
    const el = document.getElementById('qt-countdown-num');
    if (el) { el.textContent = qt.countdownValue; replayAnimation(el, 'tick-down'); }
  }, 1000);
}

function renderHolding(onExit) {
  stopQtInterval();
  const remaining = Math.max(0, Math.ceil((qt.phaseEndsAt - Date.now()) / 1000));
  section().innerHTML = `
    ${closeButtonHtml()}
    <div class="ex-head"><span class="n">${labelSubline()}</span></div>
    <div class="h-sub">Set ${qt.setIndex + 1} of ${qt.totalSets} · Go</div>
    <div class="dial">
      <svg width="190" height="190" viewBox="0 0 150 150">
        <circle cx="75" cy="75" r="66" class="dial-track" stroke-width="7" fill="none"/>
        <circle id="qt-ring" cx="75" cy="75" r="66" class="dial-arc" stroke-width="7" fill="none" stroke-dasharray="${DIAL_CIRCUMFERENCE}" stroke-dashoffset="${DIAL_CIRCUMFERENCE}" stroke-linecap="round"/>
      </svg>
      <div class="t"><span class="big" id="qt-hold-num">${remaining}s</span><span class="sm">running…</span></div>
    </div>
    <button type="button" class="btn btn-ghost btn-clay" id="qt-stop-early">Stop early</button>
  `;
  wireClose(onExit);
  document.getElementById('qt-stop-early').addEventListener('click', () => {
    stopQtInterval();
    advanceToRest(onExit);
  });

  let lastTickedSecond = null;
  qtInterval = setInterval(() => {
    const rem = Math.max(0, Math.ceil((qt.phaseEndsAt - Date.now()) / 1000));
    const numEl = document.getElementById('qt-hold-num');
    const ring = document.getElementById('qt-ring');
    if (numEl) numEl.textContent = `${rem}s`;
    if (ring) {
      const progress = Math.min(1, (qt.holdSeconds - rem) / qt.holdSeconds);
      ring.style.strokeDashoffset = DIAL_CIRCUMFERENCE * (1 - progress);
    }
    if (rem > 0 && rem <= 3 && rem !== lastTickedSecond) {
      lastTickedSecond = rem;
      tickHoldEnding();
    }
    if (rem <= 0) {
      stopQtInterval();
      advanceToRest(onExit);
    }
  }, 200);
}

function advanceToRest(onExit) {
  qt.phase = 'resting';
  qt.phaseEndsAt = Date.now() + qt.restSeconds * 1000;
  renderResting(onExit);
}

function renderResting(onExit) {
  stopQtInterval();
  const remaining = Math.max(0, Math.round((qt.phaseEndsAt - Date.now()) / 1000));
  const mm = Math.floor(remaining / 60);
  const ss = String(remaining % 60).padStart(2, '0');
  const isLast = qt.setIndex + 1 >= qt.totalSets;

  section().innerHTML = `
    ${closeButtonHtml()}
    <div class="ex-head"><span class="n">${labelSubline()}</span></div>
    <div class="h-sub">Set ${qt.setIndex + 1} of ${qt.totalSets} done</div>
    <div class="restbar enter qt-rest" id="qt-rest">
      <div class="restbar-row">
        <div class="restbar-time"><span class="restbar-label">Rest</span><span class="restbar-num" id="qt-rest-time">${mm}:${ss}</span></div>
        <button type="button" class="restbar-btn" id="qt-rest-minus" aria-label="15 seconds less">−15</button>
        <button type="button" class="restbar-btn" id="qt-rest-plus" aria-label="15 seconds more">+15</button>
        <button type="button" class="restbar-btn restbar-skip" id="qt-rest-skip">Skip</button>
      </div>
      <div class="restbar-track"><div class="restbar-drain" id="qt-rest-drain"></div></div>
    </div>
    ${isLast ? '' : `<div class="sess-upnext qt-next">Next: set ${qt.setIndex + 2} of ${qt.totalSets}</div>`}
  `;
  wireClose(onExit);

  const updateDisplay = () => {
    const rem = Math.max(0, Math.round((qt.phaseEndsAt - Date.now()) / 1000));
    const m = Math.floor(rem / 60);
    const s = String(rem % 60).padStart(2, '0');
    const el = document.getElementById('qt-rest-time');
    if (el) el.textContent = `${m}:${s}`;
    const drain = document.getElementById('qt-rest-drain');
    if (drain) drain.style.transform = `scaleX(${Math.max(0, Math.min(1, (qt.phaseEndsAt - Date.now()) / (qt.restSeconds * 1000)))})`;
    const bar = document.getElementById('qt-rest');
    if (bar) bar.classList.toggle('urgent', rem > 0 && rem <= 3);
  };
  updateDisplay();

  document.getElementById('qt-rest-skip').addEventListener('click', () => advanceAfterRest(onExit));
  document.getElementById('qt-rest-minus').addEventListener('click', () => {
    qt.phaseEndsAt = Math.max(Date.now(), qt.phaseEndsAt - REST_STEP * 1000);
    updateDisplay();
  });
  document.getElementById('qt-rest-plus').addEventListener('click', () => {
    qt.phaseEndsAt += REST_STEP * 1000;
    updateDisplay();
  });

  let lastTickedSecond = null;
  qtInterval = setInterval(() => {
    const rem = Math.max(0, Math.round((qt.phaseEndsAt - Date.now()) / 1000));
    if (rem > 0 && rem <= 3 && rem !== lastTickedSecond) {
      lastTickedSecond = rem;
      tickRestEnding();
    }
    if (rem <= 0) {
      stopQtInterval();
      if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
      advanceAfterRest(onExit);
      return;
    }
    updateDisplay();
  }, 250);
}

function advanceAfterRest(onExit) {
  if (qt.setIndex + 1 < qt.totalSets) {
    qt.setIndex += 1;
    qt.phase = 'holding';
    qt.phaseEndsAt = Date.now() + qt.holdSeconds * 1000;
    renderHolding(onExit);
  } else {
    renderDone(onExit);
  }
}

function renderDone(onExit) {
  stopQtInterval();
  section().innerHTML = `
    <div class="complete-wrap">
      <div class="complete-mark" aria-hidden="true">${icon('check')}</div>
      <h1 class="complete-title">${labelSubline()} done</h1>
      <div class="h-sub">${qt.totalSets} sets complete</div>
      <button type="button" class="btn" id="qt-again">Do another round</button>
      <button type="button" class="btn btn-ghost" id="qt-done">Back to Today</button>
    </div>
  `;
  document.getElementById('qt-again').addEventListener('click', () => {
    qtDraft = { label: qt.label, sets: qt.totalSets, holdSeconds: qt.holdSeconds, restSeconds: qt.restSeconds };
    qt = null;
    renderSetup(onExit);
  });
  document.getElementById('qt-done').addEventListener('click', () => {
    qt = null;
    onExit();
  });
}
