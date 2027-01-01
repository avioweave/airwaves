// Duck/interrupt envelope math — the "real radio" mechanic the README calls
// out: when a DJ voice-over or station ID plays, the music bed gets pulled
// down and brought back up around it, rather than just stopping dead.

/**
 * Gain multiplier for the music bed at time `t` (seconds), given a duck
 * event starting at `duckStart` lasting `duckDuration`, dipping to `floor`
 * with `rampTime` seconds to get there and back.
 *
 * Shape:  1 ---ramp down---> floor ---hold---> floor ---ramp up---> 1
 */
export function duckGainAt(t, duckStart, duckDuration, floor = 0.15, rampTime = 0.25) {
  if (floor < 0 || floor > 1) throw new Error('floor must be in [0,1]');
  if (rampTime < 0) throw new Error('rampTime must be >= 0');
  if (duckDuration <= 0 || t <= duckStart || t >= duckStart + duckDuration) return 1;
  if (rampTime === 0) return floor;
  rampTime = Math.min(rampTime, duckDuration / 2);
  const duckEnd = duckStart + duckDuration;
  const distance = Math.min(t - duckStart, duckEnd - t);
  return distance >= rampTime ? floor : 1 - distance / rampTime * (1 - floor);
}

/** Sample the envelope at a fixed step, useful for drawing/testing a curve. */
export function sampleDuckEnvelope(duckStart, duckDuration, floor = 0.15, rampTime = 0.25, step = 0.05, pad = 0.2) {
  if (!Number.isFinite(step) || step <= 0) throw new Error('step must be positive and finite');
  const samples = [];
  const end = duckStart + duckDuration + pad;
  for (let t = Math.max(0, duckStart - pad); t <= end; t += step) {
    samples.push({ t, gain: duckGainAt(t, duckStart, duckDuration, floor, rampTime) });
  }
  return samples;
}
