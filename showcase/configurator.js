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

// Leave room for Safari chrome without moving the scrollable controls.
const pane = document.querySelector('.foreground');
if (self === top && pane && document.querySelector('.gradient-ribbons') &&
    CSS.supports('height: 100svh') && CSS.supports('height: 100lvh')) {
  const phone = matchMedia('(pointer: coarse) and (max-width: 1024px) and (display-mode: browser)');
  const viewport = window.visualViewport;
  function align(field) {
    if ((viewport && viewport.scale !== 1) || location.hash || document.visibilityState === 'hidden') return;
    root.classList.toggle('reserve', phone.matches);
    // A software keyboard can shrink only the visual viewport, leaving no scroll room at the end.
    const bottomEdge = viewport ? viewport.offsetTop + viewport.height : innerHeight;
    pane.style.maxHeight = phone.matches && bottomEdge < innerHeight ? bottomEdge + 'px' : '';
    if (!phone.matches) return;
    const style = getComputedStyle(pane);
    if (!pane.clientHeight || style.position !== 'fixed' || style.overflowY !== 'auto') {
      root.classList.remove('reserve');
      return;
    }
    const y = parseFloat(getComputedStyle(document.body).paddingTop);
    if (field && field === document.activeElement && pane.contains(field)) {
      const box = field.getBoundingClientRect();
      const bounds = pane.getBoundingClientRect();
      const top = Math.max(bounds.top, viewport?.offsetTop ?? 0) + 6;
      const bottom = Math.min(bounds.bottom, viewport ? viewport.offsetTop + viewport.height : innerHeight) - 6;
      if (box.bottom > bottom) pane.scrollTop += box.bottom - bottom;
      else if (box.top < top) pane.scrollTop += box.top - top;
    }
    if (Math.abs(scrollY - y) > .5) scrollTo(0, y);
    if (field && Math.abs(scrollY - y) > 1) root.classList.remove('reserve');
  }
  function refresh() {
    const field = document.activeElement;
    align();
    requestAnimationFrame(() => requestAnimationFrame(() => align(field)));
  }
  addEventListener('pageshow', refresh);
  addEventListener('resize', refresh);
  pane.addEventListener('focusin', refresh);
  viewport?.addEventListener('resize', refresh);
  refresh();
}
