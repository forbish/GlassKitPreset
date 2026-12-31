const root = document.documentElement;
const examples = document.querySelector('#examples');
const frames = [...document.querySelectorAll('.comparison iframe')];
let preset;

function syncPreviews() {
  for (const frame of frames) {
    const previewRoot = frame.contentDocument.documentElement;
    for (const setting of ['theme', 'density']) {
      if (root.dataset[setting]) previewRoot.dataset[setting] = root.dataset[setting];
      else delete previewRoot.dataset[setting];
    }
  }
}

function layoutPreviews() {
  const mode = document.querySelector('#preview-width').value;
  for (const frame of frames) {
    const controls = frame.contentDocument.querySelector('.preview-controls');
    const available = frame.parentElement.clientWidth;
    if (!controls || !available) continue;
    // Fit a desktop viewport into each column, as in the original comparison.
    const width = mode === 'auto' && innerWidth > 640 ? Math.max(800, available) : available;
    const scale = available / width;
    frame.style.width = `${width}px`;
    frame.style.transform = `scale(${scale})`;
    const height = Math.ceil(controls.getBoundingClientRect().height);
    frame.style.height = `${height}px`;
    frame.style.marginBottom = `${height * (scale - 1)}px`;
  }
}

for (const frame of frames) {
  const configured = frame.id === 'preset-preview';
  frame.addEventListener('load', () => {
    const controls = frame.contentDocument.querySelector('.preview-controls');
    if (!controls) return;
    syncPreviews();
    controls.append(examples.content.cloneNode(true));
    controls.querySelector('[data-open]').addEventListener('click', () => {
      controls.querySelector('dialog').showModal();
    });
    if (configured) {
      preset = controls;
      refreshTuning();
      document.querySelector('#export').disabled = false;
    }
    const resize = new ResizeObserver(layoutPreviews);
    resize.observe(controls);
    resize.observe(frame.parentElement);
    layoutPreviews();
  });
  frame.srcdoc = `<!doctype html>
<html lang="en" class="lane-preview">
<meta charset="utf-8">
<link rel="stylesheet" href="./dist/${configured ? 'configurator.css' : 'stock.css'}">
<link rel="stylesheet" href="./canyon-flow/canyon-flow.css">
<link rel="stylesheet" href="./showcase.css">
<script defer src="./canyon-flow/canyon-flow.js"></script>
<body>
<div class="canyon-flow" aria-hidden="true" data-config='{"palette":"estuary","seed":825,"layers":16,"lines":105,"speed":35}'></div>
<section class="preview-controls"${configured ? ' data-glasskit-preset' : ''}></section></body>
</html>`;
}

document.querySelector('#theme').addEventListener('click', (event) => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  syncPreviews();
  event.currentTarget.setAttribute('aria-pressed', dark);
  refreshTuning();
});
document.querySelector('#compact').addEventListener('change', (event) => {
  if (event.target.checked) root.dataset.density = 'compact';
  else delete root.dataset.density;
  syncPreviews();
});
const comparison = document.querySelector('.comparison');
document.querySelector('#preview-width').addEventListener('change', ({ target }) => {
  comparison.dataset.width = target.value;
  layoutPreviews();
});
document.querySelector('#view').addEventListener('change', ({ target }) => {
  comparison.dataset.view = target.value;
  for (const section of comparison.children) {
    section.hidden = target.value !== 'both' && section.id !== target.value;
  }
});

const tuning = [...document.querySelectorAll('#tuning input')];
const property = (input) => `--glasskit-preset-${input.hasAttribute('data-stop') ? root.dataset.theme + '-' : ''}${input.id}`;

function refreshTuning() {
  if (!preset) return;
  const style = getComputedStyle(preset);
  for (const input of tuning) {
    input.value = parseFloat(style.getPropertyValue(property(input)));
    input.nextElementSibling.value = input.value + input.dataset.unit;
  }
}

for (const input of tuning) {
  input.addEventListener('input', () => {
    const value = input.value + input.dataset.unit;
    preset?.style.setProperty(property(input), value);
    input.nextElementSibling.value = value;
  });
}
document.querySelector('#reset').addEventListener('click', () => {
  preset?.removeAttribute('style');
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