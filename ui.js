// Shared UI pieces: line icons, bottom sheets, the in-app confirm sheet,
// mode icons, and small motion helpers. Screens import what they need.
import { MODES, escapeHtml, modeLabel } from './util.js';

// ---------- motion ----------

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, prefersReducedMotion() ? 0 : ms));
}

// Re-triggers a CSS animation class on an element that may already have it.
export function replayAnimation(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

export function countUp(el, to, { ms = 600, decimals = 0, suffix = '' } = {}) {
  if (!el) return;
  const format = (v) => `${v.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
  if (prefersReducedMotion() || !to) { el.textContent = format(to); return; }
  const start = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - start) / ms);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = format(to * eased);
    if (p < 1) requestAnimationFrame(step);
  };
  el.textContent = format(0);
  requestAnimationFrame(step);
}

// ---------- icons (1.8 stroke line icons, inherit currentColor) ----------

const PATHS = {
  today: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6"/>',
  progress: '<path d="M3.5 20h17"/><path d="M5 15.5l4.5-4.5 3.5 3.5L19 8.5"/><path d="M14.5 8.5H19V13"/>',
  program: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 14h7M8.5 18h4"/>',
  exercises: '<path d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11"/>',
  body: '<circle cx="12" cy="5" r="2.2"/><path d="M5 9.5l7 1.5 7-1.5M12 11v4.5M12 15.5l-3 5.5M12 15.5l3 5.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M10 2.5h4M12 2.5V6"/>',
  dumbbell: '<path d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11"/>',
  ladder: '<path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10"/>',
  hold: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M10 2.5h4M12 2.5V6"/>',
  more: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
  chevronDown: '<path d="M7 10l5 5 5-5"/>',
  chevronRight: '<path d="M10 7l5 5-5 5"/>',
  chevronLeft: '<path d="M14 7l-5 5 5 5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  note: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 12.5h7M8.5 16h5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M8.5 10H7a1.5 1.5 0 0 0-1.5 1.5v7.5A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5v-7.5A1.5 1.5 0 0 0 17 10h-1.5"/>',
  addSquare: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>'
};

export function icon(name, className = '') {
  return `<svg class="ic ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;
}

const MODE_ICON = {
  [MODES.WEIGHTED]: { name: 'dumbbell', cls: 'mode-weighted' },
  [MODES.BODYWEIGHT_PROGRESSION]: { name: 'ladder', cls: 'mode-progression' },
  [MODES.SKILL_HOLD]: { name: 'hold', cls: 'mode-skill' }
};

export function modeIconHtml(mode) {
  const known = MODE_ICON[mode] ? mode : MODES.WEIGHTED;
  const m = MODE_ICON[known];
  return `<div class="ico ${m.cls}" title="${modeLabel(known)}">${icon(m.name)}</div>`;
}

// ---------- trend line ----------

export function sparklineSvg(values, { width, height, pad, endDot }) {
  if (values.length < 2) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = (width - pad * 2) / (values.length - 1);
  const pts = values.map((v, i) => [pad + i * stepX, pad + (height - pad * 2) * (1 - (v - min) / span)]);
  const points = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [ex, ey] = pts[pts.length - 1];
  const dot = endDot ? `<circle class="spark-end" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4"/>` : '';
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}"/>${dot}</svg>`;
}

// ---------- Past workouts link (Today, Progress) ----------

export function pastWorkoutsCardHtml(id) {
  return `
    <div class="card list-card">
      <button type="button" class="lrow tap" id="${id}">
        <span class="tt"><span class="a">Past workouts</span><span class="b">See and fix any workout</span></span>
        <span class="more">${icon('chevronRight')}</span>
      </button>
    </div>
  `;
}

// ---------- file download (backup, CSV) ----------

