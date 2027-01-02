import assert from 'node:assert/strict';
import { advanced, fields, overrideCSS, validValue } from '../showcase/fields.mjs';

export function compilePreset(css, manifest) {
  const settings = { ...fields };
  for (const key of Object.keys(advanced)) {
    if (Object.hasOwn(manifest, key)) settings[key] = advanced[key];
  }
  assert.deepEqual(Object.keys(manifest).sort(), Object.keys(settings).sort(), 'Check the keys in preset.json.');
  const defaults = [];
  let locked = css;
  for (const [key, [, , unit]] of Object.entries(settings)) {
    const value = manifest[key];
    assert.ok(validValue(key, value), `Invalid value in preset.json: ${key}`);
    const property = `--glasskit-preset-${key}`;
    defaults.push(`  ${property}: ${value}${unit};`);
    if (!Object.hasOwn(advanced, key)) locked = locked.replaceAll(`var(${property})`, `${value}${unit}`);
  }
  locked += overrideCSS(manifest, true);
  // Only the generated preset layer is locked. Leave the fork and consumer tint alone.
  locked = locked.replace(/(--(?:gl-|glasskit-preset-|glasskit-thumb-)[\w-]+):([^;{}]+);/g, (declaration, name, value) => {
    if (name === '--gl-pill-size' || name === '--glasskit-preset-dark') return declaration;
    return `${name}:${value} !important;`;
  });
  return { locked, interactive: `:where([data-glasskit-preset]) {\n${defaults.join('\n')}\n}\n\n${css}` };
}
