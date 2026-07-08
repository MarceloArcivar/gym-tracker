// Shared constants and small pure helpers used across screen modules.

export const MUSCLES = [
  'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Full body'
];

export const MODES = {
  WEIGHTED: 'weighted',
  BODYWEIGHT_PROGRESSION: 'bodyweight-progression',
  SKILL_HOLD: 'skill-hold'
};

export const WEIGHT_INCREMENTS = [1, 1.25, 2, 2.5, 5];

export function newId() {
  return crypto.randomUUID();
}

export function now() {
  return Date.now();
}

export function todayString() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

export function modeLabel(mode) {
  if (mode === MODES.WEIGHTED) return 'Weighted';
  if (mode === MODES.BODYWEIGHT_PROGRESSION) return 'Bodyweight ladder';
  if (mode === MODES.SKILL_HOLD) return 'Skill-hold';
  return mode;
}
