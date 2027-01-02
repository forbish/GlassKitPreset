import { mountTabs, paintColour } from './controls.mjs';
import { advanced, easings, fields, groups, overrideCSS, validValue } from './fields.mjs';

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

export function mountTuning(preset, syncTheme) {
  const root = document.documentElement;
  const settings = { ...fields, ...advanced };
  const toggle = document.querySelector('#advanced');
  const options = document.querySelector('#overrides');
  let syncTabs;
  const sheet = preset.ownerDocument.createElement('style');
  preset.ownerDocument.head.append(sheet);
  if (options) {
    const sample = options.querySelector('.sample');
    const field = sample.querySelector('#sample-field');
    sample.querySelector('#sample-button').addEventListener('click', () => field.focus());
    sample.querySelector('#sample-clear').addEventListener('click', () => { field.value = ''; });
    const like = sample.querySelector('#sample-like');
    const star = sample.querySelector('#sample-star');
    for (const button of [like, star]) button.addEventListener('click', () => {
      const pressed = like.getAttribute('aria-pressed') !== 'true';
      for (const control of [like, star]) control.setAttribute('aria-pressed', pressed);
      like.textContent = pressed ? 'Favourited' : 'Favourite';
      star.textContent = pressed ? '★' : '☆';
    });
    const panels = document.querySelector('#advanced-groups');
    const { tabs, items, addTab, select } = mountTabs(options, 'Settings', tab => {
      const example = tab.textContent.split(' ')[0].toLowerCase();
      for (const node of sample.querySelectorAll('[data-for]')) {
        node.hidden = !node.dataset.for.split(' ').includes(example);
      }
      syncTheme(tab.dataset.preview);
    });
    for (const gradient of options.querySelectorAll('section[data-preview]')) {
      const heading = gradient.querySelector('h3');
      addTab(heading.textContent, gradient).dataset.preview = gradient.dataset.preview;
      heading.hidden = true;
    }
    for (const [heading, entries] of Object.entries(groups)) {
      const controls = document.createElement('div');
      controls.className = 'tuning-controls';
      panels.append(controls);
      addTab(heading, controls).dataset.advanced = 'true';
      for (const [id, [, , , , name]] of Object.entries(entries)) {
        const row = document.createElement('div');
        row.className = 'tuning-control';
        const label = document.createElement('label');
        label.className = 'glass-label glass-checkbox';
        label.innerHTML = '<input type="checkbox" class="glass-checkbox__input"><span class="glass-checkbox__box"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg></span>';
        label.append(name);
        const checkbox = label.firstElementChild;
        checkbox.setAttribute('aria-label', 'Override ' + name);
        const input = document.createElement(id === 'easing' ? 'select' : id === 'focus-ring' ? 'button' : 'input');
        input.id = id;
        input.setAttribute('aria-label', name);
        if (id === 'easing') {
          input.className = 'glass-select glass-select--popup';
          for (const easing of easings) input.add(new Option(easing, easing));
        } else if (id === 'focus-ring') {
          input.type = 'button';
          input.value = advanced[id][5];
        } else {
          input.type = 'range';
          input.className = 'glass-range';
        }
        row.append(label, input);
        controls.append(row);
        checkbox.addEventListener('change', () => {
          remember(null);
          if (checkbox.checked) setValue(id, input.value);
          else preset.style.setProperty('--glasskit-preset-' + id, 'initial');
          refreshTuning();
        });
      }
    }
    syncTabs = () => {
      for (const tab of items) tab.hidden = !!tab.dataset.advanced && !toggle.checked;
      const current = tabs.querySelector('.is-active');
      if (!current || current.hidden) select(items[root.dataset.theme === 'dark' ? 1 : 0]);
    };
    toggle.addEventListener('change', () => {
      syncTabs();
      if (toggle.checked && tabs.scrollWidth > tabs.clientWidth) select(items[2]);
    });
    syncTabs();
  }
  const tuning = [...document.querySelectorAll('#tuning input[type="range"], #focus-ring, #overrides select')];
  function display(input) {
    if (input.id === 'focus-ring') paintColour(input);
    if (input.type !== 'range') return;
    const field = input.parentElement.querySelector('input[type="number"]');
    if (field) field.value = input.value;
    else input.nextElementSibling.value = input.value + input.dataset.unit;
  }
  const key = input => input.hasAttribute('data-stop') ? root.dataset.theme + '-' + input.id : input.id;
  const exportButton = document.querySelector('#export');
  const importButton = document.querySelector('#import');
  const picker = document.querySelector('#preset-file');
  const status = document.querySelector('#import-status');
  const reset = document.querySelector('#reset');
  let saved;
  function remember(values) {
    saved = values;
    const action = saved ? 'Restore' : 'Reset';
    reset.querySelector('span').textContent = action;
    reset.setAttribute('aria-label', action + ' tuning');
    status.textContent = '';
  }

  function setValue(name, value) {
    preset.style.setProperty('--glasskit-preset-' + name, value + settings[name][2]);
  }

  function edit(input) {
    remember(null);
    setValue(key(input), input.value);
    if (Object.hasOwn(advanced, input.id)) updatePreview(readManifest());
    if (input.id === 'radius-card') {
      for (const other of tuning) {
        if (other.disabled && ['radius-input', 'btn-radius-sm'].includes(other.id)) {
          other.value = input.value;
          display(other);
        }
      }
    }
  }

  const error = document.createElement('p');
  error.setAttribute('role', 'alert');
  document.querySelector('#tuning').prepend(error);

  function readManifest() {
    const style = getComputedStyle(preset);
    const manifest = {};
    for (const [name, [, , unit]] of Object.entries(settings)) {
      const raw = style.getPropertyValue('--glasskit-preset-' + name).trim();
      if (!raw && Object.hasOwn(advanced, name)) continue;
      const number = raw.slice(0, raw.length - unit.length);
      const value = typeof advanced[name]?.[5] === 'string' ? raw : Number(number);
      if (!number || !raw.endsWith(unit) || !validValue(name, value)) {
        exportButton.disabled = true;
        importButton.disabled = true;
        error.hidden = false;
        error.textContent = 'Preset settings could not be loaded. Reload this page before exporting.';
        return null;
      }
      manifest[name] = value;
    }
    error.hidden = true;
    exportButton.disabled = false;
    importButton.disabled = false;
    return manifest;
  }

  function updatePreview(manifest) {
    if (manifest) sheet.textContent = overrideCSS(manifest);
  }

  document.querySelector('#focus-ring')?.addEventListener('glasskit-preview', ({ detail }) => {
    const manifest = readManifest();
    if (manifest) updatePreview(detail.cancelled ? manifest : { ...manifest, 'focus-ring': detail.value });
  });

  function refreshTuning() {
    const manifest = readManifest();
    if (!manifest) return;
    updatePreview(manifest);
    for (const input of tuning) {
      const checkbox = input.parentElement.querySelector('input[type=checkbox]');
      if (checkbox) {
        checkbox.checked = Object.hasOwn(manifest, input.id);
        input.disabled = !checkbox.checked;
        const field = input.parentElement.querySelector('input[type=number]');
        if (field) field.disabled = input.disabled;
      }
      const fallback = ['radius-input', 'btn-radius-sm'].includes(input.id) ? manifest['radius-card'] ?? 24 : advanced[input.id]?.[5];
      input.value = manifest[key(input)] ?? fallback;
      display(input);
    }
  }

  for (const input of tuning) {
    if (input.type !== 'range') {
      input.addEventListener('input', () => { display(input); edit(input); });
      continue;
    }
    const [min, max, unit, step = 1] = settings[key(input)];
    input.min = min;
    input.max = max;
    input.step = step;
    input.dataset.unit = unit;
    if (input.parentElement.matches('.tuning-control')) {
      input.tabIndex = -1;
      const field = document.createElement('input');
      field.type = 'number';
      field.addEventListener('focus', () => field.select());
      field.inputMode = step < 1 ? 'decimal' : 'numeric';
      field.className = 'glass-input';
      field.min = input.min;
      field.max = input.max;
      field.step = input.step || '1';
      field.required = true;
      const name = input.getAttribute('aria-label') ?? input.labels[0].textContent;
      field.setAttribute('aria-label', (name + ' ' + unit).trim());
      const value = document.createElement('span');
      value.className = 'tuning-value glass-input-wrap glass-input-wrap--suffix';
      const suffix = document.createElement('span');
      suffix.className = 'glass-input-wrap__suffix';
      suffix.setAttribute('aria-hidden', 'true');
      suffix.textContent = input.id === 'brightness' ? '×' : unit;
      value.append(field, suffix);
      input.after(value);
      field.addEventListener('input', () => {
        if (!field.validity.valid) return;
        input.value = field.value;
        edit(input);
      });
      field.addEventListener('blur', () => display(input));
    }
    input.addEventListener('input', () => {
      edit(input);
      display(input);
    });
  }
  function apply(values) {
    for (const name of Object.keys(advanced)) {
      if (!Object.hasOwn(values, name)) preset.style.setProperty('--glasskit-preset-' + name, 'initial');
    }
    for (const [name, value] of Object.entries(values)) setValue(name, value);
    if (toggle && Object.keys(advanced).some(name => Object.hasOwn(values, name))) {
      toggle.checked = true;
      syncTabs();
    }
    remember(null);
    refreshTuning();
  }

  importButton.addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const [file] = picker.files;
    picker.value = '';
    if (!file) return;
    try {
      if (file.size > 65536) throw new Error();
      const values = JSON.parse(await file.text());
      let retiredBlur = false;
      for (const key of ['compact-blur', 'blur-light', 'blur-soft', 'blur-heavy']) {
        if (!Object.hasOwn(values, key)) continue;
        const value = values[key];
        const step = key === 'compact-blur' ? 0.5 : 1;
        const max = key === 'blur-heavy' ? 64 : 40;
        if (!Number.isFinite(value) || !Number.isInteger(value / step) || value < 0 || value > max) throw new Error();
        delete values[key];
        retiredBlur = true;
      }
      if (!values || Object.keys(values).some(name => !Object.hasOwn(settings, name) || !validValue(name, values[name])) ||
          !Object.keys(fields).every(name => validValue(name, values[name]))) throw new Error();
      apply(values);
      status.textContent = retiredBlur
        ? 'Preset imported. Blur and Nested blur replace separate compact and control blurs. Export to save the updated format.'
        : 'Preset imported. Reset to compare with the project defaults.';
    } catch {
      status.textContent = 'Import failed. Choose a complete preset.json with valid settings.';
    }
  });
  reset.addEventListener('click', () => {
    if (saved) return apply(saved);
    const previous = readManifest();
    preset.removeAttribute('style');
    refreshTuning();
    const defaults = readManifest();
    remember(previous && defaults && Object.keys(settings).some(name => previous[name] !== defaults[name]) ? previous : null);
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
