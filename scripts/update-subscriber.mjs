// Standalone so CI can run a reviewed copy outside the proposed checkout.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { lstatSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const repo = 'forbish/GlassKitPreset';
const cssPath = 'dist/glasskit-preset.css';
const notices = {
  LICENSE: '823df1585f62a46d91ed2eb84bf2e6857c637a427e4bc3f2cc4041b02b96bcea',
  'dist/GlassKit-LICENSE': '6d6cb76b8562617afa7207f95f987b0948ab1004cefa52688c7f4021e58eef1a',
};

async function download(url, limit, redirect = 'error') {
  const response = await fetch(url, { redirect, signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, 'Download failed ' + response.status);
  if (url.startsWith('https://cdn.jsdelivr.net/')) {
    assert.match(response.headers.get('content-type') ?? '', /^text\/css\s*(?:;|$)/i, 'Expected CSS MIME type');
    assert.equal(response.headers.get('access-control-allow-origin'), '*', 'Expected public CDN CORS');
  }
  const chunks = [];
  for await (const chunk of response.body) {
    limit -= chunk.length;
    assert.ok(limit >= 0, 'Download too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Accept only the regular USTAR records produced by npm pack. Never unpack to disk.
function unpack(bytes) {
  const tar = gunzipSync(bytes, { maxOutputLength: 4 * 1024 * 1024 });
  const pending = new Set([...Object.keys(notices), cssPath, 'package.json', 'assets/social-preview.jpg',
    'glasskit.json', 'preset.json', 'DEVELOPERS.md', 'README.md']);
  const files = new Map();
  let offset = 0;
  const controls = 'showcase/controls.mjs';
  while (pending.size || tar[offset]) {
    const h = tar.subarray(offset, offset + 512);
    assert.equal(h.length, 512);
    const name = h.toString('latin1', 0, 100).replace(/\0+$/, '');
    const path = name.slice(8);
    assert.ok(name.startsWith('package/') && (pending.delete(path) ||
      (path === controls && !files.has(path))), 'Unexpected archive member');
    assert.equal(h.toString('latin1', 257, 265), 'ustar\0' + '00');
    assert.ok(h[156] === 48 && !h.subarray(157, 257).some(Boolean) && !h.subarray(345, 500).some(Boolean));
    const octal = (start, end) => {
      const field = h.toString('latin1', start, end);
      assert.match(field, /^[0-7]+[ \0]*$/);
      return parseInt(field, 8);
    };
    const checksum = h.reduce((sum, byte, i) => sum + (i >= 148 && i < 156 ? 32 : byte), 0);
    assert.equal(octal(148, 156), checksum);
    const size = octal(124, 136);
    offset += 512;
    files.set(path, tar.subarray(offset, offset + size));
    offset += Math.ceil(size / 512) * 512;
  }
  assert.ok(tar.length % 512 === 0 && tar.length >= offset + 1024 && !tar.subarray(offset).some(Boolean));
  const exported = JSON.parse(files.get('package.json')).exports?.['./controls'];
  if (files.has(controls) || exported !== undefined) {
    assert.equal(exported, './' + controls);
    assert.ok(files.get(controls)?.length, 'Missing optional controls module');
  }
  return files;
}

async function metadata(version) {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  const tag = 'v' + version;
  const data = JSON.parse(await download('https://api.github.com/repositories/1519059948/releases/tags/' + tag, 262144));
  assert.equal(data.url, 'https://api.github.com/repos/' + repo + '/releases/' + data.id);
  assert.equal(data.tag_name, tag);
  assert.ok(data.immutable === true && data.draft === false && data.prerelease === false);
  return data;
}

function releaseAsset(data, name) {
  const url = 'https://github.com/' + repo + '/releases/download/' + data.tag_name + '/' + name;
  const matches = data.assets.filter(asset => asset.name === name);
  assert.equal(matches.length, 1);
  const [asset] = matches;
  assert.equal(asset.browser_download_url, url);
  assert.equal(asset.state, 'uploaded');
  return asset;
}

const hasStandaloneCSS = version => Number(version.split('.')[0]) >= 2;

function verifyStylesheet(data, css) {
  const asset = releaseAsset(data, 'glasskit-preset.css');
  assert.ok(css.length > 0 && css.length === asset.size, 'Stylesheet size mismatch');
  assert.equal(asset.digest, 'sha256:' + hash(css), 'Stylesheet digest mismatch');
}

async function release(version) {
  const data = await metadata(version);
  const asset = releaseAsset(data, 'forbish-glasskit-preset-' + version + '.tgz');
  const url = asset.browser_download_url;
  const bytes = await download(url, 2 * 1024 * 1024, 'follow');
  assert.equal(bytes.length, asset.size);
  const sha256 = hash(bytes);
  assert.equal(asset.digest, 'sha256:' + sha256, 'Archive digest mismatch');
  const files = unpack(bytes);
  const pkg = JSON.parse(files.get('package.json'));
  assert.equal(pkg.name, '@forbish/glasskit-preset');
  assert.equal(pkg.version, version);
  assert.equal(pkg.license, 'MIT');
  const css = files.get(cssPath);
  for (const [path, digest] of Object.entries(notices)) {
    const notice = files.get(path);
    assert.equal(hash(notice), digest, 'Unreviewed licence change');
    assert.ok(css.includes(notice.toString().trim()), 'Missing embedded licence');
  }
  if (hasStandaloneCSS(version)) verifyStylesheet(data, css);
  return { css, published: data.published_at, pin: { url, sha256, cssSha256: hash(css) } };
}

function replace(path, bytes) {
  const tmp = path + '.' + randomUUID();
  try {
    writeFileSync(tmp, bytes, { flag: 'wx' });
    renameSync(tmp, path);
  } finally {
    rmSync(tmp, { force: true });
  }
}

const cdnUrl = version => 'https://cdn.jsdelivr.net/gh/' + repo + '@v' + version + '/' + cssPath;

function link(version, css) {
  return {
    href: cdnUrl(version),
    integrity: 'sha384-' + createHash('sha384').update(css).digest('base64'),
  };
}

async function verifiedArchiveLink(version) {
  const { css, published } = await release(version);
  const { href, integrity } = link(version, css);
  assert.ok((await download(href, 4194304)).equals(css), 'CDN differs from release');
  return { href, integrity, published };
}

export async function releaseLink(version) {
  if (!hasStandaloneCSS(version)) {
    const { href, integrity } = await verifiedArchiveLink(version);
    return { href, integrity };
  }
  const data = await metadata(version);
  const css = await download(cdnUrl(version), 4194304);
  verifyStylesheet(data, css);
  return link(version, css);
}

export async function cdnRecord(version) {
  const { integrity, published } = await verifiedArchiveLink(version);
  assert.ok(Number.isFinite(Date.parse(published)), 'Missing publication time');
  return { version: 'v' + version, digest: integrity, releaseTimestamp: published };
}

export async function updateSubscriber(mode, root, version) {
  assert.ok(mode === 'check' || (mode === 'write' && version),
    'Use release <version>, check <root> [version] or write <root> <version>');
  const manifest = join(root, 'glasskit-preset.json');
  const file = join(root, cssPath);
  assert.ok(lstatSync(root).isDirectory() && lstatSync(join(root, 'dist')).isDirectory());
  assert.ok(lstatSync(manifest).isFile() && lstatSync(file).isFile());
  assert.ok(lstatSync(manifest).size <= 4096 && lstatSync(file).size <= 4194304);
  const original = readFileSync(manifest);
  const current = JSON.parse(original);
  assert.deepEqual(Object.keys(current), ['url', 'sha256', 'cssSha256']);
  assert.equal(original.toString().replaceAll('\r\n', '\n'), JSON.stringify(current, null, 2) + '\n', 'Expected canonical pin JSON');
  const match = /^https:\/\/github\.com\/forbish\/GlassKitPreset\/releases\/download\/v(\d+\.\d+\.\d+)\/forbish-glasskit-preset-\1\.tgz$/.exec(current.url);
  assert.ok(match, 'Expected canonical release URL');
  assert.match(current.sha256, /^[a-f0-9]{64}$/);
  const old = readFileSync(file);
  assert.equal(hash(old), current.cssSha256, 'Local CSS differs from pin');
  const { css, pin } = await release(version ?? match[1]);
  if (mode === 'check') {
    assert.deepEqual(current, pin);
    assert.ok(css.equals(old), 'CSS differs from release');
  } else {
    const changed = !css.equals(old);
    const json = JSON.stringify(pin, null, 2) + '\n';
    if (changed) replace(file, css);
    try {
      if (!original.equals(Buffer.from(json))) replace(manifest, json);
    } catch (error) {
      if (changed) replace(file, old);
      throw error;
    }
  }
  return pin;
}

assert.equal(typeof import.meta.main, 'boolean', 'Use Node 24.2 or later');
if (import.meta.main) {
  assert.ok(process.argv.length === 4 || process.argv.length === 5);
  const [mode, target, version] = process.argv.slice(2);
  if (mode === 'release') assert.equal(version, undefined, 'Use release <version>');
  console.log(JSON.stringify(mode === 'release' ? await releaseLink(target) : await updateSubscriber(mode, target, version)));
}