export function downloadFile(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ---------- bottom sheet ----------

let activeSheet = null;

// Opens a bottom sheet over the current screen. Returns { el, body, close }.
// Closes on backdrop tap, Escape, or a downward swipe from the sheet's top.
export function openSheet({ title = '', bodyHtml = '', onClose = null } = {}) {
  if (activeSheet) activeSheet.close({ instant: true });

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="sheet-grab"><span class="sheet-handle"></span>${title ? `<div class="sheet-title">${escapeHtml(title)}</div>` : ''}</div>
      <div class="sheet-body">${bodyHtml}</div>
    </div>
  `;
  document.body.appendChild(backdrop);
  const sheetEl = backdrop.querySelector('.sheet');
  const body = backdrop.querySelector('.sheet-body');
  let closed = false;

  const close = async ({ instant = false } = {}) => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    if (activeSheet && activeSheet.el === backdrop) activeSheet = null;
    if (!instant) {
      backdrop.classList.add('closing');
      await wait(220);
    }
    backdrop.remove();
    if (onClose) onClose();
  };

  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

  let startY = null;
  let dy = 0;
  sheetEl.addEventListener('touchstart', (e) => {
    const fromGrab = e.target.closest('.sheet-grab');
    if (!fromGrab && body.scrollTop > 0) { startY = null; return; }
    startY = e.touches[0].clientY;
    dy = 0;
  }, { passive: true });
  sheetEl.addEventListener('touchmove', (e) => {
    if (startY === null) return;
    dy = Math.max(0, e.touches[0].clientY - startY);
    if (dy > 0) sheetEl.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  sheetEl.addEventListener('touchend', () => {
    if (startY === null) return;
    startY = null;
    if (dy > 90) { close(); return; }
    sheetEl.style.transform = '';
  });

  activeSheet = { el: backdrop, close };
  const firstFocusable = body.querySelector('input, button');
  if (firstFocusable && firstFocusable.tagName === 'INPUT') setTimeout(() => firstFocusable.focus(), 320);
  return { el: backdrop, body, close };
}

export function closeActiveSheet() {
  if (activeSheet) activeSheet.close({ instant: true });
}

// In-app replacement for window.confirm(). Resolves true/false.
// requireText: the person must type this exact word to enable the confirm button.
export function confirmSheet({ title, message = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, requireText = null }) {
  return new Promise((resolve) => {
    let result = false;
    const sheet = openSheet({
      title,
      bodyHtml: `
        ${message ? `<p class="sheet-msg">${escapeHtml(message)}</p>` : ''}
        ${requireText ? `<div class="field"><label class="fl" for="cs-text">Type ${escapeHtml(requireText)} to confirm</label><input type="text" id="cs-text" autocomplete="off" autocapitalize="characters"></div>` : ''}
        <button type="button" class="btn ${danger ? 'btn-danger' : ''}" id="cs-ok" ${requireText ? 'disabled' : ''}>${escapeHtml(confirmLabel)}</button>
        <button type="button" class="btn btn-soft" id="cs-cancel">${escapeHtml(cancelLabel)}</button>
      `,
      onClose: () => resolve(result)
    });
    const ok = sheet.body.querySelector('#cs-ok');
    if (requireText) {
      sheet.body.querySelector('#cs-text').addEventListener('input', (e) => {
        ok.disabled = e.target.value.trim() !== requireText;
      });
    }
    ok.addEventListener('click', () => { result = true; sheet.close(); });
    sheet.body.querySelector('#cs-cancel').addEventListener('click', () => sheet.close());
  });
}

// In-app replacement for window.alert(): a short message with an OK button.
// Resolves once it's closed.
export function noticeSheet({ title, message = '' }) {
  return new Promise((resolve) => {
    const sheet = openSheet({
      title,
      bodyHtml: `
        ${message ? `<p class="sheet-msg">${escapeHtml(message)}</p>` : ''}
        <button type="button" class="btn" id="ns-ok">OK</button>
      `,
      onClose: () => resolve()
    });
    sheet.body.querySelector('#ns-ok').addEventListener('click', () => sheet.close());
  });
}

// ---------- copy to clipboard, or show it to copy by hand ----------

// Call straight from the tap, with no await before it: iPhone Safari refuses a clipboard write that isn't.
export function copyTextOrShow(text, { copied, byHand }) {
  let writing;
  try {
    writing = navigator.clipboard.writeText(text);
  } catch (err) {
    console.error('Clipboard write failed:', err);
    copyByHandSheet(text, byHand);
    return;
  }
  Promise.resolve(writing).then(
    () => noticeSheet({ title: copied.title, message: copied.message }),
    (err) => {
      console.error('Clipboard write failed:', err);
      copyByHandSheet(text, byHand);
    }
  );
}

function copyByHandSheet(text, { title, message, label, note }) {
  const sheet = openSheet({
    title,
    bodyHtml: `
      <p class="sheet-msg">${escapeHtml(message)}</p>
      <div class="field">
        <label class="fl" for="cbh-text">${escapeHtml(label)}</label>
        <textarea id="cbh-text" class="pi-text" readonly rows="10" spellcheck="false">${escapeHtml(text)}</textarea>
      </div>
      <p class="sheet-note">${escapeHtml(note)}</p>
      <button type="button" class="btn" id="cbh-done">Done</button>
    `
  });
  const box = sheet.body.querySelector('#cbh-text');
  // Keeps the sheet's drag-to-close from firing while scrolling or selecting inside the box.
  box.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  setTimeout(() => {
    box.focus();
    box.select();
    box.setSelectionRange(0, box.value.length);
  }, 320);
  sheet.body.querySelector('#cbh-done').addEventListener('click', () => sheet.close());
}
