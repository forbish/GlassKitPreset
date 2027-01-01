import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cdnRecord } from './update-subscriber.mjs';

const feed = JSON.parse(readFileSync('cdn.json'));
const record = await cdnRecord(process.argv[2]);
const existing = feed.releases.find(row => row.version === record.version);
if (existing) {
  assert.deepEqual(existing, record, 'Published CDN entry has changed');
} else {
  feed.releases.push(record);
  writeFileSync('cdn.json', JSON.stringify(feed, null, 2) + '\n');
}
console.log('Verified', record.version, record.digest);
