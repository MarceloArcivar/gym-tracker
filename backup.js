import { db } from './db.js';
import { todayString } from './util.js';
import { isUntouchedStarterLibrary } from './starter-exercises.js';
import { downloadFile } from './ui.js';

// Asks the browser to keep this app's data instead of clearing it when space
// runs low or (Safari) after 7 days without a visit. Some browsers decide by
// themselves, silently; a refusal changes nothing and goes to the console only.
export async function keepDataOnPhone() {
  try {
    if (!navigator.storage?.persist) return;
    if (await navigator.storage.persisted()) return;
    const kept = await navigator.storage.persist();
    if (!kept) console.info('The browser did not agree to keep the data for good.');
  } catch (err) {
    console.error('Asking to keep the data failed:', err);
  }
}

// true = the browser keeps the data; false = it may clear it; null = unknown.
export async function isDataKept() {
  try {
    if (!navigator.storage?.persisted) return null;
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

export const BACKUP_TABLES = ['programs', 'workouts', 'exercises', 'ladderPresets', 'sessions', 'sets', 'bodyMetrics'];

export async function downloadFullBackup() {
  const data = {};
  for (const t of BACKUP_TABLES) data[t] = await db[t].toArray();
  const stamp = todayString();
  const filename = `gym-tracker-backup-${stamp}.json`;
  const blob = new Blob([JSON.stringify({ app: 'gym-tracker', schema: 1, savedAt: Date.now(), data })], { type: 'application/json' });
  downloadFile(filename, blob);
  return filename;
}

export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Resolves to { ok: true, backup } or { ok: false, reason, error }.
// backup.data holds only the 7 tables; anything else in the file is dropped.
export async function readBackupFile(file) {
  if (file.size > MAX_BACKUP_BYTES) return { ok: false, reason: 'too-large' };
  let text;
  try {
    text = await file.text();
  } catch (error) {
    return { ok: false, reason: 'unreadable', error };
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return { ok: false, reason: 'not-json', error };
  }
  if (!isPlainObject(parsed) || parsed.app !== 'gym-tracker') return { ok: false, reason: 'wrong-app' };
  if (parsed.schema !== 1) return { ok: false, reason: 'wrong-schema' };
  if (!isPlainObject(parsed.data)) return { ok: false, reason: 'incomplete' };
  const data = {};
  for (const t of BACKUP_TABLES) {
    if (!Array.isArray(parsed.data[t])) return { ok: false, reason: 'incomplete' };
    data[t] = parsed.data[t];
  }
  for (const t of BACKUP_TABLES) {
    if (!data[t].every((r) => isPlainObject(r) && typeof r.id === 'string' && r.id !== '')) {
      return { ok: false, reason: 'damaged' };
    }
  }
  const savedAt = typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : null;
  return { ok: true, backup: { savedAt, data } };
}

export function countBackupData(data) {
  const active = data.programs.find((p) => p.isActive);
  return {
    programs: data.programs.length,
    days: data.workouts.length,
    exercises: data.exercises.length,
    workouts: data.sessions.length,
    loggedSets: data.sets.filter((s) => s.done === true).length,
    measurements: data.bodyMetrics.length,
    ladderPresets: data.ladderPresets.length,
    activeProgramName: active ? (active.name ?? '') : null
  };
}

export async function countPhoneData() {
  const data = {};
  for (const t of BACKUP_TABLES) data[t] = await db[t].toArray();
  const othersEmpty = BACKUP_TABLES.every((t) => t === 'exercises' || data[t].length === 0);
  return { ...countBackupData(data), onlyStarterList: othersEmpty && isUntouchedStarterLibrary(data.exercises) };
}
