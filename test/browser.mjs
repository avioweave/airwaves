// npm run test:browser -- [URL] [screenshot-dir]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { STATIONS, totalDurationSeconds } from '../src/index.js';

const base = process.argv[2] || 'https://avioweave.github.io/airwaves/';
const shots = process.argv[3];
if (shots) mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ channel: 'chromium' });
try {
  console.log(`Chromium ${browser.version()} — ${base}`);
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => errors.push(`Failed request ${r.url()}`));
  page.on('response', r => {
    if (r.status() >= 400 || r.headers()['content-type']?.startsWith('audio/')) errors.push(r.url());
  });
  page.on('request', r => {
    if (r.resourceType() === 'media' || /\.(mp3|wav|ogg|m4a|flac|aac)(?:[?#]|$)/i.test(r.url())) errors.push(r.url());
  });

  // Observe the real Web Audio graph. No fake clock, oscillator or FFT data.
  await page.addInitScript(() => {
    window.activeSources = new Set();
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...args) {
      if (this instanceof OscillatorNode) {
        activeSources.add(this);
        this.addEventListener('ended', () => activeSources.delete(this));
      }
      if (destination instanceof AudioDestinationNode) window.meter = this;
      if (this instanceof BiquadFilterNode) window.bed = destination.gain;
      return connect.call(this, destination, ...args);
    };
    window.peak = () => {
      const samples = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      return Math.max(...samples.map(Math.abs));
    };
    window.bars = color => {
      const canvas = document.querySelector('#viz');
      const ctx = canvas.getContext('2d');
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (!pixels[i + 3]) continue;
        const rgb = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
        if (!color || rgb === parseInt(color.slice(1), 16)) count++;
      }
      return count;
    };
  });

  const play = page.locator('#playBtn');
  const seek = page.locator('#seek');
  const volume = page.locator('#volume');
  const id = page.locator('#duckBtn');
  const phrase = page.locator('#now-phrase');
  const stations = page.locator('.station-btn');
  const audible = () => page.waitForFunction(() => meter.context.state === 'running' && peak() > 0.015);
  async function silent() {
    // Drain the analyser window, then sample over multiple scheduling ticks.
    await page.waitForTimeout(160);
    const maximum = await page.evaluate(async () => {
      let max = 0;
      for (let i = 0; i < 12; i++) {
        max = Math.max(max, peak());
        await new Promise(resolve => setTimeout(resolve, 30));
      }
      return max;
    });
    assert.ok(maximum < 0.0001, `expected silence, got peak ${maximum}`);
  }

  await page.goto(base, { waitUntil: 'networkidle' });
  assert.deepEqual(errors, []);
  assert.deepEqual(await stations.locator('strong').allTextContents(), STATIONS.map(s => s.name));
  assert.equal(await page.locator('.active').getAttribute('data-id'), STATIONS[0].id);
  assert.ok(await id.isDisabled());
  await stations.nth(2).click();
  assert.equal(await page.evaluate(() => window.__airwavesDemo.getAudioState()), 'none');
  await play.click();
  for (const index of [2, 1, 0]) {
    const station = STATIONS[index];
    await stations.nth(index).click();
    assert.equal(await page.locator('[aria-pressed=true]').getAttribute('data-id'), station.id);
    assert.equal(Number(await seek.getAttribute('max')), totalDurationSeconds(station));
    await page.waitForTimeout(220);
    await audible();
    await page.waitForFunction(color => bars(color) > 300, station.color);
    const before = await page.evaluate(color => bars(color), station.color);
    await page.waitForFunction(({ color, before }) => bars(color) > 300 && bars(color) !== before,
      { color: station.color, before });
    console.log('ok   audio and changing spectrum — ' + station.name);
  }
  if (shots) await page.screenshot({ path: `${shots}/playing.png` });

  await seek.fill('7.5');
  assert.equal(await phrase.textContent(), 'intro');
  await page.waitForFunction(() => document.querySelector('#now-phrase').textContent === 'verse');
  assert.ok(Number(await seek.inputValue()) >= 8.13);
  await play.click();
  const paused = await seek.inputValue();
  await silent();
  assert.equal(await seek.inputValue(), paused);
  assert.equal(await page.evaluate(() => bars()), 0);
  assert.ok(await id.isDisabled());
  await seek.fill('26');
  assert.equal(await phrase.textContent(), 'hook');
  await silent();
  await play.click();
  await audible();
  await page.waitForFunction(() => document.querySelector('#seek').valueAsNumber > 26.1);
  await seek.fill('80.75');
  assert.equal(await phrase.textContent(), 'outro');
  await page.waitForFunction(() => document.querySelector('#seek').valueAsNumber < 1);
  assert.equal(await phrase.textContent(), 'intro');
  await audible();
  console.log('ok   play, pause, seek, resume, phrase transitions and loop wrap');

  await id.click();
  await page.waitForFunction(() => Math.abs(bed.value - 0.12) < 0.001);
  await page.waitForFunction(() => peak() > 0.05); // ID above the ducked music
  assert.ok(await id.isDisabled());
  await volume.press('Home');
  await silent();
  await volume.press('End');
  await audible();
  await page.waitForFunction(() => bed.value === 1 && !document.querySelector('#duckBtn').disabled);
  console.log('ok   Station ID, music duck and recovery, volume including ID');

  await id.click();
  await page.waitForFunction(() => bed.value < 0.2);
  await page.evaluate(() => { window.previousSources = [...activeSources]; });
  await stations.nth(1).click();
  await page.waitForTimeout(150);
  assert.ok(await page.evaluate(() => previousSources.every(source => !activeSources.has(source))),
    'retuning must end old audio, including pending ID tones');
  assert.equal(await page.evaluate(() => bed.value), 1);
  assert.equal(await volume.inputValue(), '100');
  await audible();
  await id.click();
  await page.waitForFunction(() => bed.value < 0.2);
  await seek.fill('35');
  assert.equal(await phrase.textContent(), 'hook');
  assert.equal(await page.evaluate(() => bed.value), 1);
  await id.click();
  await page.waitForFunction(() => bed.value < 0.2);
  await page.click('#stopBtn');
  await silent();
  assert.equal(await page.evaluate(() => activeSources.size), 0);
  assert.equal(await seek.inputValue(), '0');
  assert.equal(await phrase.textContent(), '—');
  assert.equal(await page.evaluate(() => bars()), 0);
  assert.equal(await page.evaluate(() => bed.value), 1);
  if (shots) await page.screenshot({ path: `${shots}/stopped.png` });
  console.log('ok   station change, seek and stop during ID, silence and canvas reset');

  await page.setViewportSize({ width: 320, height: 700 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('ok   narrow layout, no page/console errors, failed requests or audio downloads');
} finally {
  await browser.close();
}
