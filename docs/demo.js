// Synthesized demo only. See README "Audio provenance".
import { STATIONS, getStation } from './vendor/stations.js';
import { buildLoopNotes, buildPhrasePlan, totalDurationSeconds } from './vendor/synth.js';
import { duckGainAt } from './vendor/ducking.js';

const stationsEl = document.getElementById('stations');
const playBtn = document.getElementById('playBtn');
const stopBtn = document.getElementById('stopBtn');
const duckBtn = document.getElementById('duckBtn');
const seek = document.getElementById('seek');
const elapsed = document.getElementById('elapsed');
const durationEl = document.getElementById('duration');
const volume = document.getElementById('volume');
const level = document.getElementById('level');
const nowPhraseEl = document.getElementById('now-phrase');
const logEl = document.getElementById('log');
const canvas = document.getElementById('viz');
const ctx2d = canvas.getContext('2d');

let audioCtx, filter, music, output, analyser, spectrum;
const sources = new Set();
let station, plan, notes, length;
let playing = false;
let position = 0; // seconds within the loop at the last transport change
let startedAt, loopStart, nextNote;
let timer, frameId;
let idEndsAt = 0;

function log(msg) {
  const line = document.createElement('div');
  line.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
  logEl.prepend(line);
  while (logEl.childElementCount > 40) logEl.lastChild.remove();
}

function ensureAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  music = audioCtx.createGain();
  output = audioCtx.createGain();
  output.gain.value = volume.valueAsNumber / 100;
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.72;
  spectrum = new Uint8Array(analyser.frequencyBinCount);
  music.connect(output);
  output.connect(analyser);
  analyser.connect(audioCtx.destination);
}

function clock(seconds) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function currentPosition() {
  if (!playing) return position;
  return (position + Math.max(0, audioCtx.currentTime - startedAt)) % length;
}

function updateProgress() {
  const time = currentPosition();
  seek.value = time;
  const phrase = plan.findLast(p => p.startSeconds <= time);
  const label = playing || time > 0 ? phrase.type : '—';
  const timestamp = clock(time);
  if (elapsed.textContent !== timestamp || nowPhraseEl.textContent !== label) {
    nowPhraseEl.textContent = label;
    elapsed.textContent = timestamp;
  }
  const valueText = `${timestamp} of ${durationEl.textContent}, ${phrase.type}`;
  if (seek.getAttribute('aria-valuetext') !== valueText) seek.setAttribute('aria-valuetext', valueText);
  const disabled = !playing || audioCtx.currentTime < idEndsAt;
  if (duckBtn.disabled !== disabled) duckBtn.disabled = disabled;
}

function selectStation(id) {
  if (station?.id === id) return;
  const resume = playing;
  station = getStation(id);
  silence();
  plan = buildPhrasePlan(station);
  notes = buildLoopNotes(station);
  length = totalDurationSeconds(station);
  position = 0;
  seek.max = length;
  durationEl.textContent = clock(length);
  document.documentElement.style.setProperty('--accent', station.color);
  for (const btn of stationsEl.children) {
    const active = btn.dataset.id === id;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active);
  }
  updateProgress();
  if (resume) start();
  log(`Tuned to ${station.name} (${station.format})`);
}

function tone(waveform, frequency, peak, start, end, destination) {
  const osc = audioCtx.createOscillator();
  osc.type = waveform;
  osc.frequency.value = frequency;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(peak, start + Math.min(0.03, (end - start) / 3));
  gain.gain.linearRampToValueAtTime(0, end);
  osc.connect(gain);
  gain.connect(destination);
  sources.add(osc);
  osc.onended = () => sources.delete(osc);
  osc.start(start);
  osc.stop(end);
}

// Schedule ahead on the audio clock. The displayed playhead never reads this
// cursor, which can already be in the next phrase or even the next loop.
function schedule() {
  const now = audioCtx.currentTime;
  if (now >= loopStart + length) {
    loopStart += Math.floor((now - loopStart) / length) * length;
    nextNote = 0;
  }
  while (loopStart + notes[nextNote].startSeconds < now + 0.35) {
    const note = notes[nextNote++];
    const onset = loopStart + note.startSeconds;
    const end = onset + note.durationSeconds;
    // Resume the remaining portion of a sounding note on a mid-beat seek.
    const start = Math.max(onset, startedAt, now);
    if (end > start) {
      const remaining = (end - start) / note.durationSeconds;
      tone(note.waveform, note.frequency, note.peak * remaining, start, end, filter);
    }
    if (nextNote === notes.length) {
      nextNote = 0;
      loopStart += length;
    }
  }
}

