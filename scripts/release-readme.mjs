import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

export function updateReadme(readme, pkg, css) {
  const repo = new URL(pkg.repository);
  assert.equal(repo.origin, 'https://github.com');
  const path = repo.pathname.replace(/\.git$/, '');
  assert.match(path, /^\/[\w.-]+\/[\w.-]+$/);
  const href = `https://cdn.jsdelivr.net/gh${path}@v${pkg.version}/dist/glasskit-preset.css`;
  const integrity = 'sha384-' + createHash('sha384').update(css).digest('base64');
  const links = (readme.match(/<link\s+rel="stylesheet"[^>]*>/g) ?? [])
    .filter(link => link.includes('/dist/glasskit-preset.css"'));
  assert.equal(links.length, 1, 'Expected one GlassKitPreset stylesheet example');
  const [link] = links;
  let updated = link;
  for (const [name, value] of Object.entries({ href, integrity })) {
    const attributes = link.match(new RegExp(`(?<=\\s)${name}="[^"]+"`, 'g')) ?? [];
    assert.equal(attributes.length, 1, `Expected one ${name} attribute`);
    updated = updated.replace(attributes[0], `${name}="${value}"`);
  }
  assert.match(link, /\scrossorigin="anonymous"/);
  return readme.replace(link, () => updated);
}
