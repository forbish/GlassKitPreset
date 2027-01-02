import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { gzipSync, gunzipSync } from 'node:zlib';
import { cdnRecord, releaseLink, updateSubscriber } from '../scripts/update-subscriber.mjs';

const cdnHeaders = { 'content-type': 'text/css; charset=utf-8', 'access-control-allow-origin': '*' };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

test('subscriber verifies the packed release independently and preserves local changes', async t => {
  const root = mkdtempSync(join(tmpdir(), 'preset-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const { version } = JSON.parse(readFileSync('package.json'));
  const name = 'forbish-glasskit-preset-' + version + '.tgz';
  execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--ignore-scripts', '--pack-destination', root]);
  const archive = readFileSync(join(root, name));
  const css = readFileSync('dist/glasskit-preset.css');
  const url = 'https://github.com/forbish/GlassKitPreset/releases/download/v' + version + '/' + name;
  const asset = { name, browser_download_url: url, state: 'uploaded' };
  const metadata = {
    id: 1, url: 'https://api.github.com/repos/forbish/GlassKitPreset/releases/1',
    tag_name: 'v' + version, draft: false, prerelease: false, immutable: true, assets: [asset],
  };
  const href = 'https://cdn.jsdelivr.net/gh/forbish/GlassKitPreset@v' + version + '/dist/glasskit-preset.css';
  if (Number(version.split('.')[0]) >= 2) metadata.assets.push({
    name: 'glasskit-preset.css', state: 'uploaded', digest: 'sha256:' + hash(css), size: css.length,
    browser_download_url: url.replace(name, 'glasskit-preset.css'),
  });
  let delivered = css;
  let bytes;
  function serve(data) {
    bytes = data;
    asset.size = data.length;
    asset.digest = 'sha256:' + hash(data);
  }
  serve(archive);
  t.mock.method(globalThis, 'fetch', async request => {
    if (request === href) return new Response(delivered, { headers: cdnHeaders });
    if (request === url) return new Response(bytes);
    assert.equal(request, 'https://api.github.com/repositories/1519059948/releases/tags/v' + version);
    return Response.json(metadata);
  });
  await t.test('CDN link is derived from the verified release without a subscriber checkout', async () => {
    await assert.rejects(releaseLink('latest'));
    await assert.rejects(releaseLink(version + '-rc.1'));
    assert.deepEqual(await releaseLink(version), {
      href,
      integrity: 'sha384-' + createHash('sha384').update(css).digest('base64'),
    });
    bytes = Buffer.alloc(archive.length);
    await assert.rejects(cdnRecord(version), /Archive digest/);
    serve(archive);
    await assert.rejects(cdnRecord(version), /publication time/);
    metadata.published_at = '2026-12-31T14:40:48Z';
    assert.deepEqual(await cdnRecord(version), {
      version: 'v' + version, digest: 'sha384-' + createHash('sha384').update(css).digest('base64'),
      releaseTimestamp: metadata.published_at,
    });
    delivered = Buffer.from('different');
    await assert.rejects(cdnRecord(version), /CDN differs/);
    delivered = css;
  });
  await t.test('only the declared optional module may extend the CSS archive', async () => {
    const fixture = join(root, 'fixture');
    const controls = 'showcase/controls.mjs';
    const pkg = JSON.parse(readFileSync('package.json'));
    for (const dir of ['assets', 'dist', 'showcase']) mkdirSync(join(fixture, dir), { recursive: true });
    for (const path of ['LICENSE', 'dist/GlassKit-LICENSE', 'dist/glasskit-preset.css',
      'assets/social-preview.jpg', 'glasskit.json', 'preset.json', 'DEVELOPERS.md', 'README.md']) {
      writeFileSync(join(fixture, path), readFileSync(path));
    }
    function pack() {
      writeFileSync(join(fixture, 'package.json'), JSON.stringify(pkg));
      execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--ignore-scripts',
        '--silent', '--pack-destination', root], { cwd: fixture });
      serve(readFileSync(join(root, name)));
    }
    pkg.files = [...new Set([...pkg.files, controls])];
    pkg.exports['./controls'] = './' + controls;
    pack();
    await assert.rejects(cdnRecord(version), /Missing optional controls/);
    writeFileSync(join(fixture, controls), 'export {};');
    pack();
    assert.equal((await cdnRecord(version)).version, metadata.tag_name);
    delete pkg.exports['./controls'];
    pack();
    await assert.rejects(cdnRecord(version));
    rmSync(join(fixture, controls));
    pack();
    assert.equal((await cdnRecord(version)).version, metadata.tag_name);
    serve(archive);
  });
  mkdirSync(join(root, 'dist'));
  const file = join(root, 'dist/glasskit-preset.css');
  const manifest = join(root, 'glasskit-preset.json');
  const old = { url, sha256: '0'.repeat(64), cssSha256: hash(css) };
  writeFileSync(manifest, JSON.stringify(old, null, 2) + '\n');
  writeFileSync(file, css);
  const check = () => updateSubscriber('check', root);
  const write = () => updateSubscriber('write', root, version);
  await assert.rejects(check);
  const canonical = readFileSync(manifest, 'utf8');
  writeFileSync(manifest, canonical.replace('{', '{"url":"duplicate",'));
  await assert.rejects(write, /canonical pin/);
  writeFileSync(manifest, canonical.replaceAll('\n', '\r\n'));
  const pin = await write();
  assert.deepEqual(pin, { ...old, sha256: hash(archive) });
  assert.deepEqual(await check(), pin);
  writeFileSync(file, 'local edits');
  await assert.rejects(write, /Local CSS/);
  writeFileSync(manifest, JSON.stringify({ ...pin, cssSha256: hash('local edits') }, null, 2) + '\n');
  metadata.immutable = false;
  await assert.rejects(write);
  metadata.immutable = true;
  asset.digest = 'sha256:' + old.sha256;
  await assert.rejects(write, /Archive digest/);
  for (const marker of ['package/LICENSE', 'package/dist/GlassKit-LICENSE', 'package/showcase/controls.mjs', 'MIT License']) {
    const tar = gunzipSync(archive);
    const index = tar.indexOf(marker);
    assert.ok(index >= 0);
    tar[index] ^= 1;
    serve(gzipSync(tar));
    await assert.rejects(write);
  }
  assert.equal(readFileSync(file, 'utf8'), 'local edits');
  serve(archive);
  await write();
  assert.ok(readFileSync(file).equals(css));
  assert.deepEqual(await check(), pin);
  writeFileSync(file, 'local edits');
  writeFileSync(manifest, JSON.stringify({ ...pin, cssSha256: hash('local edits') }, null, 2) + '\n');
  t.mock.method(globalThis, 'fetch', async request => {
    if (request !== url) return Response.json(metadata);
    rmSync(manifest);
    mkdirSync(manifest);
    return new Response(archive);
  });
  await assert.rejects(write);
  assert.equal(readFileSync(file, 'utf8'), 'local edits');
});

