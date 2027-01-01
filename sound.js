// Countdown tick cues for the last 3 seconds of a hold or a rest. Web Audio
// only, no asset files. iOS still mutes this if the phone's silent switch
// is on — that's an OS-level rule nothing in web code can override.
// The AudioContext must be created/resumed from a real tap (browsers block
// audio otherwise), so primeSound() has to run inside a click handler
// before any ticks are expected — the "Start" buttons do this.
// The on/off choice is the app's one localStorage value: a phone preference, not workout data,
// so it stays out of Dexie, backups and Erase all. If storage is refused it just lasts the visit.
const SOUND_KEY = 'gym-tracker-sound';
let soundOn = readSoundChoice();
let audioCtx = null;

function readSoundChoice() {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function isSoundOn() {
  return soundOn;
}

export function setSoundOn(on) {
  soundOn = on;
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch (err) {
    console.error(err);
  }
}

export function primeSound() {
  if (!soundOn) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (err) {
    console.error('Could not start audio:', err);
  }
}

function beep(freq) {
  if (!soundOn || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, audioCtx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  } catch (err) {
    console.error('Beep failed:', err);
  }
}

// Two rising notes for the level-up takeover — the only celebratory sound.
export function chimeLevelUp() {
  primeSound();
  beep(660);
  setTimeout(() => beep(990), 140);
}

// Higher pitch: a hold is about to end — get ready to rest.
export function tickHoldEnding() {
  beep(880);
}

// Lower pitch: rest is about to end — get back to work.
export function tickRestEnding() {
  beep(440);
}

const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="10 5 5 9 2 9 2 15 5 15 10 19 10 5"></polygon><path d="M15 9.5a3.5 3.5 0 0 1 0 5"></path><path d="M18 7a7 7 0 0 1 0 10"></path></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="10 5 5 9 2 9 2 15 5 15 10 19 10 5"></polygon><line x1="15" y1="9" x2="21" y2="15"></line><line x1="21" y1="9" x2="15" y2="15"></line></svg>';

export function soundToggleHtml(id) {
  return `
    <div class="toggle-row">
      <span class="tl">Sound cues</span>
      <button type="button" class="toggle ${soundOn ? 'on' : ''}" id="${id}" role="switch" aria-checked="${soundOn}">
        <span class="toggle-thumb">${soundOn ? ICON_SOUND_ON : ICON_SOUND_OFF}</span>
      </button>
    </div>
  `;
}

export function wireSoundToggle(id) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('click', () => {
    setSoundOn(!isSoundOn());
    btn.classList.toggle('on', isSoundOn());
    btn.setAttribute('aria-checked', String(isSoundOn()));
    btn.querySelector('.toggle-thumb').innerHTML = isSoundOn() ? ICON_SOUND_ON : ICON_SOUND_OFF;
  });
}
