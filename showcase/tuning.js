export function mountTuning(preset) {
  const root = document.documentElement;
  const tuning = [...document.querySelectorAll('#tuning input')];
  const property = (input) => `--glasskit-preset-${input.hasAttribute('data-stop') ? root.dataset.theme + '-' : ''}${input.id}`;

  function refreshTuning() {
    const style = getComputedStyle(preset);
    for (const input of tuning) {
      input.value = parseFloat(style.getPropertyValue(property(input)));
      input.nextElementSibling.value = input.value + input.dataset.unit;
    }
  }

  for (const input of tuning) {
    input.addEventListener('input', () => {
      const value = input.value + input.dataset.unit;
      preset.style.setProperty(property(input), value);
      input.nextElementSibling.value = value;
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
