// Settings: reached from the gear on Today. Holds the rare, weighty actions
// (CSV export, erase everything) so they aren't on an everyday tab.
import { eraseAllData } from './db.js';
import { exportAllDataAsCsv } from './export.js';
import { icon, confirmSheet } from './ui.js';

const section = () => document.getElementById('screen-settings');

export function renderSettingsScreen(onBack) {
  section().innerHTML = `
    <button type="button" class="back-btn" id="st-back">${icon('chevronLeft')}Today</button>
    <h1 class="h-title">Settings</h1>
    <div class="h-sub">Your data lives only on this device.</div>

    <div class="section-label">Backup</div>
    <div class="card">
      <button type="button" class="btn btn-soft" id="st-export">Export data (CSV)</button>
      <div class="note">Downloads your full workout log and body measurements as two CSV files.</div>
    </div>

    <div class="section-label">Danger zone</div>
    <div class="card">
      <button type="button" class="btn btn-ghost btn-clay" id="st-erase">Erase all my data</button>
      <div class="note">Permanently deletes every program, workout, exercise, logged set and measurement on this device. Export a backup first if you want to keep it.</div>
    </div>
  `;

  document.getElementById('st-back').addEventListener('click', () => onBack());
  document.getElementById('st-export').addEventListener('click', async () => {
    try {
      await exportAllDataAsCsv();
    } catch {
      alert("Couldn't export data. Nothing was changed.");
    }
  });
  document.getElementById('st-erase').addEventListener('click', async () => {
    const ok = await confirmSheet({
      title: 'Erase all data?',
      message: 'This permanently erases every program, workout, exercise, logged set and body measurement on this device. It cannot be undone.',
      confirmLabel: 'Erase everything',
      danger: true,
      requireText: 'ERASE'
    });
    if (!ok) return;
    await eraseAllData();
    location.reload();
  });
}
