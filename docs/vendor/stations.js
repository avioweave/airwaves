/* Mirrored from ../../src/stations.js — kept in sync by hand (no build
   step in this repo yet); see test/public-files.test.mjs for the sync
   check. See README "Audio provenance": every station below is
   synthesized live with Web Audio oscillators/noise, no sampled audio. */

export const STATIONS = [
  {
    id: 'eighties',
    name: 'Night Drive 88',
    format: '80s Hits',
    bpm: 118,
    waveform: 'sawtooth',
    filterHz: 3200,
    scale: [440, 494, 554, 659, 740, 880],
    color: '#ff2d95',
    phrases: [
      { type: 'intro', bars: 4 },
      { type: 'verse', bars: 8 },
      { type: 'hook', bars: 8 },
      { type: 'verse', bars: 8 },
      { type: 'hook', bars: 8 },
      { type: 'outro', bars: 4 },
    ],
  },
  {
    id: 'lounge',
    name: 'Hold Pattern Lounge',
    format: 'Hold / Lounge Jazz',
    bpm: 84,
    waveform: 'sine',
    filterHz: 1400,
    scale: [220, 246.94, 261.63, 311.13, 349.23, 392],
    color: '#c9a24b',
    phrases: [
      { type: 'intro', bars: 4 },
      { type: 'verse', bars: 8 },
      { type: 'hook', bars: 4 },
      { type: 'verse', bars: 8 },
      { type: 'outro', bars: 4 },
    ],
  },
  {
    id: 'aerobics',
    name: 'Pulse Aerobics',
    format: 'Aerobics / Workout',
    bpm: 140,
    waveform: 'square',
    filterHz: 4200,
    scale: [523.25, 587.33, 659.25, 783.99, 880, 987.77],
    color: '#2de3ff',
    phrases: [
      { type: 'intro', bars: 2 },
      { type: 'verse', bars: 8 },
      { type: 'hook', bars: 8 },
      { type: 'verse', bars: 8 },
      { type: 'hook', bars: 8 },
      { type: 'outro', bars: 2 },
    ],
  },
];

export function getStation(id) {
  const station = STATIONS.find((s) => s.id === id);
  if (!station) throw new Error(`Unknown station id: ${id}`);
  return station;
}

export const BEATS_PER_BAR = 4;
