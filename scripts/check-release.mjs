import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import './check-pack.mjs';

const pkg = JSON.parse(readFileSync('package.json'));
const archive = `dist/${pkg.name.replace('@', '').replace('/', '-')}-${pkg.version}.tgz`;
const packed = path => execFileSync('tar', ['-xOf', archive, 'package/' + path], { maxBuffer: 4 * 1024 * 1024 });
const tracked = (path, ref = 'HEAD') => execFileSync('git', ['show', ref + ':' + path], { maxBuffer: 4 * 1024 * 1024 });
const cssPath = 'dist/glasskit-preset.css';
const snapshot = tracked(cssPath);
const readme = tracked('README.md').toString();
const repository = new URL(pkg.repository).pathname.replace(/\.git$/, '');
const url = `https://cdn.jsdelivr.net/gh${repository}@v${pkg.version}/${cssPath}`;
const integrity = 'sha384-' + createHash('sha384').update(snapshot).digest('base64');
const link = readme.match(/<link\s+rel="stylesheet"[^>]+>/)?.[0] ?? '';
assert.ok(link.includes(`href="${url}"`), 'Check the README CDN version');
assert.ok(link.includes(`integrity="${integrity}"`) && link.includes('crossorigin="anonymous"'), 'Check README integrity');

// On PRs HEAD is the test merge; its first parent is the base. A dispatch always checks the release.
if (process.argv.includes('--if-changed') && process.env.GITHUB_EVENT_NAME !== 'workflow_dispatch') {
  const parents = execFileSync('git', ['rev-list', '--parents', '-1', 'HEAD'], { encoding: 'utf8' });
  const parent = parents.trim().split(' ')[1];
  if (parent && JSON.parse(tracked('package.json', parent)).version === pkg.version &&
      tracked(cssPath, parent).equals(snapshot)) {
    console.log('Package version and CDN snapshot unchanged');
    process.exit(0);
  }
}
const css = readFileSync(cssPath);
assert.ok(css.equals(snapshot), 'Commit the rebuilt CDN stylesheet');
assert.ok(css.equals(packed(cssPath)), 'Archive CSS differs from the build');
assert.deepEqual(JSON.parse(packed('package.json')), JSON.parse(tracked('package.json')));
for (const path of ['glasskit.json', 'dist/GlassKit-LICENSE']) {
  assert.ok(packed(path).equals(readFileSync(path)), 'Archive differs from ' + path);
}
for (const path of ['LICENSE', 'preset.json', 'assets/social-preview.jpg']) {
  assert.ok(packed(path).equals(tracked(path)), 'Archive differs from committed ' + path);
}
assert.equal(packed('README.md').toString(), readme);
console.log('Verified', archive, createHash('sha256').update(readFileSync(archive)).digest('hex'));
