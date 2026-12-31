import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, getStation, BEATS_PER_BAR } from '../src/stations.js';

test('catalog has the three vision stations by distinct id', () => {
  const ids = STATIONS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, 'ids must be unique');
  assert.ok(ids.includes('eighties'));
  assert.ok(ids.includes('lounge'));
  assert.ok(ids.includes('aerobics'));
});

test('every station has the fields the synth engine needs', () => {
  for (const s of STATIONS) {
    assert.equal(typeof s.name, 'string');
    assert.equal(typeof s.format, 'string');
    assert.ok(Number.isFinite(s.bpm) && s.bpm > 0);
    assert.ok(['sine', 'square', 'sawtooth', 'triangle'].includes(s.waveform));
    assert.ok(Number.isFinite(s.filterHz) && s.filterHz > 0);
    assert.ok(Array.isArray(s.scale) && s.scale.length > 0);
    assert.ok(s.scale.every((f) => Number.isFinite(f) && f > 0));
    assert.ok(Array.isArray(s.phrases) && s.phrases.length > 0);
    for (const p of s.phrases) {
      assert.ok(Number.isInteger(p.bars) && p.bars > 0);
      assert.ok(typeof p.type === 'string' && p.type.length > 0);
    }
  }
});

test('getStation returns the matching station and throws for unknown id', () => {
  assert.equal(getStation('lounge').id, 'lounge');
  assert.throws(() => getStation('nope'));
});

test('BEATS_PER_BAR is a sane 4/4 constant', () => {
  assert.equal(BEATS_PER_BAR, 4);
});
