// Body tab: bodyweight + 5 measurements, one entry per calendar date.
// Trend card (range toggle + sparkline), latest-measurements card, editable
// history list, and a small "Data" section for CSV export + erase-all-data.
import { getBodyMetrics, getBodyMetricByDate, upsertBodyMetric, deleteBodyMetric, eraseAllData } from './db.js';
import { escapeHtml, todayString } from './util.js';
import { exportAllDataAsCsv } from './export.js';

const section = () => document.getElementById('screen-body');

const RANGES = { '1M': 30, '3M': 90, '6M': 180, '1Y': 365 };
const MEASURE_FIELDS = [
  { key: 'armsCm', label: 'Arms (cm)' },
  { key: 'chestCm', label: 'Chest (cm)' },
  { key: 'waistCm', label: 'Waist (cm)' },
  { key: 'bellyCm', label: 'Belly (cm)' },
  { key: 'legsCm', label: 'Legs (cm)' }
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
  return Math.round((new Date(todayString()) - new Date(dateStr)) / 86400000);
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
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${points}"/></svg>`;
}

function trendText(entriesAsc) {
  if (entriesAsc.length === 0) return 'No weight logged yet.';
  if (entriesAsc.length === 1) return `${entriesAsc[0].weightKg} kg`;
  const first = entriesAsc[0];
  const last = entriesAsc[entriesAsc.length - 1];
  const delta = Math.round((last.weightKg - first.weightKg) * 10) / 10;
  const weeks = Math.max(1, Math.round(daysAgo(first.date) / 7));
  if (delta === 0) return `${last.weightKg} kg · steady over ${weeks} week${weeks > 1 ? 's' : ''}`;
  const arrow = delta > 0 ? '▲' : '▼';
  return `${last.weightKg} kg · ${arrow} ${Math.abs(delta)} kg over ${weeks} week${weeks > 1 ? 's' : ''}`;
}

function measurementRowHtml(entriesDesc, field) {
  const withValue = entriesDesc.filter((e) => e[field.key] != null);
  if (withValue.length === 0) {
    return `<div class="metric"><div class="ml">${field.label}</div><div class="mv">—</div></div>`;
  }
  const latest = withValue[0];
  const previous = withValue[1];
  let deltaText = '';
  if (previous) {
    const delta = Math.round((latest[field.key] - previous[field.key]) * 10) / 10;
    if (delta !== 0) deltaText = ` (${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)})`;
  }
  return `<div class="metric"><div class="ml">${field.label}</div><div class="mv">${latest[field.key]} cm${deltaText}</div></div>`;
}

async function renderList() {
  const all = await getBodyMetrics(); // most recent first
  const cutoffStr = dateStringDaysAgo(RANGES[range]);
  const inRange = all.filter((e) => e.date >= cutoffStr);
  const weightEntriesAsc = inRange.filter((e) => e.weightKg != null).slice().reverse();

  section().innerHTML = `
    <div class="ex-head"><span class="n">Body</span></div>
    <div class="chips" style="margin-bottom:14px">
      ${Object.keys(RANGES).map((r) => `<span class="chip ${r === range ? 'on' : ''}" data-range="${r}">${r}</span>`).join('')}
    </div>

    <div class="card">
      <div class="eyebrow" style="margin-bottom:8px">Bodyweight</div>
      ${sparklineSvg(weightEntriesAsc.map((e) => e.weightKg))}
      <div style="font-size:13.5px;font-weight:600;color:var(--forest-deep);margin-top:6px">${trendText(weightEntriesAsc)}</div>
    </div>

    <div class="card">
      <div class="eyebrow" style="margin-bottom:4px">Measurements</div>
      ${MEASURE_FIELDS.map((f) => measurementRowHtml(all, f)).join('')}
    </div>

    <button class="btn" id="b-log" style="margin-top:14px">+ Log today's measurements</button>

    <div style="font-size:12px;color:var(--ink-sub);margin:20px 0 8px;font-weight:600">History · tap to edit</div>
    ${all.length === 0
      ? '<div class="empty-state">No entries yet.</div>'
      : `<div class="card" style="padding:6px 16px">${all.map((e) => historyRowHtml(e)).join('')}</div>`
    }

    <div style="font-size:12px;color:var(--ink-sub);margin:24px 0 8px;font-weight:600">Data</div>
    <div class="card">
      <button class="btn btn-soft" id="b-export">Export data (CSV)</button>
      <div class="note" style="margin-bottom:12px">Downloads your full workout log and body measurements as two CSV files.</div>
      <button class="btn btn-ghost" id="b-erase" style="border-color:var(--clay);color:var(--clay)">Erase all my data</button>
      <div class="note">Permanently deletes everything in this app on this device. Export a backup first if you want to keep it.</div>
    </div>
  `;

  section().querySelectorAll('[data-range]').forEach((chip) => {
    chip.addEventListener('click', () => { range = chip.dataset.range; renderList(); });
  });
  document.getElementById('b-log').addEventListener('click', () => openForm(todayString()));
  section().querySelectorAll('[data-edit-date]').forEach((row) => {
    row.addEventListener('click', () => openForm(row.dataset.editDate));
  });
  document.getElementById('b-export').addEventListener('click', async () => {
    try {
      await exportAllDataAsCsv();
    } catch {
      alert("Couldn't export data. Nothing was changed.");
    }
  });
  document.getElementById('b-erase').addEventListener('click', handleEraseAll);
}

