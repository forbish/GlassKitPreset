import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import './check-pack.mjs';
import { updateReadme } from './release-readme.mjs';

const pkg = JSON.parse(readFileSync('package.json'));
const archive = `dist/${pkg.name.replace('@', '').replace('/', '-')}-${pkg.version}.tgz`;
const packed = path => execFileSync('tar', ['-xOf', archive, 'package/' + path], { maxBuffer: 4 * 1024 * 1024 });
const tracked = path => execFileSync('git', ['show', 'HEAD:' + path], { maxBuffer: 4 * 1024 * 1024 });
const cssPath = 'dist/glasskit-preset.css';
const snapshot = tracked(cssPath);
const readme = tracked('README.md').toString();
assert.equal(updateReadme(readme, pkg, snapshot), readme, 'Run npm run prepare:release and commit README.md');

const css = readFileSync(cssPath);
assert.ok(css.equals(snapshot), 'Commit the rebuilt CDN stylesheet');
assert.ok(css.equals(packed(cssPath)), 'Archive CSS differs from the build');
assert.deepEqual(JSON.parse(packed('package.json')), JSON.parse(tracked('package.json')));
for (const path of ['glasskit.json', 'dist/GlassKit-LICENSE']) {
  assert.ok(packed(path).equals(readFileSync(path)), 'Archive differs from ' + path);
}
for (const path of ['DEVELOPERS.md', 'LICENSE', 'preset.json', 'showcase/controls.mjs', 'assets/social-preview.jpg']) {
  assert.ok(packed(path).equals(tracked(path)), 'Archive differs from committed ' + path);
}
assert.equal(packed('README.md').toString(), readme);
console.log('Verified', archive, createHash('sha256').update(readFileSync(archive)).digest('hex'));
