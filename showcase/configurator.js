import { mountTuning } from './tuning.js';

const root = document.documentElement;
const refreshTuning = mountTuning(document.querySelector('[data-glasskit-preset]'));
const heading = document.getElementById('gradient-heading');
document.getElementById('theme').addEventListener('click', event => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  event.currentTarget.setAttribute('aria-pressed', dark);
  event.currentTarget.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  heading.textContent = dark ? 'Dark gradient' : 'Light gradient';
  refreshTuning();
});