function historyRowHtml(entry) {
  const parts = [];
  if (entry.weightKg != null) parts.push(`${entry.weightKg} kg`);
  for (const f of MEASURE_FIELDS) {
    if (entry[f.key] != null) parts.push(`${f.label.split(' ')[0]} ${entry[f.key]}`);
  }
  return `
    <div class="lrow" data-edit-date="${escapeHtml(entry.date)}" style="cursor:pointer">
      <div class="tt"><div class="a">${escapeHtml(entry.date)}</div><div class="b">${escapeHtml(parts.join(' · ') || 'No values')}</div></div>
      <span class="more">›</span>
    </div>
  `;
}

async function handleEraseAll() {
  const ok = confirm(
    "This permanently erases ALL data in this app — every program, workout, exercise, logged set, and body measurement on this device. This cannot be undone.\n\nExport a CSV backup first if you want to keep a copy.\n\nContinue?"
  );
  if (!ok) return;
  const typed = prompt('Type ERASE (all caps) to confirm permanent deletion of all data.');
  if (typed !== 'ERASE') return;
  await eraseAllData();
  location.reload();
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
    <button class="btn btn-ghost btn-small" id="bf-back" style="width:auto;margin-bottom:12px">‹ Back</button>
    <div class="ex-head"><span class="n">${isToday ? "Today's measurements" : escapeHtml(formDate)}</span></div>
    <div class="h-sub">${escapeHtml(formDate)} · leave any field blank to skip it</div>

    <div class="field"><label class="fl">Bodyweight (kg)</label><input type="number" step="0.1" id="bf-weight" value="${existing?.weightKg ?? ''}"></div>
    ${MEASURE_FIELDS.map((f) => `
      <div class="field"><label class="fl">${f.label}</label><input type="number" step="0.1" id="bf-${f.key}" value="${existing?.[f.key] ?? ''}"></div>
    `).join('')}

    ${existing ? `<div style="margin-bottom:2px"><span class="pill pill-line" id="bf-delete" style="cursor:pointer;color:var(--clay)">Delete this entry</span></div>` : ''}
    <button class="btn" id="bf-save" style="margin-top:10px">Save</button>
  `;

  document.getElementById('bf-back').addEventListener('click', () => { view = 'list'; renderBodyScreen(); });
  document.getElementById('bf-save').addEventListener('click', async () => {
    const readNum = (id) => {
      const raw = document.getElementById(id).value;
      return raw === '' ? null : Number(raw);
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
      if (confirm("Delete this entry? This can't be undone.")) {
        await deleteBodyMetric(existing.id);
        view = 'list';
        renderBodyScreen();
      }
    });
  }
}
