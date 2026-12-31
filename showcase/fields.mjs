export const fields = {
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

export function validValue(key, value) {
  const [min, max, , step = 1] = fields[key];
  if (!Number.isFinite(value) || value < min || value > max) return false;
  const increments = (value - min) / step;
  return Math.abs(increments - Math.round(increments)) < 1e-8;
}
