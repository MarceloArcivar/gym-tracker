// Settings: reached from the gear on Today. Holds the rare, weighty actions
// (full backup and restore, CSV export, library check, erase everything) so
// they aren't on an everyday tab.
import { eraseAllData, replaceAllData } from './db.js';
import { exportAllDataAsCsv } from './export.js';
import { icon, openSheet, confirmSheet, noticeSheet, modeIconHtml } from './ui.js';
import { shouldOfferInstall, installPlatform, renderInstallInstructions, onInstallStateChange } from './install-guide.js';
import { checkLibrary, convertLibrary } from './library-check.js';
import { downloadFullBackup, readBackupFile, countBackupData, countPhoneData } from './backup.js';
import { getUntaggedExercises, openMuscleTaggingSheet } from './muscle-tagging.js';
import { escapeHtml, plural, modeLabel, humanDate, dateString } from './util.js';

const section = () => document.getElementById('screen-settings');

let view = 'main';
let backupFile = null;
let convertResult = null;
let restore = null;
let phoneBackupFile = null;

const REFUSED = {
  'too-large': { title: "That isn't a backup file", message: "It's far too big to be a gym tracker backup. Nothing was changed." },
  'not-json': { title: "That isn't a backup file", message: "It couldn't be read. It may be the wrong file, or a download that didn't finish. Nothing was changed." },
  'wrong-app': { title: "That isn't a gym tracker backup", message: 'It was made by something else. Pick a file whose name starts with gym-tracker-backup. Nothing was changed.' },
  'wrong-schema': { title: "This backup can't be read", message: 'It was made by a different version of this app. Nothing was changed.' },
  'incomplete': { title: 'This backup is incomplete', message: "Part of the data is missing, so it can't be restored. Nothing was changed." },
  'damaged': { title: 'This backup is damaged', message: "Some of its records can't be read, so it can't be restored. Nothing was changed." },
  'unreadable': { title: "Couldn't open that file", message: 'Nothing was changed. Please try again.' }
};

export function renderSettingsScreen(onBack) {
  view = 'main';
  backupFile = null;
  convertResult = null;
  restore = null;
  phoneBackupFile = null;
  render(onBack);
}

function savedText(savedAt) {
  if (savedAt === null) return 'Unknown';
  const d = new Date(savedAt);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return `${humanDate(dateString(d))} at ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function hasAnyData(c) {
  return [c.programs, c.days, c.exercises, c.workouts, c.loggedSets, c.measurements, c.ladderPresets].some((n) => n > 0);
}

async function pickBackupFile(file, onBack) {
  const result = await readBackupFile(file);
  if (!result.ok) {
    if (result.error) console.error('Backup file refused:', result.reason, result.error);
    noticeSheet(REFUSED[result.reason]);
    return;
  }
  let phoneCounts;
  try {
    phoneCounts = await countPhoneData();
  } catch (err) {
    console.error('Reading this phone\'s counts failed:', err);
    noticeSheet({ title: "Couldn't open the backup", message: 'Nothing was changed. Please try again.' });
    return;
  }
  restore = { backup: result.backup, fileCounts: countBackupData(result.backup.data), phoneCounts };
  phoneBackupFile = null;
  view = 'restore';
  render(onBack);
}

function render(onBack) {
  if (view === 'check') return renderCheck(onBack);
  if (view === 'restore') return renderRestore(onBack);
  section().innerHTML = `
    <button type="button" class="back-btn" id="st-back">${icon('chevronLeft')}Today</button>
    <h1 class="h-title">Settings</h1>
    <div class="h-sub">Your data lives only on this phone, in this app.</div>

    ${shouldOfferInstall() ? `
      <div class="section-label">Home Screen</div>
      <div class="card">
        <button type="button" class="btn btn-soft" id="st-install">Add to Home Screen</button>
        <div class="note">Shows how to put Gym Tracker on your Home Screen, so it opens full screen like an app.</div>
      </div>` : ''}

    <div class="section-label">Backup</div>
    <div class="card">
      <button type="button" class="btn btn-soft" id="st-backup">Download a full backup</button>
      <div class="note">Saves everything on this phone as one file that you can restore later.</div>
    </div>
    <div class="card">
      <button type="button" class="btn btn-soft" id="st-restore">Restore from a backup</button>
      <div class="note">Replaces everything on this phone with a backup file. You'll see what's in the file before anything changes.</div>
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

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'application/json,.json';
  picker.hidden = true;
  section().appendChild(picker);
  picker.addEventListener('change', () => {
    const file = picker.files && picker.files[0];
    picker.value = '';
    if (file) pickBackupFile(file, onBack);
  });

  document.getElementById('st-back').addEventListener('click', () => onBack());
  document.getElementById('st-check').addEventListener('click', () => { view = 'check'; render(onBack); });
  document.getElementById('st-restore').addEventListener('click', () => picker.click());
  document.getElementById('st-install')?.addEventListener('click', openInstallSheet);
  document.getElementById('st-backup').addEventListener('click', downloadBackupOrNotify);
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
    try {
      await eraseAllData();
    } catch (err) {
      console.error('Erase failed:', err);
      noticeSheet({ title: "Couldn't erase your data", message: 'Nothing was erased. Everything on this phone is exactly as it was.' });
      return;
    }
    location.reload();
  });
}

