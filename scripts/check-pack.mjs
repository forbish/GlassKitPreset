import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyPin } from './glasskit-pin.mjs';
import { compilePreset } from './preset.mjs';

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const pin = JSON.parse(read('glasskit.json'));
verifyPin(pin);
assert.equal(pin.commit, JSON.parse(read('glasskit-pin.json')).commit, 'Rebuild after updating the pin');
const license = read('dist/GlassKit-LICENSE').trim();
assert.match(license, /MIT License/i);
const { locked } = compilePreset(read('glasskit-preset.css'), JSON.parse(read('preset.json')));
const css = read('dist/glasskit-preset.css');
assert.ok(css.startsWith(`/* GlassKit ${pin.version} (${pin.commit})\n${license}\n*/`), 'Check provenance and licence');
assert.ok(css.endsWith(`/* GlassKitPreset\n${read('LICENSE').trimEnd()}\n*/\n${locked}`), 'Rebuild before packing');
