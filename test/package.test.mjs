import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compilePreset } from '../scripts/preset.mjs';
import { advanced, fields } from '../showcase/fields.mjs';

test('optional GlassKit settings compile only validated styles', () => {
  const manifest = JSON.parse(readFileSync('preset.json'));
  const base = Object.fromEntries(Object.keys(fields).map(key => [key, manifest[key]]));
  for (const [key, spec] of Object.entries(advanced)) {
    const { locked } = compilePreset('', { ...base, [key]: spec[5] });
    assert.match(locked, /\[data-glasskit-preset\]/);
    assert.doesNotMatch(locked, /undefined|NaN/);
    assert.throws(() => compilePreset('', { ...base, [key]: 'red; color:red' }), /Invalid value/);
  }
  const { locked } = compilePreset('', { ...base, transition: 320, easing: 'ease-out', 'shadow-depth': 0 });
  assert.match(locked, /--gl-transition: all 320ms ease-out/);
  assert.match(locked, /--gl-shadow-card: 0 0px/);
  assert.match(locked, /prefers-reduced-motion: no-preference/);
});

const npm = process.env.npm_execpath;
test('package includes one qualified CSS entry point and its provenance', () => {
  const [pack] = JSON.parse(execFileSync(process.execPath, [npm, 'pack', '--dry-run', '--json']));
  assert.deepEqual(pack.files.map(({ path }) => path).sort(), [
    'DEVELOPERS.md', 'LICENSE', 'README.md', 'assets/social-preview.jpg', 'dist/GlassKit-LICENSE', 'dist/glasskit-preset.css', 'glasskit.json', 'package.json', 'preset.json', 'showcase/controls.mjs',
  ]);
  const pin = JSON.parse(readFileSync('glasskit.json'));
  const css = readFileSync('dist/glasskit-preset.css', 'utf8');
  assert.ok(css.startsWith(`/* GlassKit ${pin.version} (${pin.commit})`));
  const preset = readFileSync('glasskit-preset.css', 'utf8').replaceAll('\r\n', '\n');
  const manifest = JSON.parse(readFileSync('preset.json'));
  assert.ok(css.endsWith(compilePreset(preset, manifest).locked));
  assert.doesNotMatch(css, /var\(--glasskit-preset-(?:blur|brightness|saturation|edge|dark-top|light-top)\)/);
  assert.ok(css.includes(readFileSync('LICENSE', 'utf8').trimEnd()));
  assert.equal(css.split('/* GlassKitPreset applies').length, 2);
  assert.match(readFileSync('dist/GlassKit-LICENSE', 'utf8'), /MIT License/i);
});

test('manifest validation rejects missing, injected, and out-of-range settings', () => {
  const valid = JSON.parse(readFileSync('preset.json'));
  for (const blur of [null, '10px; color: red', 41, 0.25]) {
    assert.throws(() => compilePreset('', { ...valid, blur }), /Invalid value/);
  }
  assert.throws(() => compilePreset('', { ...valid, 'compact-blur': 12 }), /keys/);
  assert.throws(() => compilePreset('', {}), /keys/);
  const { 'radius-input': omitted, ...withoutInput } = valid;
  const custom = compilePreset('', { ...withoutInput, 'radius-card': 0 });
  assert.match(custom.locked, /--gl-radius-card: 0px !important;/);
  assert.doesNotMatch(custom.locked, /--gl-radius-input/);
  assert.match(custom.interactive, /--glasskit-preset-radius-card: 0px;/);
  for (const value of [-1, 41, 1.2, '2px; color:red']) {
    assert.throws(() => compilePreset('', { ...valid, 'radius-card': value }), /Invalid value/);
  }
});
