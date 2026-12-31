import { mountTuning, mountMotion } from './tuning.js';

mountMotion(() => [document.querySelector('.gradient-ribbons')]);
const root = document.documentElement;
const refreshTuning = mountTuning(document.querySelector('[data-glasskit-preset]'));
const heading = document.getElementById('gradient-heading');
const toggle = document.getElementById('theme');
function syncTheme() {
  root.dataset.theme = preference || systemTheme();
  const dark = root.dataset.theme === 'dark';
  toggle.setAttribute('aria-pressed', dark);
  toggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  heading.textContent = dark ? 'Dark gradient' : 'Light gradient';
  refreshTuning();
}
syncTheme();
light.addEventListener('change', () => {
  if (!preference) syncTheme();
});
toggle.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  preference = next === systemTheme() ? null : next;
  syncTheme();
  try {
    if (preference) localStorage.setItem('glasskit-preset-theme', preference);
    else localStorage.removeItem('glasskit-preset-theme');
  } catch {}
});
