/* Mirrored from ../../src/synth.js — see test/public-files.test.mjs. */

import { BEATS_PER_BAR } from './stations.js';

export function secondsPerBeat(bpm) {
  return 60 / bpm;
}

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

export function totalDurationSeconds(station) {
  const plan = buildPhrasePlan(station);
  if (plan.length === 0) return 0;
  const last = plan[plan.length - 1];
  return last.startSeconds + last.durationSeconds;
}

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
