import assert from 'node:assert/strict';

import { fields, validValue } from '../showcase/fields.mjs';

export function compilePreset(css, manifest) {
  assert.deepEqual(Object.keys(manifest).sort(), Object.keys(fields).sort(), 'Check the keys in preset.json.');
  const defaults = [];
  let locked = css;
  for (const [key, [, , unit]] of Object.entries(fields)) {
    const value = manifest[key];
    assert.ok(validValue(key, value), `Invalid value in preset.json: ${key}`);
    const property = `--glasskit-preset-${key}`;
    defaults.push(`  ${property}: ${value}${unit};`);
    locked = locked.replaceAll(`var(${property})`, `${value}${unit}`);
  }
  return { locked, interactive: `:where([data-glasskit-preset]) {\n${defaults.join('\n')}\n}\n\n${css}` };
}
