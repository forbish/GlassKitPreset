import assert from 'node:assert/strict';

const fields = {
  blur: [0, 40, 'px'],
  'compact-blur': [0, 24, 'px', 0.5],
  'nested-blur': [0, 16, 'px', 0.5],
  brightness: [0.5, 2, '', 0.01],
  saturation: [0, 300, '%'],
  edge: [0, 100, '%'],
};
for (const theme of ['light', 'dark']) {
  for (const stop of ['top', 'mid', 'low', 'bottom']) {
    fields[`${theme}-${stop}`] = [0, 100, '%'];
  }
}

export function compilePreset(css, manifest) {
  assert.deepEqual(Object.keys(manifest).sort(), Object.keys(fields).sort(), 'Check the keys in preset.json.');
  const defaults = [];
  let locked = css;
  for (const [key, [min, max, unit, step = 1]] of Object.entries(fields)) {
    const value = manifest[key];
    const increments = (value - min) / step;
    assert.ok(Number.isFinite(value) && value >= min && value <= max &&
      Math.abs(increments - Math.round(increments)) < 1e-8, `Invalid value in preset.json: ${key}`);
    const property = `--glasskit-preset-${key}`;
    defaults.push(`  ${property}: ${value}${unit};`);
    locked = locked.replaceAll(`var(${property})`, `${value}${unit}`);
  }
  return { locked, interactive: `:where([data-glasskit-preset]) {\n${defaults.join('\n')}\n}\n\n${css}` };
}
