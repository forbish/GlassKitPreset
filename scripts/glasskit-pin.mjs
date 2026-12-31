import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const manifest = new URL('../glasskit-pin.json', import.meta.url);
const qualifications = new URL('../qualified-glasskit.json', import.meta.url);

export function qualifiedPin(commit, approvalFile = qualifications) {
  assert.match(commit, /^[a-f0-9]{40}$/, 'Use a full GlassKit commit ID.');
  const approved = read(approvalFile);
  assert.ok(Object.hasOwn(approved, commit), `Unqualified GlassKit commit: ${commit}`);
  const tuple = approved[commit];
  assert.deepEqual(Object.keys(tuple).sort(), ['stockCommit', 'tree', 'version']);
  assert.match(tuple.version, /^\d+\.\d+\.\d+$/);
  assert.match(tuple.tree, /^[a-f0-9]{40}$/);
  assert.match(tuple.stockCommit, /^[a-f0-9]{40}$/);
  return {
    repository: 'https://github.com/forbish/GlassKit',
    upstream: 'https://github.com/JUNGHERZ/GlassKit',
    version: tuple.version,
    commit,
    tree: tuple.tree,
    stockCommit: tuple.stockCommit,
    license: 'MIT',
  };
}

export function verifyPin(pin, approvalFile) {
  assert.deepEqual(pin, qualifiedPin(pin.commit, approvalFile), 'GlassKit coordinates must match the qualification record.');
}

export function verifyQualificationHistory(baseFile, proposedFile) {
  const base = read(baseFile);
  const proposed = read(proposedFile);
  for (const commit of Object.keys(base)) {
    assert.deepEqual(proposed[commit], base[commit], `Existing qualification changed: ${commit}`);
  }
  for (const commit of Object.keys(proposed)) qualifiedPin(commit, proposedFile);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [commit, approvalFile] = process.argv.slice(2);
  const current = qualifiedPin(read(manifest).commit, approvalFile);
  if (commit === '--resolve') {
    console.log(JSON.stringify(current, null, 2));
  } else if (commit === '--verify') {
    verifyPin(current, approvalFile);
  } else {
    verifyPin(current, approvalFile);
    const proposal = qualifiedPin(commit, approvalFile);
    if (proposal.commit !== current.commit) console.log(JSON.stringify(proposal, null, 2));
  }
}
