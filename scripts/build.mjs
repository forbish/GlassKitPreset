import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const pin = JSON.parse(readFileSync(new URL('glasskit.json', root)));
const checkout = process.argv[2] ?? fileURLToPath(new URL('../GlassKit/', root));
const git = (...args) => execFileSync('git', ['-C', checkout, ...args]);
assert.equal(git('rev-parse', `${pin.commit}^{tree}`).toString().trim(), pin.tree);
const upstreamPackage = JSON.parse(git('show', `${pin.commit}:package.json`));
assert.equal(upstreamPackage.version, pin.version);
assert.equal(upstreamPackage.license, pin.license);
assert.equal(JSON.parse(git('show', `${pin.stockCommit}:package.json`)).version, pin.version);

const license = git('show', `${pin.commit}:LICENSE`);
const preset = readFileSync(new URL('glasskit-preset.css', root), 'utf8').replaceAll('\r\n', '\n');
const wrapperLicense = readFileSync(new URL('LICENSE', root), 'utf8').trimEnd();
const header = `/* GlassKit ${pin.version} (${pin.commit})\n${license.toString().trimEnd()}\n*/\n`;
mkdirSync(new URL('dist/', root), { recursive: true });
for (const [file, content] of [
  ['glasskit-preset.css', Buffer.concat([Buffer.from(header), git('show', `${pin.commit}:glasskit.css`), Buffer.from(`\n/* GlassKitPreset\n${wrapperLicense}\n*/\n${preset}`)])],
  ['stock.css', Buffer.concat([
    Buffer.from(`/* GlassKit ${pin.version} (${pin.stockCommit})\n${git('show', `${pin.stockCommit}:LICENSE`).toString().trimEnd()}\n*/\n`),
    git('show', `${pin.stockCommit}:glasskit.css`),
  ])],
  ['GlassKit-LICENSE', license],
]) {
  writeFileSync(new URL(`dist/${file}`, root), content);
}