test('CDN consumers verify standalone CSS without fetching an archive', async t => {
  const css = Buffer.from('body { color: inherit; }');
  const href = 'https://cdn.jsdelivr.net/gh/forbish/GlassKitPreset@v2.0.0/dist/glasskit-preset.css';
  const asset = {
    name: 'glasskit-preset.css', size: css.length, digest: 'sha256:' + hash(css), state: 'uploaded',
    browser_download_url: 'https://github.com/forbish/GlassKitPreset/releases/download/v2.0.0/glasskit-preset.css',
  };
  const data = {
    id: 1, url: 'https://api.github.com/repos/forbish/GlassKitPreset/releases/1',
    tag_name: 'v2.0.0', immutable: true, draft: false, prerelease: false, assets: [asset],
  };
  const api = 'https://api.github.com/repositories/1519059948/releases/tags/v2.0.0';
  const requests = [];
  const headers = { ...cdnHeaders };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push(url);
    assert.equal(options.redirect, 'error');
    if (url === api) return Response.json(data);
    assert.equal(url, href);
    return new Response(css, { headers });
  });
  const check = () => releaseLink('2.0.0');
  assert.deepEqual(await check(), { href, integrity: 'sha384-' + createHash('sha384').update(css).digest('base64') });
  assert.deepEqual(requests, [api, href]);
  headers['content-type'] = 'text/html';
  await assert.rejects(check, /MIME/);
  headers['content-type'] = 'text/css';
  delete headers['access-control-allow-origin'];
  await assert.rejects(check, /CORS/);
  Object.assign(headers, cdnHeaders);
  for (const assets of [[], [asset, asset], [{ ...asset, digest: 'sha256:' + '0'.repeat(64) }]]) {
    data.assets = assets;
    await assert.rejects(check);
  }
  assert.ok(requests.every(url => url === api || url === href));
});
