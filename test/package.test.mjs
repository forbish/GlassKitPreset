import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const npm = process.env.npm_execpath;
test('package includes one qualified CSS entry point and its provenance', () => {
  const [pack] = JSON.parse(execFileSync(process.execPath, [npm, 'pack', '--dry-run', '--json']));
  assert.deepEqual(pack.files.map(({ path }) => path).sort(), [
    'DEVELOPERS.md', 'README.md', 'assets/social-preview.jpg', 'dist/GlassKit-LICENSE', 'dist/alpine-clear.css', 'glasskit.json', 'package.json',
  ]);
  const pin = JSON.parse(readFileSync('glasskit.json'));
  const css = readFileSync('dist/alpine-clear.css', 'utf8');
  assert.ok(css.startsWith(`/* GlassKit ${pin.version} (${pin.commit})`));
  const preset = readFileSync('alpine-clear.css', 'utf8').replaceAll('\r\n', '\n');
  assert.ok(css.endsWith(preset));
  assert.equal(css.split('/* GlassKitPreset applies').length, 2);
  assert.match(readFileSync('dist/GlassKit-LICENSE', 'utf8'), /MIT License/i);
});
