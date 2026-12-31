// Restore-from-a-backup page: file picker, file check notices and the review.
// Renders into the section the caller gives it; onBack returns to the caller.
import { replaceAllData } from './db.js';
import { downloadFullBackup, readBackupFile, countBackupData, countPhoneData } from './backup.js';
import { icon, confirmSheet, noticeSheet } from './ui.js';
import { escapeHtml, plural, humanDate, dateString } from './util.js';

let picker = null;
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

// Must be called straight from a tap handler with no await before it:
// phone browsers only open a file picker from a direct tap.
export function openRestorePicker({ section, backLabel, onBack }) {
  picker?.remove();
  picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'application/json,.json';
  picker.hidden = true;
  section.appendChild(picker);
  const input = picker;
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (file) pickBackupFile(file, { section, backLabel, onBack });
  });
  input.click();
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

async function pickBackupFile(file, page) {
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
  renderRestore(page);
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

function renderRestore(page) {
  const { section, backLabel, onBack } = page;
  const { backup, fileCounts, phoneCounts } = restore;
  const phoneHasData = hasAnyData(phoneCounts) && phoneCounts.onlyStarterList !== true;
  const back = () => { restore = null; phoneBackupFile = null; onBack(); };

  section.innerHTML = `
    <button type="button" class="back-btn" id="rs-back">${icon('chevronLeft')}${escapeHtml(backLabel)}</button>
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
        <div class="note">${phoneCounts.onlyStarterList
          ? "This phone only has the starter exercises every new phone comes with, so there's nothing of yours to back up first. You'll type RESTORE to confirm."
          : "This phone has nothing on it yet, so there's nothing to back up first. You'll type RESTORE to confirm."}</div>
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
    renderRestore(page);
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
