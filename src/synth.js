// Pure scheduling/melody math shared by the Node library and the browser
// demo. Nothing here touches AudioContext so it can run (and be tested) in
// plain Node; the browser demo feeds these numbers to real oscillator nodes.

import { BEATS_PER_BAR } from './stations.js';

/** Seconds per beat for a given tempo. */
export function secondsPerBeat(bpm) {
  return 60 / bpm;
}

/**
 * Expand a station's phrase list (intro/verse/hook/outro, each N bars) into
 * an absolute timeline: start time, duration, and beat count per phrase.
 */
export function buildPhrasePlan(station) {
  const spb = secondsPerBeat(station.bpm);
  let startBeat = 0;
  const plan = [];
  for (const phrase of station.phrases) {
    const beats = phrase.bars * BEATS_PER_BAR;
    plan.push({
      type: phrase.type,
      bars: phrase.bars,
      startBeat,
      beats,
      startSeconds: startBeat * spb,
      durationSeconds: beats * spb,
    });
    startBeat += beats;
  }
  return plan;
}

/** Total length of a station's loop, in seconds. */
export function totalDurationSeconds(station) {
  const plan = buildPhrasePlan(station);
  if (plan.length === 0) return 0;
  const last = plan[plan.length - 1];
  return last.startSeconds + last.durationSeconds;
}

/** Small deterministic LCG so a (station, phraseIndex) always melodizes the same way. */
function lcg(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function seedFor(stationId, phraseIndex) {
  let h = 2166136261;
  for (const ch of `${stationId}:${phraseIndex}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic one-note-per-beat melody for a phrase, picked from the
 * station's scale. Same station + phrase index always yields the same notes
 * (handy for tests and for a stable-feeling demo loop).
 */
export function noteSequence(station, phraseIndex) {
  const plan = buildPhrasePlan(station);
  const phrase = plan[phraseIndex];
  if (!phrase) throw new Error(`No phrase at index ${phraseIndex}`);
  const rand = lcg(seedFor(station.id, phraseIndex));
  const notes = [];
  for (let b = 0; b < phrase.beats; b++) {
    const idx = Math.floor(rand() * station.scale.length);
    notes.push(station.scale[idx]);
  }
  return notes;
}

/** Frequency multiplier that nudges the hook phrase brighter than verses. */
export function phraseGainHint(type) {
  switch (type) {
    case 'hook':
      return 1.0;
    case 'intro':
    case 'outro':
      return 0.6;
    default:
      return 0.82;
  }
}
