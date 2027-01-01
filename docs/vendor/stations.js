// Station catalog — pure data, no audio assets.
//
// Every station here is SYNTHESIZED at demo time with Web Audio oscillators,
// never sampled from a real recording. No third-party audio files
// are referenced or shipped anywhere in this repo (see README "Audio
// provenance"). Scales/bpm/waveform are just synthesis parameters, picked to
// evoke each named format, not drawn from or imitating any specific song.

// Each rhythm lists [onset, length] pairs in beats within one 4/4 bar.
// Bass roots are scale indices, one per bar.
export const STATIONS = [
  {
    id: 'eighties',
    name: 'Night Drive 88',
    format: '80s Hits',
    bpm: 118,
    waveform: 'sawtooth',
    filterHz: 3200,
    // A major pentatonic-ish run, bright/synth-poppy.
    scale: [440, 494, 554, 659, 740, 880],
    lead: [[0, 0.75], [1, 0.4], [1.5, 0.8], [2.5, 0.4], [3, 0.9]],
    bass: [[0, 0.8], [1.5, 0.4], [2, 0.8], [3.5, 0.4]],
    roots: [0, 4, 1, 3],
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
    // A minor-ish, smoky run, slow and sparse.
    scale: [220, 246.94, 261.63, 311.13, 349.23, 392],
    lead: [[0, 1.5], [1 + 2 / 3, 0.9], [2 + 2 / 3, 1.25]],
    bass: [[0, 1.9], [2, 1.9]],
    roots: [0, 2, 4, 5],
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
    // Punchy, high-energy run.
    scale: [523.25, 587.33, 659.25, 783.99, 880, 987.77],
    lead: [[0.5, 0.35], [1.5, 0.35], [2.5, 0.35], [3.5, 0.35]],
    bass: [[0, 0.45], [1, 0.45], [2, 0.45], [3, 0.45]],
    roots: [0, 0, 4, 3],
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
