// AvioWeave Airwaves — browser demo.
// Everything audible here is synthesized live via Web Audio oscillators and
// filtered noise. No audio files are loaded or shipped (see README
// "Audio provenance"). This is a placeholder sound layer standing in for the
// real licensed music the README says is still needed before anything real
// ships.

import { STATIONS, getStation } from './vendor/stations.js';
import { buildPhrasePlan, noteSequence, phraseGainHint, secondsPerBeat } from './vendor/synth.js';
import { duckGainAt } from './vendor/ducking.js';

const stationsEl = document.getElementById('stations');
const playBtn = document.getElementById('playBtn');
const stopBtn = document.getElementById('stopBtn');
const duckBtn = document.getElementById('duckBtn');
const nowPhraseEl = document.getElementById('now-phrase');
const logEl = document.getElementById('log');
const canvas = document.getElementById('viz');
const ctx2d = canvas.getContext('2d');

let audioCtx = null;
let masterGain = null; // music bed gain (this is what gets ducked)
let voiceGain = null; // DJ voice-over bed, not ducked
let analyser = null;
let currentStationId = STATIONS[0].id;
let playing = false;
let schedulerTimer = null;
let vizTimer = null;
let nextNoteTime = 0;
let noteQueue = []; // flattened {freq, dur, phraseType, phraseIndex}
let queuePos = 0;
let currentDuck = null; // {duckStart, duckDuration, floor, rampTime}

function log(msg) {
  const line = document.createElement('div');
  const t = new Date().toLocaleTimeString();
  line.textContent = `[${t}] ${msg}`;
  logEl.prepend(line);
  while (logEl.childElementCount > 40) logEl.lastChild.remove();
}

function ensureAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 1;
  voiceGain = audioCtx.createGain();
  voiceGain.gain.value = 0; // silent until a station ID plays
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 1024;
  masterGain.connect(analyser);
  voiceGain.connect(analyser);
  analyser.connect(audioCtx.destination);
}

function flattenStationNotes(station) {
  const plan = buildPhrasePlan(station);
  const notes = [];
  plan.forEach((phrase, phraseIndex) => {
    const freqs = noteSequence(station, phraseIndex);
    const beatDur = secondsPerBeat(station.bpm);
    for (const freq of freqs) {
      notes.push({ freq, dur: beatDur, phraseType: phrase.type, phraseIndex });
    }
  });
  return notes;
}

function renderStationButtons() {
  stationsEl.innerHTML = '';
  for (const s of STATIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'station-btn' + (s.id === currentStationId ? ' active' : '');
    btn.style.setProperty('--accent', s.color);
    const strong = document.createElement('strong');
    strong.textContent = s.name;
    const small = document.createElement('small');
    small.textContent = `${s.format} · ${s.bpm} bpm`;
    btn.append(strong, small);
    btn.addEventListener('click', () => selectStation(s.id));
    stationsEl.appendChild(btn);
  }
}

function selectStation(id) {
  currentStationId = id;
  renderStationButtons();
  if (playing) {
    stop();
    start();
  }
  log(`Tuned to ${getStation(id).name} (${getStation(id).format})`);
}

function playNote(note, startTime) {
  const station = getStation(currentStationId);
  const osc = audioCtx.createOscillator();
  osc.type = station.waveform;
  osc.frequency.value = note.freq;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = station.filterHz;

  const gain = audioCtx.createGain();
  const peak = 0.18 * phraseGainHint(note.phraseType);
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(peak, startTime + 0.03);
  gain.gain.linearRampToValueAtTime(0, startTime + note.dur * 0.95);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  osc.start(startTime);
  osc.stop(startTime + note.dur + 0.05);
}

function scheduleLoop() {
  const lookahead = 0.3; // seconds
  const station = getStation(currentStationId);
  if (noteQueue.length === 0) {
    noteQueue = flattenStationNotes(station);
    queuePos = 0;
    nextNoteTime = audioCtx.currentTime + 0.05;
  }
  while (nextNoteTime < audioCtx.currentTime + lookahead) {
    const note = noteQueue[queuePos % noteQueue.length];
    playNote(note, nextNoteTime);
    if (queuePos % noteQueue.length === 0) {
      const phrase = buildPhrasePlan(station)[note.phraseIndex];
      nowPhraseEl.textContent = `Now playing: ${phrase ? phrase.type : note.phraseType}`;
    }
    nextNoteTime += note.dur;
    queuePos++;
  }
}

