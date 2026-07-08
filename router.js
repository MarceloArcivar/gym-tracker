// Shows/hides <section class="screen"> elements based on the active tab.
// No history/back-stack — this is a single-level tab app.
import { db } from './db.js';

const TABS = ['today', 'program', 'exercises', 'body'];

function showScreen(name) {
  for (const tab of TABS) {
    const section = document.getElementById(`screen-${tab}`);
    const tabButton = document.querySelector(`.tab[data-tab="${tab}"]`);
    const active = tab === name;
    section.hidden = !active;
    tabButton.classList.toggle('on', active);
  }
}

function initTabs() {
  document.querySelectorAll('.tab').forEach((button) => {
    button.addEventListener('click', () => showScreen(button.dataset.tab));
  });
  showScreen('today');
}

db.open()
  .then(() => {
    initTabs();
  })
  .catch((err) => {
    console.error('Failed to open database:', err);
  });

export { showScreen };
