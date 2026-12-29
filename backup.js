import { db } from './db.js';
import { todayString } from './util.js';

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