function start() {
  if (playing) return;
  ensureAudio();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = station.filterHz;
  filter.connect(music);
  playing = true;
  startedAt = audioCtx.currentTime + 0.02;
  loopStart = startedAt - position;
  nextNote = 0;
  playBtn.textContent = 'Ⅱ Pause';
  schedule();
  timer = setInterval(schedule, 80);
  drawViz();
}

function silence() {
  playing = false;
  clearInterval(timer);
  cancelAnimationFrame(frameId);
  for (const osc of sources) osc.stop();
  sources.clear();
  filter?.disconnect();
  if (music) {
    music.gain.cancelScheduledValues(0);
    music.gain.value = 1;
  }
  idEndsAt = 0;
  playBtn.textContent = '▶ Play';
  ctx2d.clearRect(0, 0, canvas.width, canvas.height);
}

function stop() {
  silence();
  position = 0;
  updateProgress();
  log('Stopped');
}

function playStationId() {
  if (!playing || duckBtn.disabled) return;
  const start = audioCtx.currentTime;
  const duration = 2.2;
  const ramp = 0.3;
  const floor = 0.12;
  idEndsAt = start + duration;
  duckBtn.disabled = true;
  const gain = music.gain;
  gain.setValueAtTime(1, start);
  for (const time of [start + ramp, idEndsAt - ramp, idEndsAt]) {
    gain.linearRampToValueAtTime(duckGainAt(time, start, duration, floor, ramp), time);
  }

  // Route the ID around the duck, through the same user volume control.
  const blips = [660, 880, 990, 1320, 990, 880];
  const step = (duration - 2 * ramp) / blips.length;
  blips.forEach((frequency, i) => {
    const t = start + ramp + i * step;
    tone('square', frequency, 0.12, t, t + step * 0.9, output);
  });
  log(`Station ID (${station.name}) — music at ${Math.round(floor * 100)}%`);
}

function drawViz() {
  updateProgress();
  analyser.getByteFrequencyData(spectrum);
  const bars = 64;
  const width = canvas.width / bars;
  ctx2d.clearRect(0, 0, canvas.width, canvas.height);
  ctx2d.fillStyle = station.color;
  // Cover every FFT bin. Narrow bands at the bass end keep low notes visible.
  let bin = 0;
  for (let i = 1; i <= bars; i++) {
    const end = i + Math.round((spectrum.length - bars) * (i / bars) ** 2);
    let peak = 0;
    while (bin < end) peak = Math.max(peak, spectrum[bin++]);
    const height = canvas.height * peak / 255;
    ctx2d.fillRect((i - 1) * width, canvas.height - height, width - 2, height);
  }
  frameId = requestAnimationFrame(drawViz);
}

playBtn.addEventListener('click', () => {
  if (playing) {
    position = currentPosition();
    silence();
    updateProgress();
    log('Paused');
  } else {
    start();
    log(`Playing ${station.name}`);
  }
});
stopBtn.addEventListener('click', stop);
duckBtn.addEventListener('click', playStationId);
seek.addEventListener('input', () => {
  const resume = playing;
  silence();
  position = seek.valueAsNumber;
  if (resume) start();
  else updateProgress();
});
volume.addEventListener('input', () => {
  level.textContent = volume.value + '%';
  if (output) output.gain.setTargetAtTime(volume.valueAsNumber / 100, audioCtx.currentTime, 0.01);
});

for (const s of STATIONS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.id = s.id;
  btn.className = 'station-btn';
  const strong = document.createElement('strong');
  strong.textContent = s.name;
  const small = document.createElement('small');
  small.textContent = `${s.format} · ${s.bpm} bpm`;
  btn.append(strong, small);
  btn.addEventListener('click', () => selectStation(s.id));
  stationsEl.appendChild(btn);
}
selectStation(STATIONS[0].id);

window.__airwavesDemo = {
  isPlaying: () => playing,
  getStationId: () => station.id,
  getAudioState: () => (audioCtx ? audioCtx.state : 'none'),
  start, stop, selectStation, playStationId,
};
