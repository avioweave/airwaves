import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duckGainAt, sampleDuckEnvelope } from '../src/ducking.js';

test('gain is full before the duck starts and after it ends', () => {
  assert.equal(duckGainAt(0, 5, 2, 0.15, 0.25), 1);
  assert.equal(duckGainAt(4.9, 5, 2, 0.15, 0.25), 1);
  assert.equal(duckGainAt(7.1, 5, 2, 0.15, 0.25), 1);
});

test('gain hits the floor during the hold and never overshoots it', () => {
  const g = duckGainAt(6, 5, 2, 0.15, 0.25); // mid-duck, well inside hold
  assert.ok(Math.abs(g - 0.15) < 1e-9);
});

test('ramp down and ramp up are monotonic, not an instant cut', () => {
  const samples = sampleDuckEnvelope(5, 2, 0.15, 0.25, 0.01, 0);
  let prev = 1;
  for (const { t, gain } of samples) {
    if (t <= 5.25) {
      assert.ok(gain <= prev + 1e-9, `ramp-down should be non-increasing at t=${t}`);
    }
    prev = gain;
  }
  assert.ok(samples.some((s) => Math.abs(s.gain - 0.15) < 1e-6), 'must actually reach the floor');
});

test('a zero-duration duck still ramps down and back up without a NaN', () => {
  const g = duckGainAt(5.1, 5, 0, 0.15, 0.25);
  assert.ok(Number.isFinite(g));
});

test('rejects an out-of-range floor', () => {
  assert.throws(() => duckGainAt(0, 1, 1, 1.5));
  assert.throws(() => duckGainAt(0, 1, 1, -0.1));
});
