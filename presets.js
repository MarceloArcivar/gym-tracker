// Ladder preset data helpers — used by the exercise editor's rung-ladder field.
// Presets are a copy-source only: loading one copies its rungs array, no live link kept.
import { db, createLadderPreset } from './db.js';

export async function listLadderPresets() {
  return db.ladderPresets.toArray();
}

export async function saveLadderPreset(name, rungs) {
  return createLadderPreset({ name, rungs });
}
