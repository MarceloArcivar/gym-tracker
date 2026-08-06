// CSV export — reads the full log straight from Dexie and triggers two
// file downloads (sets + body metrics). No dependency, no network: builds
// the CSV text by hand and saves it via a Blob + throwaway <a download>.
import { db } from './db.js';
import { todayString } from './util.js';

function toCsv(rows, columns) {
  const escapeCell = (value) => {
    const str = value == null ? '' : String(value);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const lines = [columns.join(',')];
  for (const row of rows) {
    lines.push(columns.map((col) => escapeCell(row[col])).join(','));
  }
  return lines.join('\n');
}

function downloadCsv(filename, csvText) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function buildSetsRows() {
  const [sets, sessions, workouts, exercises] = await Promise.all([
    db.sets.toArray(),
    db.sessions.toArray(),
    db.workouts.toArray(),
    db.exercises.toArray()
  ]);
  const sessionById = Object.fromEntries(sessions.map((s) => [s.id, s]));
  const workoutById = Object.fromEntries(workouts.map((w) => [w.id, w]));
  const exerciseById = Object.fromEntries(exercises.map((e) => [e.id, e]));

  return sets
    .map((set) => {
      const session = sessionById[set.sessionId];
      const workout = session ? workoutById[session.workoutId] : null;
      const exercise = exerciseById[set.exerciseId];
      return {
        date: session?.date ?? '',
        workout: workout?.name ?? '',
        exercise: exercise?.name ?? '',
        mode: exercise?.mode ?? '',
        order: set.order ?? '',
        weight: set.weight ?? '',
        reps: set.reps ?? '',
        rung: set.rung ?? '',
        duration: set.duration ?? '',
        quality: set.quality ?? '',
        done: set.done ?? false,
        skipped: set.skipped ?? false,
        comment: set.comment ?? ''
      };
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

async function buildBodyMetricRows() {
  const rows = await db.bodyMetrics.toArray();
  return rows
    .map((r) => ({
      date: r.date,
      weightKg: r.weightKg ?? '',
      armsCm: r.armsCm ?? '',
      chestCm: r.chestCm ?? '',
      waistCm: r.waistCm ?? '',
      bellyCm: r.bellyCm ?? '',
      legsCm: r.legsCm ?? ''
    }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export async function exportAllDataAsCsv() {
  const stamp = todayString();

  const setsRows = await buildSetsRows();
  const setsCsv = toCsv(setsRows, [
    'date', 'workout', 'exercise', 'mode', 'order',
    'weight', 'reps', 'rung', 'duration', 'quality',
    'done', 'skipped', 'comment'
  ]);
  downloadCsv(`gym-tracker-sets-${stamp}.csv`, setsCsv);

  const bodyRows = await buildBodyMetricRows();
  const bodyCsv = toCsv(bodyRows, ['date', 'weightKg', 'armsCm', 'chestCm', 'waistCm', 'bellyCm', 'legsCm']);
  downloadCsv(`gym-tracker-body-${stamp}.csv`, bodyCsv);
}
