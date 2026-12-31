export function mountTuning(preset) {
  const root = document.documentElement;
  const tuning = [...document.querySelectorAll('#tuning input[type="range"]')];
  function display(input) {
    const field = input.parentElement.querySelector('input[type="number"]');
    if (field) field.value = input.value;
    else input.nextElementSibling.value = input.value + input.dataset.unit;
  }
  const property = (input) => `--glasskit-preset-${input.hasAttribute('data-stop') ? root.dataset.theme + '-' : ''}${input.id}`;

  function refreshTuning() {
    const style = getComputedStyle(preset);
    for (const input of tuning) {
      input.value = parseFloat(style.getPropertyValue(property(input)));
      display(input);
    }
  }

  for (const input of tuning) {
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
  document.querySelector('#export').addEventListener('click', () => {
    const style = getComputedStyle(preset);
    const manifest = {};
    for (const input of tuning) {
      const names = input.hasAttribute('data-stop')
        ? ['light-' + input.id, 'dark-' + input.id]
        : [input.id];
      for (const name of names) {
        manifest[name] = parseFloat(style.getPropertyValue(`--glasskit-preset-${name}`));
      }
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'preset.json';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  document.querySelector('#export').disabled = false;
  return refreshTuning;
}
