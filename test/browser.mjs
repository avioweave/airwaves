// Headless browser smoke test for the Airwaves demo (docs/index.html).
// Web Audio is mocked (jsdom/Chromium headless has no real audio hardware)
// but we still exercise the real demo.js: station switching, play/stop,
// the visualizer draw loop, and the DJ station-ID duck mechanic.
//
//   node test/browser.mjs http://127.0.0.1:PORT/ [screenshot-dir]
//
// Needs the playwright package (NODE_PATH may point at another checkout's
// node_modules, same pattern as avioweave-radio-chatter).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const base = process.argv[2] || 'http://127.0.0.1:8000/';
const shots = process.argv[3] || '';
if (shots) mkdirSync(shots, { recursive: true });

let passed = 0;
let failed = 0;
function check(name, cond, extra = '') {
  if (cond) {
    passed++;
    console.log('ok   ' + name);
  } else {
    failed++;
    console.log('FAIL ' + name + (extra ? ' :: ' + extra : ''));
  }
}

// Minimal Web Audio mock: records what the demo tries to do without real audio hardware.
const MOCKS = `
(() => {
  window.__audio = { oscillators: 0, gainNodes: 0, started: 0, ctxCreated: 0 };
  class Param {
    constructor(v = 0) { this.value = v; this._events = []; }
    setValueAtTime(v) { this.value = v; this._events.push(['set', v]); }
    linearRampToValueAtTime(v) { this.value = v; this._events.push(['ramp', v]); }
    cancelScheduledValues() { this._events.push(['cancel']); }
  }
  class Node { connect() { return this; } disconnect() {} }
  class FakeCtx {
    constructor() { window.__audio.ctxCreated++; this.state = 'running'; this.sampleRate = 48000; this.destination = new Node(); }
    get currentTime() { return performance.now() / 1000; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    createGain() { window.__audio.gainNodes++; const n = new Node(); n.gain = new Param(1); return n; }
    createBiquadFilter() { const n = new Node(); n.frequency = new Param(); n.type = 'lowpass'; return n; }
    createAnalyser() {
      const n = new Node();
      n.fftSize = 1024; n.frequencyBinCount = 512;
      n.getByteFrequencyData = (arr) => { for (let i = 0; i < arr.length; i++) arr[i] = (i * 7) % 255; };
      return n;
    }
    createOscillator() {
      window.__audio.oscillators++;
      const n = new Node();
      n.frequency = new Param(440);
      n.type = 'sine';
      n.start = () => { window.__audio.started++; };
      n.stop = () => {};
      return n;
    }
  }
  window.AudioContext = FakeCtx;
  window.webkitAudioContext = FakeCtx;
})();`;

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE ERROR', m.text()); });

  await page.addInitScript(MOCKS);
  await page.goto(base, { waitUntil: 'load' });

  check('demo hook exists', await page.evaluate(() => typeof window.__airwavesDemo === 'object'));

  const stationButtons = await page.$$('.station-btn');
  check('three station buttons rendered', stationButtons.length === 3, `got ${stationButtons.length}`);

  const initialStation = await page.evaluate(() => window.__airwavesDemo.getStationId());
  check('default station is set', typeof initialStation === 'string' && initialStation.length > 0);

  // Switch station via the real UI click, not the hook, to exercise the click handler.
  await stationButtons[2].click();
  const afterClickStation = await page.evaluate(() => window.__airwavesDemo.getStationId());
  check('clicking a station button tunes to it', afterClickStation !== initialStation);

  await page.click('#playBtn');
  await page.waitForTimeout(400);
  const playingState = await page.evaluate(() => ({
    isPlaying: window.__airwavesDemo.isPlaying(),
    audioState: window.__airwavesDemo.getAudioState(),
    oscillators: window.__audio.oscillators,
  }));
  check('play button starts playback', playingState.isPlaying === true);
  check('audio context is running', playingState.audioState === 'running');
  check('oscillators were scheduled (synthesis actually ran)', playingState.oscillators > 0, JSON.stringify(playingState));

  // Visualizer: canvas should have drawn non-background pixels while playing.
  await page.waitForTimeout(300);
  const vizDrew = await page.evaluate(() => {
    const canvas = document.getElementById('viz');
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 10 || data[i + 1] > 10 || data[i + 2] > 10) return true;
    }
    return false;
  });
  check('visualizer canvas drew bars while playing', vizDrew);

  if (shots) await page.screenshot({ path: `${shots}/playing.png` });

  // Station ID / ducking.
  const oscBefore = await page.evaluate(() => window.__audio.oscillators);
  await page.click('#duckBtn');
  await page.waitForTimeout(200);
  const oscAfter = await page.evaluate(() => window.__audio.oscillators);
  check('station-ID button schedules extra (voice-blip) oscillators', oscAfter > oscBefore, `${oscBefore} -> ${oscAfter}`);

  await page.click('#stopBtn');
  await page.waitForTimeout(100);
  const stoppedState = await page.evaluate(() => window.__airwavesDemo.isPlaying());
  check('stop button stops playback', stoppedState === false);

  check('no third-party audio file requests were made', await page.evaluate(() => {
    return performance.getEntriesByType('resource').every((r) => !/\.(mp3|wav|ogg|m4a|flac)$/i.test(r.name));
  }));

  if (shots) await page.screenshot({ path: `${shots}/stopped.png` });

  await browser.close();

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
