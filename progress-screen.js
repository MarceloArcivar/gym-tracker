// Progress tab: reads only, writes nothing. Engine states come from
// getProgressionState and are never stored.
const section = () => document.getElementById('screen-progress');

const PERIODS = { week: 'This week', '4weeks': 'Last 4 weeks' };

let period = 'week'; // 'week' | '4weeks'
let lastArgs = {};

export async function renderProgressScreen(args = {}) {
  lastArgs = args;
  if (!args.keepPeriod) period = 'week';
  render();
}

function render() {
  section().innerHTML = `
    <h1 class="h-title">Progress</h1>
    <div class="chips range-chips" role="group" aria-label="Period">
      ${Object.entries(PERIODS).map(([key, label]) => `<button type="button" class="chip ${key === period ? 'on' : ''}" data-period="${key}">${label}</button>`).join('')}
    </div>
    <div class="empty-state">${PERIODS[period]}</div>
  `;

  section().querySelectorAll('[data-period]').forEach((chip) => {
    chip.addEventListener('click', () => { period = chip.dataset.period; render(); });
  });
}
