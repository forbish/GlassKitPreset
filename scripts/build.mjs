import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compilePreset } from './preset.mjs';
import { qualifiedPin } from './glasskit-pin.mjs';

const root = new URL('../', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('package.json', root)));
assert.match(version, /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/);
const pin = qualifiedPin(JSON.parse(readFileSync(new URL('glasskit-pin.json', root))).commit);
const checkout = process.argv[2] ?? fileURLToPath(new URL('../GlassKit/', root));
const git = (...args) => execFileSync('git', ['-C', checkout, ...args]);
assert.equal(git('rev-parse', `${pin.commit}^{tree}`).toString().trim(), pin.tree);
const upstreamPackage = JSON.parse(git('show', `${pin.commit}:package.json`));
assert.equal(upstreamPackage.version, pin.version);
assert.equal(upstreamPackage.license, pin.license);
assert.equal(JSON.parse(git('show', `${pin.stockCommit}:package.json`)).version, pin.version);

const license = git('show', `${pin.commit}:LICENSE`);
const source = readFileSync(new URL('glasskit-preset.css', root), 'utf8').replaceAll('\r\n', '\n');
const manifest = JSON.parse(readFileSync(new URL('preset.json', root)));
const { locked, interactive } = compilePreset(source, manifest);
const wrapperLicense = readFileSync(new URL('LICENSE', root), 'utf8').trimEnd();
const header = `/* GlassKit ${pin.version} (${pin.commit})\n${license.toString().trimEnd()}\n*/\n`;
const base = Buffer.concat([Buffer.from(header), git('show', `${pin.commit}:glasskit.css`)]);
const bundle = css => Buffer.concat([base, Buffer.from(`\n/* GlassKitPreset\n${wrapperLicense}\n*/\n${css}`)]);
mkdirSync(new URL('dist/', root), { recursive: true });
for (const [file, content] of [
  ['index.html', readFileSync(new URL('showcase/index.html', root), 'utf8')
    .replace('{{version}}', version)],
  ['glasskit-preset.css', bundle(locked)],
  ['configurator.css', bundle(interactive)],
  ['stock.css', Buffer.concat([
    Buffer.from(`/* GlassKit ${pin.version} (${pin.stockCommit})\n${git('show', `${pin.stockCommit}:LICENSE`).toString().trimEnd()}\n*/\n`),
    git('show', `${pin.stockCommit}:glasskit.css`),
  ])],
  ['GlassKit-LICENSE', license],
]) {
  writeFileSync(new URL(`dist/${file}`, root), content);
}

writeFileSync(new URL('glasskit.json', root), JSON.stringify(pin, null, 2) + '\n');