async function downloadBackupOrNotify() {
  try {
    await downloadFullBackup();
  } catch (err) {
    console.error('Backup failed:', err);
    noticeSheet({ title: "Couldn't create the backup", message: 'Nothing was changed. Please try again.' });
  }
}

function openInstallSheet() {
  const ios = installPlatform() === 'ios';
  let unsubscribe = () => {};
  const sheet = openSheet({
    title: 'Add to Home Screen',
    bodyHtml: `
      <div class="install-sheet-steps"></div>
      ${ios ? `
        <div class="section-label">Moving what's here</div>
        <p class="sheet-note">The Home Screen app starts empty, because iPhone keeps its data separate from this browser. To bring your workouts along: here, tap Download a full backup in Settings. Then, in the Home Screen app, open Settings (on the welcome screen tap Build my own, then the gear on Today) and tap Restore from a backup.</p>
        <button type="button" class="btn btn-soft" id="ins-backup">Download a full backup</button>` : ''}
      <button type="button" class="btn btn-soft" id="ins-done">Done</button>
    `,
    onClose: () => unsubscribe()
  });
  const steps = sheet.body.querySelector('.install-sheet-steps');
  renderInstallInstructions(steps);
  unsubscribe = onInstallStateChange(() => renderInstallInstructions(steps));
  sheet.body.querySelector('#ins-backup')?.addEventListener('click', downloadBackupOrNotify);
  sheet.body.querySelector('#ins-done').addEventListener('click', () => sheet.close());
}

function countRowsHtml(c) {
  return `
    <div class="check-line"><span class="k">Active program</span><span>${c.activeProgramName === null ? 'None' : escapeHtml(c.activeProgramName)}</span></div>
    <div class="check-line"><span class="k">Programs</span><span>${c.programs}</span></div>
    <div class="check-line"><span class="k">Days</span><span>${c.days}</span></div>
    <div class="check-line"><span class="k">Exercises</span><span>${c.exercises}</span></div>
    <div class="check-line"><span class="k">Workouts</span><span>${c.workouts}</span></div>
    <div class="check-line"><span class="k">Logged sets</span><span>${c.loggedSets}</span></div>
    <div class="check-line"><span class="k">Measurements</span><span>${c.measurements}</span></div>
    <div class="check-line"><span class="k">Ladder presets</span><span>${c.ladderPresets}</span></div>`;
}

