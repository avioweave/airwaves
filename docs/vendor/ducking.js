/* Mirrored from ../../src/ducking.js — see test/public-files.test.mjs. */

export function duckGainAt(t, duckStart, duckDuration, floor = 0.15, rampTime = 0.25) {
  if (floor < 0 || floor > 1) throw new Error('floor must be in [0,1]');
  if (rampTime < 0) throw new Error('rampTime must be >= 0');
  const duckEnd = duckStart + duckDuration;
  const rampDownEnd = duckStart + rampTime;
  const rampUpStart = Math.max(duckEnd - rampTime, rampDownEnd);

  if (t <= duckStart) return 1;
  if (t <= rampDownEnd) {
    const f = rampTime === 0 ? 1 : (t - duckStart) / rampTime;
    return 1 - f * (1 - floor);
  }
  if (t <= rampUpStart) return floor;
  if (t <= duckEnd) {
    const span = duckEnd - rampUpStart;
    const f = span === 0 ? 1 : (t - rampUpStart) / span;
    return floor + f * (1 - floor);
  }
  return 1;
}

export function sampleDuckEnvelope(duckStart, duckDuration, floor = 0.15, rampTime = 0.25, step = 0.05, pad = 0.2) {
  const samples = [];
  const end = duckStart + duckDuration + pad;
  for (let t = Math.max(0, duckStart - pad); t <= end; t += step) {
    samples.push({ t, gain: duckGainAt(t, duckStart, duckDuration, floor, rampTime) });
  }
  return samples;
}
