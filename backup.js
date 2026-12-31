import { db } from './db.js';
import { todayString } from './util.js';
import { isUntouchedStarterLibrary } from './starter-exercises.js';

export const BACKUP_TABLES = ['programs', 'workouts', 'exercises', 'ladderPresets', 'sessions', 'sets', 'bodyMetrics'];

export async function downloadFullBackup() {
  const data = {};
  for (const t of BACKUP_TABLES) data[t] = await db[t].toArray();
  const stamp = todayString();
  const filename = `gym-tracker-backup-${stamp}.json`;
  const blob = new Blob([JSON.stringify({ app: 'gym-tracker', schema: 1, savedAt: Date.now(), data })], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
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