function renderRestore(onBack) {
  const { backup, fileCounts, phoneCounts } = restore;
  const phoneHasData = hasAnyData(phoneCounts);
  const back = () => { view = 'main'; restore = null; phoneBackupFile = null; render(onBack); };

  section().innerHTML = `
    <button type="button" class="back-btn" id="rs-back">${icon('chevronLeft')}Settings</button>
    <h1 class="h-title">Restore a backup</h1>
    <div class="h-sub">Check this is the right file. Nothing changes until you confirm.</div>

    <div class="section-label">In the file</div>
    <div class="card">
      <div class="check-line"><span class="k">Saved</span><span>${escapeHtml(savedText(backup.savedAt))}</span></div>
      ${countRowsHtml(fileCounts)}
    </div>

    <div class="section-label">On this phone now</div>
    <div class="card">${countRowsHtml(phoneCounts)}</div>

    <div class="warn-note">Restoring replaces everything on this phone with what's in the file. Nothing is merged: anything on this phone that isn't in the file, such as workouts logged after this backup was saved, is deleted.${fileCounts.programs === 0 ? ' This file has no programs, so the app will open on the welcome screen afterwards.' : ''}</div>

    <div class="section-label">Restore</div>
    ${phoneHasData ? `
      <div class="card">
        <button type="button" class="btn btn-soft" id="rs-backup">${phoneBackupFile ? 'Back up this phone again' : '1. Back up this phone first'}</button>
        <div class="note">${phoneBackupFile
          ? `${icon('check')} Saved as <b>${escapeHtml(phoneBackupFile)}</b>. Check it's in your Files / Downloads before replacing.`
          : "Saves what's on this phone now as one file, so you can put it back if this turns out to be the wrong backup."}</div>
        <button type="button" class="btn btn-ghost btn-clay check-convert" id="rs-replace" ${phoneBackupFile ? '' : 'disabled'}>2. Replace everything on this phone</button>
        <div class="note">You'll type RESTORE to confirm.</div>
      </div>` : `
      <div class="card">
        <button type="button" class="btn btn-ghost btn-clay" id="rs-replace">Restore this backup</button>
        <div class="note">This phone has nothing on it yet, so there's nothing to back up first. You'll type RESTORE to confirm.</div>
      </div>`}
  `;

  document.getElementById('rs-back').addEventListener('click', back);

  document.getElementById('rs-backup')?.addEventListener('click', async () => {
    try {
      phoneBackupFile = await downloadFullBackup();
    } catch (err) {
      console.error('Backup failed:', err);
      noticeSheet({ title: "Couldn't create the backup", message: 'Nothing was changed. Replace stays locked until a backup of this phone is downloaded.' });
      return;
    }
    renderRestore(onBack);
  });

  document.getElementById('rs-replace').addEventListener('click', async () => {
    if (phoneHasData && !phoneBackupFile) return;
    const saved = savedText(backup.savedAt);
    const what = `${plural(fileCounts.programs, 'program')}, ${plural(fileCounts.workouts, 'workout')} and ${plural(fileCounts.loggedSets, 'logged set')}`;
    const ok = await confirmSheet({
      title: 'Replace everything on this phone?',
      message: saved === 'Unknown'
        ? `Everything on this phone will be deleted and replaced with this backup: ${what}. This can't be undone.`
        : `Everything on this phone will be deleted and replaced with the backup saved ${saved}: ${what}. This can't be undone.`,
      confirmLabel: 'Replace everything',
      danger: true,
      requireText: 'RESTORE'
    });
    if (!ok) return;
    try {
      await replaceAllData(backup.data);
    } catch (err) {
      console.error('Restore failed:', err);
      noticeSheet({ title: "Couldn't restore the backup", message: 'Nothing was changed. Everything on this phone is exactly as it was.' });
      return;
    }
    await noticeSheet({ title: 'Backup restored', message: 'This phone now has exactly what was in the backup. The app reloads when you close this.' });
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
