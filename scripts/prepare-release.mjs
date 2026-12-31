import './build.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { updateReadme } from './release-readme.mjs';

const readme = readFileSync('README.md', 'utf8');
const pkg = JSON.parse(readFileSync('package.json'));
const updated = updateReadme(readme, pkg, readFileSync('dist/glasskit-preset.css'));
if (updated !== readme) writeFileSync('README.md', updated);
console.log(`README and CDN stylesheet ready for v${pkg.version}. Review the Git diff before committing.`);
