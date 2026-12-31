import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { qualifiedPin, verifyPin, verifyQualificationHistory } from '../scripts/glasskit-pin.mjs';

const previous = '3608e643838030758bee9af032df357ff244735e';
const current = '74b412d8d565a1e569c1febebe6cfd2109aa58b5';

test('historical upgrade and rollback resolve all coordinates together', () => {
  assert.equal(qualifiedPin(previous).version, '1.52.0');
  assert.equal(qualifiedPin(current).version, '1.52.1');
  assert.notEqual(qualifiedPin(current).stockCommit, qualifiedPin(previous).stockCommit);
  verifyPin(qualifiedPin(current));
  verifyPin(qualifiedPin(previous));
});

test('unqualified commits and partial pin updates are rejected', () => {
  assert.throws(() => qualifiedPin('bad6c458ac80516eb33eab69f3c2ba0aec3776b9'), /Unqualified/);
  assert.throws(() => verifyPin({ ...qualifiedPin(current), tree: qualifiedPin(previous).tree }), /coordinates/);
  assert.throws(() => verifyPin({ ...qualifiedPin(current), stockCommit: qualifiedPin(previous).stockCommit }), /coordinates/);
});

test('a proposal cannot approve its own revision or edit an existing qualification', () => {
  const dir = mkdtempSync(join(tmpdir(), 'glasskit-approval-'));
  const proposal = join(dir, 'qualified-glasskit.json');
  const base = new URL('../qualified-glasskit.json', import.meta.url);
  const existing = JSON.parse(readFileSync(base));
  const unqualified = 'bad6c458ac80516eb33eab69f3c2ba0aec3776b9';
  try {
    writeFileSync(proposal, JSON.stringify({ ...existing, [unqualified]: existing[current] }));
    assert.throws(() => verifyPin(qualifiedPin(unqualified, proposal), base), /Unqualified/);
    verifyQualificationHistory(base, proposal);
    writeFileSync(proposal, JSON.stringify({
      ...existing, [current]: { ...existing[current], stockCommit: existing[previous].stockCommit },
    }));
    assert.throws(() => verifyQualificationHistory(base, proposal), /Existing qualification changed/);
  } finally {
    unlinkSync(proposal);
    rmdirSync(dir);
  }
});