function start() {
  ensureAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  playing = true;
  noteQueue = [];
  queuePos = 0;
  schedulerTimer = setInterval(scheduleLoop, 80);
  scheduleLoop();
  if (!vizTimer) drawViz();
  log(`Playing ${getStation(currentStationId).name}`);
}

function stop() {
  playing = false;
  if (schedulerTimer) clearInterval(schedulerTimer);
  schedulerTimer = null;
  noteQueue = [];
  nowPhraseEl.textContent = '—';
  log('Stopped');
}

function scheduleDuckGain(duckStart, duckDuration, floor, rampTime) {
  masterGain.gain.cancelScheduledValues(duckStart - 0.001);
  masterGain.gain.setValueAtTime(duckGainAt(duckStart, duckStart, duckDuration, floor, rampTime), duckStart);
  masterGain.gain.linearRampToValueAtTime(floor, duckStart + rampTime);
  masterGain.gain.setValueAtTime(floor, duckStart + duckDuration - rampTime);
  masterGain.gain.linearRampToValueAtTime(1, duckStart + duckDuration);
}

function playStationId() {
  ensureAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;
  const duckStart = now + 0.05;
  const duckDuration = 2.2;
  const floor = 0.12;
  const rampTime = 0.3;

  if (playing) scheduleDuckGain(duckStart, duckDuration, floor, rampTime);
  currentDuck = { duckStart, duckDuration, floor, rampTime };

  // Placeholder "voice-over": a short synthesized blip sequence standing in
  // for a real DJ clip — explicitly a synthesized tone, not speech.
  voiceGain.gain.cancelScheduledValues(now);
  voiceGain.gain.setValueAtTime(0, now);
  voiceGain.gain.linearRampToValueAtTime(0.22, duckStart + rampTime);
  voiceGain.gain.setValueAtTime(0.22, duckStart + duckDuration - rampTime);
  voiceGain.gain.linearRampToValueAtTime(0, duckStart + duckDuration);

  const blipFreqs = [660, 880, 990, 1320, 990, 880];
  let t = duckStart + rampTime + 0.05;
  const blipDur = (duckDuration - 2 * rampTime - 0.1) / blipFreqs.length;
  for (const f of blipFreqs) {
    const osc = audioCtx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = f;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + blipDur * 0.2);
    g.gain.linearRampToValueAtTime(0, t + blipDur * 0.9);
    osc.connect(g);
    g.connect(voiceGain);
    osc.start(t);
    osc.stop(t + blipDur);
    t += blipDur;
  }

  log(`Station ID (${getStation(currentStationId).name}) — ducking music to ${Math.round(floor * 100)}%`);
}

function drawViz() {
  const w = canvas.width;
  const h = canvas.height;
  let data = null;

  function frame() {
    vizTimer = requestAnimationFrame(frame);
    ctx2d.clearRect(0, 0, w, h);
    ctx2d.fillStyle = '#05090f';
    ctx2d.fillRect(0, 0, w, h);
    if (!analyser || !playing) return;
    if (!data || data.length !== analyser.frequencyBinCount) {
      data = new Uint8Array(analyser.frequencyBinCount);
    }
    analyser.getByteFrequencyData(data);
    const bars = 64;
    const step = Math.floor(data.length / bars);
    const barW = w / bars;
    ctx2d.fillStyle = getStation(currentStationId).color;
    for (let i = 0; i < bars; i++) {
      const v = data[i * step] / 255;
      const barH = v * h;
      ctx2d.fillRect(i * barW, h - barH, barW - 2, barH);
    }
  }
  frame();
}

playBtn.addEventListener('click', () => {
  if (!playing) start();
});
stopBtn.addEventListener('click', stop);
duckBtn.addEventListener('click', playStationId);

renderStationButtons();
drawViz();

// Expose a tiny hook for the headless browser test (test/browser.mjs).
window.__airwavesDemo = {
  isPlaying: () => playing,
  getStationId: () => currentStationId,
  getAudioState: () => (audioCtx ? audioCtx.state : 'none'),
  start,
  stop,
  selectStation,
  playStationId,
};
