import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { updateReadme } from '../scripts/release-readme.mjs';

const pkg = { repository: 'https://github.com/example/fork.git', version: '2.1.3' };
const readme = readFileSync('README.md', 'utf8');

test('release preparation updates both pins, preserves other links and is repeatable', () => {
  const other = '<link rel="stylesheet" href="site.css">';
  const result = updateReadme(other + readme, pkg, 'abc');
  assert.ok(result.startsWith(other));
  assert.ok(result.includes('href="https://cdn.jsdelivr.net/gh/example/fork@v2.1.3/dist/glasskit-preset.css"'));
  assert.ok(result.includes('integrity="sha384-ywB1P0WjXou1oD1pmsZQBycsMqsO3tFjGotgWkP/W+2AhgcroefMI1i67KE0yCWn"'));
  assert.equal(updateReadme(result, pkg, 'abc'), result);
});

test('release preparation rejects missing, ambiguous and incomplete examples', () => {
  for (const invalid of ['', readme + readme, readme.replace('integrity=', 'missing='),
    readme.replace('href="https://cdn', 'href="other" href="https://cdn'),
    readme.replace('crossorigin="anonymous"', '')]) {
    assert.throws(() => updateReadme(invalid, pkg, 'abc'));
  }
});
