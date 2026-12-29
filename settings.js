// Settings: reached from the gear on Today. Holds the rare, weighty actions
// (CSV export, erase everything) so they aren't on an everyday tab.
import { eraseAllData } from './db.js';
import { exportAllDataAsCsv } from './export.js';
import { icon, confirmSheet, noticeSheet, modeIconHtml } from './ui.js';
import { checkLibrary, convertLibrary } from './library-check.js';
import { downloadFullBackup } from './backup.js';
import { getUntaggedExercises, openMuscleTaggingSheet } from './muscle-tagging.js';
import { escapeHtml, plural, modeLabel } from './util.js';

const section = () => document.getElementById('screen-settings');

let view = 'main';
let backupFile = null;
let convertResult = null;

export function renderSettingsScreen(onBack) {
  view = 'main';
  backupFile = null;
  convertResult = null;
  render(onBack);
}

function render(onBack) {
  if (view === 'check') return renderCheck(onBack);
  section().innerHTML = `
    <button type="button" class="back-btn" id="st-back">${icon('chevronLeft')}Today</button>
    <h1 class="h-title">Settings</h1>
    <div class="h-sub">Your data lives only on this device.</div>

    <div class="section-label">Backup</div>
    <div class="card">
      <button type="button" class="btn btn-soft" id="st-backup">Download a full backup</button>
      <div class="note">Saves everything on this phone as one file that you can restore later.</div>
    </div>
    <div class="card">
      <button type="button" class="btn btn-soft" id="st-export">Export data (CSV)</button>
      <div class="note">Downloads your full workout log and body measurements as two CSV files.</div>
    </div>

    <div class="section-label">Library</div>
    <div class="card">
      <button type="button" class="btn btn-soft" id="st-check">Check my library</button>
      <div class="note">Finds exercises with no muscle group, and bodyweight exercises saved as "Weighted". Opening it changes nothing.</div>
    </div>

    <div class="section-label">Danger zone</div>
    <div class="card">
      <button type="button" class="btn btn-ghost btn-clay" id="st-erase">Erase all my data</button>
      <div class="note">Permanently deletes every program, workout, exercise, logged set and measurement on this device. Download a full backup first if you want to keep it.</div>
    </div>
  `;

  document.getElementById('st-back').addEventListener('click', () => onBack());
  document.getElementById('st-check').addEventListener('click', () => { view = 'check'; render(onBack); });
  document.getElementById('st-backup').addEventListener('click', async () => {
    try {
      await downloadFullBackup();
    } catch (err) {
      console.error('Backup failed:', err);
      noticeSheet({ title: "Couldn't create the backup", message: 'Nothing was changed. Please try again.' });
    }
  });
  document.getElementById('st-export').addEventListener('click', async () => {
    try {
      await exportAllDataAsCsv();
    } catch (err) {
      console.error('Export failed:', err);
      noticeSheet({ title: "Couldn't export your data", message: 'Nothing was changed. Please try again.' });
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

async function renderCheck(onBack) {
  const [r, untagged] = await Promise.all([checkLibrary(), getUntaggedExercises()]);
  const back = () => { view = 'main'; render(onBack); };

  const convertRows = r.toConvert.map((c) => `
    <div class="check-item">
      <div class="check-head">${modeIconHtml('weighted')}<div class="check-name">${escapeHtml(c.ex.name)}</div></div>
      <div class="check-line"><span class="k">Now</span><span>Weighted</span></div>
      <div class="check-line"><span class="k">Becomes</span><span>Bodyweight ladder</span></div>
      <div class="check-line"><span class="k">Ladder</span><span>${c.plan.rungs.map(escapeHtml).join(' → ')}</span></div>
      ${c.targets.length
        ? c.targets.map((t) => `<div class="check-line"><span class="k">${escapeHtml(t.day)}</span><span>${escapeHtml(t.from)} → ${escapeHtml(t.to)}</span></div>`).join('')
        : '<div class="check-line"><span class="k">Program</span><span>Not in any workout day</span></div>'}
      <div class="check-line"><span class="k">History</span><span>${c.loggedCount
        ? `${plural(c.loggedCount, 'logged set')} — each would be labelled "${escapeHtml(c.plan.targetRung)}"`
        : 'No logged sets'}</span></div>
      ${c.weightedCount ? `<div class="check-warn">${plural(c.weightedCount, 'set')} logged with added weight — the weight would be kept but no longer shown.</div>` : ''}
    </div>`).join('');

  const maybeRows = r.maybe.map((m) => `
    <div class="lrow">${modeIconHtml('weighted')}<div class="tt"><span class="a">${escapeHtml(m.ex.name)}</span>
    <span class="b">${m.days.length ? escapeHtml(m.days.join(', ')) : 'Not in any day'} · ${plural(m.loggedCount, 'logged set')} · all at 0 kg</span></div></div>`).join('');

  const doneRows = r.alreadyDone.map((d) => `
    <div class="lrow">${modeIconHtml(d.mode)}<div class="tt"><span class="a">${escapeHtml(d.ex.name)}</span>
    <span class="b">Already ${escapeHtml(modeLabel(d.mode))}</span></div></div>`).join('');

  section().innerHTML = `
    <button type="button" class="back-btn" id="ck-back">${icon('chevronLeft')}Settings</button>
    <h1 class="h-title">Library check</h1>
    <div class="h-sub">${plural(r.total, 'exercise')} on this device.${convertResult ? '' : ' Nothing changes until you tap a button.'}</div>

    ${convertResult ? `<div class="check-done">${icon('check')}<div>Converted ${plural(convertResult.exercises, 'exercise')} and labelled ${plural(convertResult.sets, 'past set')}. Backup: ${escapeHtml(backupFile || '')}</div></div>` : ''}

    <div class="section-label">No muscle group · ${untagged.length}</div>
    ${untagged.length ? `
      <div class="card">
        <button type="button" class="btn btn-soft" id="ck-tag">Tag muscle groups</button>
        <div class="note">Sets each exercise's main muscle. Logged sets aren't changed.</div>
      </div>` : '<div class="card"><div class="note">None — every exercise has a muscle group.</div></div>'}

    <div class="section-label">Would be converted · ${r.toConvert.length}</div>

    ${r.toConvert.length ? `<div class="card check-list">${convertRows}</div>` : '<div class="card"><div class="note">None — nothing in your library needs converting.</div></div>'}

    ${r.toConvert.length ? `
      <div class="section-label">Convert</div>
      <div class="card">
        <button type="button" class="btn btn-soft" id="ck-backup">${backupFile ? 'Download backup again' : '1. Download a backup'}</button>
        <div class="note">${backupFile
          ? `${icon('check')} Saved as <b>${escapeHtml(backupFile)}</b>. Check it's in your Files / Downloads before converting.`
          : 'Saves everything on this device as one file. If anything looks wrong after converting, it can be used to put everything back exactly.'}</div>
        <button type="button" class="btn check-convert" id="ck-convert" ${backupFile ? '' : 'disabled'}>2. Convert ${plural(r.toConvert.length, 'exercise')}</button>
        <div class="note">Nothing is deleted. Old weights and reps stay saved alongside the new variation.</div>
      </div>` : ''}

    ${r.maybe.length ? `
      <div class="section-label">Maybe bodyweight too · ${r.maybe.length}</div>
      <div class="card">${maybeRows}<div class="note">Weighted, but every target and logged set is 0 kg. Not in the conversion list — tell me if any should be.</div></div>` : ''}

    ${r.alreadyDone.length ? `
      <div class="section-label">Already correct · ${r.alreadyDone.length}</div>
      <div class="card">${doneRows}</div>` : ''}

    ${r.missing.length ? `
      <div class="section-label">In the plan but not on this device · ${r.missing.length}</div>
      <div class="card"><div class="note">${r.missing.map(escapeHtml).join(', ')}</div></div>` : ''}
  `;
  document.getElementById('ck-back').addEventListener('click', back);

  document.getElementById('ck-tag')?.addEventListener('click', () => {
    openMuscleTaggingSheet({ onClose: () => renderCheck(onBack) });
  });

  document.getElementById('ck-backup')?.addEventListener('click', async () => {
    try {
      backupFile = await downloadFullBackup();
    } catch (err) {
      console.error('Backup failed:', err);
      noticeSheet({ title: "Couldn't create the backup", message: 'Nothing was changed. Convert stays locked until a backup is downloaded.' });
      return;
    }
    renderCheck(onBack);
  });

  document.getElementById('ck-convert')?.addEventListener('click', async () => {
    if (!backupFile) return;
    const setTotal = r.toConvert.reduce((n, c) => n + c.loggedCount, 0);
    const ok = await confirmSheet({
      title: `Convert ${plural(r.toConvert.length, 'exercise')}?`,
      message: `${r.toConvert.map((c) => c.ex.name.trim()).join(', ')} become bodyweight ladders. Their targets switch to a variation, and ${plural(setTotal, 'logged set')} get labelled with one. Nothing is deleted.`,
      confirmLabel: 'Convert',
      cancelLabel: 'Not now'
    });
    if (!ok) return;
    try {
      convertResult = await convertLibrary();
    } catch (err) {
      console.error('Library conversion failed:', err);
      noticeSheet({ title: "Couldn't convert your library", message: 'Nothing was changed. Your library is exactly as it was.' });
      return;
    }
    renderCheck(onBack);
  });
}
