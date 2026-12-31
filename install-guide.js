// Add to Home Screen helper (no screen of its own): works out the phone type,
// keeps Chrome's install prompt, and draws the platform's install steps for
// the first-run step (onboarding.js) and the Settings sheet (settings.js).
import { icon, noticeSheet } from './ui.js';

let deferredPrompt = null;
let installedThisVisit = false;
const listeners = new Set();

function notify() {
  for (const callback of [...listeners]) callback();
}

// Chrome fires beforeinstallprompt once, shortly after load, so these listeners
// must sit at module top level. router.js imports onboarding.js and settings.js
// statically, which import this file, so it runs before db.open() resolves.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  notify();
});

window.addEventListener('appinstalled', () => {
  installedThisVisit = true;
  deferredPrompt = null;
  notify();
});

const DEVICE_SWITCH = { iphone: 'ios', android: 'android' };

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

export function installPlatform() {
  const forced = DEVICE_SWITCH[new URLSearchParams(location.search).get('device')];
  if (forced) return forced;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return null;
}

export function shouldOfferInstall() {
  return installPlatform() !== null && !isStandalone();
}

export function canPromptInstall() {
  return deferredPrompt !== null && !installedThisVisit;
}

export function onInstallStateChange(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

// Shows Chrome's own install box. The saved prompt can only be used once.
export async function promptInstall() {
  const event = deferredPrompt;
  deferredPrompt = null;
  try {
    if (!event) throw new Error('No install prompt available');
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === 'accepted') installedThisVisit = true;
    return outcome;
  } finally {
    notify();
  }
}

function stepsCard(steps) {
  return `
    <div class="card install-card">
      <ol class="install-steps">
        ${steps.map((text, i) => `<li><span class="install-num" aria-hidden="true">${i + 1}</span><span class="install-text">${text}</span></li>`).join('')}
      </ol>
    </div>`;
}

const inlineIcon = (name) => icon(name, 'install-ic');

function iosHtml() {
  return `
    ${stepsCard([
      `Tap <b>Share</b> ${inlineIcon('share')}. Don't see it? Tap ${inlineIcon('more')} first.`,
      `Scroll down and tap <b>Add to Home Screen</b> ${inlineIcon('addSquare')}.`,
      'Leave <b>Open as Web App</b> on if you see it, then tap <b>Add</b>.',
      'Open Gym Tracker from its new icon on your Home Screen.'
    ])}
    <div class="note">Opened this from another app, like Instagram or WhatsApp? Choose Open in Safari from its menu first.</div>`;
}

function androidPromptHtml() {
  return stepsCard([
    'Tap <b>Install app</b> below.',
    'Tap <b>Install</b> in the box that opens.',
    'Open Gym Tracker from its new icon on your Home Screen.'
  ]);
}

function androidMenuHtml() {
  return `
    ${stepsCard([
      'Tap <b>⋮</b> at the top right of Chrome.',
      'Tap <b>Install app</b> or <b>Add to Home screen</b>.',
      'Tap <b>Install</b>.',
      'Open Gym Tracker from its new icon on your Home Screen.'
    ])}
    <div class="note">Using another browser? Look for Install app or Add to Home screen in its menu. Opened this from another app? Open it in Chrome first.</div>`;
}

function installedHtml() {
  return `<div class="check-done">${icon('check')}<div>Gym Tracker is on your Home Screen. Open it from its new icon.</div></div>`;
}

export function installStepsHtml() {
  const platform = installPlatform();
  if (platform === 'ios') return iosHtml();
  if (platform !== 'android') return '';
  if (installedThisVisit) return installedHtml();
  return canPromptInstall() ? androidPromptHtml() : androidMenuHtml();
}

export function installButtonHtml() {
  if (installPlatform() !== 'android' || !canPromptInstall()) return '';
  return '<button type="button" class="btn" data-install-app>Install app</button>';
}

export function wireInstallButton(root, onDone = () => {}) {
  const button = root.querySelector('[data-install-app]');
  if (!button) return;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await promptInstall();
    } catch (err) {
      console.error('Install prompt failed:', err);
      noticeSheet({ title: "Couldn't open the install box", message: "Nothing was changed. Use the steps on the screen to install it from Chrome's menu." });
    }
    onDone();
  });
}

export function renderInstallInstructions(container) {
  container.innerHTML = `${installStepsHtml()}${installButtonHtml()}`;
  wireInstallButton(container, () => renderInstallInstructions(container));
}
