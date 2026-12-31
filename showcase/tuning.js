import { fields, validValue } from './fields.mjs';

export function mountMotion(hosts) {
  const button = document.querySelector('#motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function sync() {
    button.hidden = reduced.matches;
    const paused = button.classList.contains('paused');
    const label = paused ? 'Resume background' : 'Pause background';
    button.title = label;
    button.setAttribute('aria-label', label);
    if (!button.querySelector('svg')) button.textContent = label;
    for (const host of hosts()) {
      host?.dispatchEvent(new CustomEvent('wallpaper:pause', { detail: paused }));
    }
  }
  button.addEventListener('click', () => {
    button.classList.toggle('paused');
    sync();
  });
  reduced.addEventListener('change', sync);
  sync();
  return sync;
}

export function mountTuning(preset) {
  const root = document.documentElement;
  const tuning = [...document.querySelectorAll('#tuning input[type="range"]')];
  function display(input) {
    const field = input.parentElement.querySelector('input[type="number"]');
    if (field) field.value = input.value;
    else input.nextElementSibling.value = input.value + input.dataset.unit;
  }
  const key = input => input.hasAttribute('data-stop') ? root.dataset.theme + '-' + input.id : input.id;
  const property = input => '--glasskit-preset-' + key(input);

  const exportButton = document.querySelector('#export');
  const error = document.createElement('p');
  error.setAttribute('role', 'alert');
  document.querySelector('#tuning').prepend(error);

  function readManifest() {
    const style = getComputedStyle(preset);
    const manifest = {};
    for (const [name, [, , unit]] of Object.entries(fields)) {
      const raw = style.getPropertyValue('--glasskit-preset-' + name).trim();
      const number = raw.slice(0, raw.length - unit.length);
      const value = Number(number);
      if (!number || !raw.endsWith(unit) || !validValue(name, value)) {
        exportButton.disabled = true;
        error.hidden = false;
        error.textContent = 'Preset settings could not be loaded. Reload this page before exporting.';
        return null;
      }
      manifest[name] = value;
    }
    error.hidden = true;
    exportButton.disabled = false;
    return manifest;
  }

  function refreshTuning() {
    const manifest = readManifest();
    if (!manifest) return;
    for (const input of tuning) {
      input.value = manifest[key(input)];
      display(input);
    }
  }

  for (const input of tuning) {
    const [min, max, unit, step = 1] = fields[key(input)];
    input.min = min;
    input.max = max;
    input.step = step;
    input.dataset.unit = unit;
    if (input.parentElement.matches('.tuning-control')) {
      const field = document.createElement('input');
      field.type = 'number';
      field.className = 'glass-input';
      field.min = input.min;
      field.max = input.max;
      field.step = input.step || '1';
      field.required = true;
      field.setAttribute('aria-label', (input.labels[0].textContent + ' ' + input.dataset.unit).trim());
      const value = document.createElement('span');
      value.className = 'tuning-value';
      value.append(field, input.dataset.unit);
      input.after(value);
      field.addEventListener('input', () => {
        if (!field.validity.valid) return;
        input.value = field.value;
        preset.style.setProperty(property(input), input.value + input.dataset.unit);
      });
      field.addEventListener('blur', () => display(input));
    }
    input.addEventListener('input', () => {
      preset.style.setProperty(property(input), input.value + input.dataset.unit);
      display(input);
    });
  }
  document.querySelector('#reset').addEventListener('click', () => {
    preset.removeAttribute('style');
    refreshTuning();
  });
  refreshTuning();
  exportButton.addEventListener('click', () => {
    const manifest = readManifest();
    if (!manifest) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'preset.json';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  return refreshTuning;
}
