// Body tab: bodyweight + 5 measurements, one entry per calendar date.
// Trend card (range toggle + sparkline), latest-measurements card, editable
// history list. (Export + erase live in Settings.)
import { getBodyMetrics, getBodyMetricByDate, upsertBodyMetric, deleteBodyMetric } from './db.js';
import { escapeHtml, todayString, humanDate, daysBetween } from './util.js';
import { icon, confirmSheet } from './ui.js';

const section = () => document.getElementById('screen-body');

const RANGES = { '1M': 30, '3M': 90, '6M': 180, '1Y': 365 };
// Stored keys stay as they are; only the on-screen names are clearer.
const MEASURE_FIELDS = [
  { key: 'armsCm', label: 'Upper arm', hint: 'around the biceps, relaxed', short: 'Arm' },
  { key: 'chestCm', label: 'Chest', hint: 'across the nipples', short: 'Chest' },
  { key: 'waistCm', label: 'Waist', hint: 'narrowest point, above the navel', short: 'Waist' },
  { key: 'bellyCm', label: 'Belly', hint: 'widest point, at the navel', short: 'Belly' },
  { key: 'legsCm', label: 'Thigh', hint: 'widest part of the upper leg', short: 'Thigh' }
];

let view = 'list'; // 'list' | 'form'
let range = '3M';
let formDate = null;

export async function renderBodyScreen() {
  if (view === 'form') {
    await renderForm();
  } else {
    await renderList();
  }
}

function daysAgo(dateStr) {
  return daysBetween(dateStr, todayString());
}

function dateStringDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function sparklineSvg(values) {
  if (values.length < 2) return '';
  const w = 280, h = 44, pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = (w - pad * 2) / (values.length - 1);
  const points = values.map((v, i) => {
    const x = pad + i * stepX;
    const y = pad + (h - pad * 2) * (1 - (v - min) / span);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}"/></svg>`;
}

function trendText(entriesAsc) {
  if (entriesAsc.length === 0) return { now: '—', trend: 'No weight logged in this range yet.' };
  const last = entriesAsc[entriesAsc.length - 1];
  if (entriesAsc.length === 1) return { now: `${last.weightKg} kg`, trend: `Logged ${['Today', 'Yesterday'].includes(humanDate(last.date)) ? humanDate(last.date).toLowerCase() : humanDate(last.date)}` };
  const first = entriesAsc[0];
  const delta = Math.round((last.weightKg - first.weightKg) * 10) / 10;
  const weeks = Math.max(1, Math.round(daysAgo(first.date) / 7));
  const span = `over ${weeks} week${weeks > 1 ? 's' : ''}`;
  if (delta === 0) return { now: `${last.weightKg} kg`, trend: `Steady ${span}` };
  return { now: `${last.weightKg} kg`, trend: `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} kg ${span}` };
}

function measurementRowHtml(entriesDesc, field) {
  const withValue = entriesDesc.filter((e) => e[field.key] != null);
  if (withValue.length === 0) {
    return `<div class="metric"><div class="ml">${field.label}<small>${field.hint}</small></div><div class="mv">—</div></div>`;
  }
  const latest = withValue[0];
  const previous = withValue[1];
  let deltaText = '';
  if (previous) {
    const delta = Math.round((latest[field.key] - previous[field.key]) * 10) / 10;
    if (delta !== 0) deltaText = ` <span class="${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)}</span>`;
  }
  return `<div class="metric"><div class="ml">${field.label}<small>${field.hint}</small></div><div class="mv">${latest[field.key]} cm${deltaText}</div></div>`;
}

async function renderList() {
  const all = await getBodyMetrics(); // most recent first
  const cutoffStr = dateStringDaysAgo(RANGES[range]);
  const inRange = all.filter((e) => e.date >= cutoffStr);
  const weightEntriesAsc = inRange.filter((e) => e.weightKg != null).slice().reverse();
  const weight = trendText(weightEntriesAsc);

  section().innerHTML = `
    <h1 class="h-title">Body</h1>
    <div class="h-sub">Bodyweight and measurements, one entry per day.</div>
    <div class="chips range-chips" role="group" aria-label="Time range">
      ${Object.keys(RANGES).map((r) => `<button type="button" class="chip ${r === range ? 'on' : ''}" data-range="${r}">${r}</button>`).join('')}
    </div>

    <div class="card">
      <span class="eyebrow">Bodyweight</span>
      <div class="body-now">${weight.now}</div>
      <div class="body-trend">${weight.trend}</div>
      ${sparklineSvg(weightEntriesAsc.map((e) => e.weightKg))}
    </div>

    <div class="card">
      <span class="eyebrow">Latest measurements</span>
      ${MEASURE_FIELDS.map((f) => measurementRowHtml(all, f)).join('')}
    </div>

    <button type="button" class="btn body-log" id="b-log">${icon('plus')}Log today's measurements</button>

    <div class="section-label">History · tap to edit</div>
    ${all.length === 0
      ? '<div class="empty-state">No entries yet.</div>'
      : `<div class="card list-card">${all.map((e) => historyRowHtml(e)).join('')}</div>`
    }
  `;

  section().querySelectorAll('[data-range]').forEach((chip) => {
    chip.addEventListener('click', () => { range = chip.dataset.range; renderList(); });
  });
  document.getElementById('b-log').addEventListener('click', () => openForm(todayString()));
  section().querySelectorAll('[data-edit-date]').forEach((row) => {
    row.addEventListener('click', () => openForm(row.dataset.editDate));
  });
}

function historyRowHtml(entry) {
  const parts = [];
  if (entry.weightKg != null) parts.push(`${entry.weightKg} kg`);
  for (const f of MEASURE_FIELDS) {
    if (entry[f.key] != null) parts.push(`${f.short} ${entry[f.key]}`);
  }
  return `
    <button type="button" class="lrow tap" data-edit-date="${escapeHtml(entry.date)}">
      <span class="tt"><span class="a">${escapeHtml(humanDate(entry.date))}</span><span class="b">${escapeHtml(parts.join(' · ') || 'No values')}</span></span>
      <span class="more">${icon('chevronRight')}</span>
    </button>
  `;
}

function openForm(date) {
  formDate = date;
  view = 'form';
  renderBodyScreen();
}

async function renderForm() {
  const existing = await getBodyMetricByDate(formDate);
  const isToday = formDate === todayString();

  section().innerHTML = `
    <button type="button" class="back-btn" id="bf-back">${icon('chevronLeft')}Body</button>
    <h1 class="h-title">${isToday ? "Today's measurements" : escapeHtml(humanDate(formDate))}</h1>
    <div class="h-sub">Leave any field blank to skip it.</div>

    <div class="field"><label class="fl" for="bf-weight">Bodyweight (kg)</label><input type="text" inputmode="decimal" id="bf-weight" value="${existing?.weightKg ?? ''}"></div>
    <div class="measure-grid">
      ${MEASURE_FIELDS.map((f) => `
        <div class="field"><label class="fl" for="bf-${f.key}">${f.label} (cm)</label><input type="text" inputmode="decimal" id="bf-${f.key}" value="${existing?.[f.key] ?? ''}" placeholder="${f.hint}"></div>
      `).join('')}
    </div>

    <button type="button" class="btn" id="bf-save">Save</button>
    ${existing ? '<button type="button" class="btn-text ex-delete" id="bf-delete">Delete this entry</button>' : ''}
  `;

  document.getElementById('bf-back').addEventListener('click', () => { view = 'list'; renderBodyScreen(); });
  document.getElementById('bf-save').addEventListener('click', async () => {
    const readNum = (id) => {
      const raw = document.getElementById(id).value.trim().replace(',', '.');
      if (raw === '') return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    };
    await upsertBodyMetric({
      date: formDate,
      weightKg: readNum('bf-weight'),
      armsCm: readNum('bf-armsCm'),
      chestCm: readNum('bf-chestCm'),
      waistCm: readNum('bf-waistCm'),
      bellyCm: readNum('bf-bellyCm'),
      legsCm: readNum('bf-legsCm')
    });
    view = 'list';
    renderBodyScreen();
  });
  const deleteBtn = document.getElementById('bf-delete');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      const ok = await confirmSheet({
        title: 'Delete this entry?',
        message: `Your measurements from ${humanDate(formDate)} will be removed for good. This can't be undone.`,
        confirmLabel: 'Delete entry',
        danger: true
      });
      if (!ok) return;
      await deleteBodyMetric(existing.id);
      view = 'list';
      renderBodyScreen();
    });
  }
}
