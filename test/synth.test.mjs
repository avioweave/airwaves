import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, getStation } from '../src/stations.js';
import {
  secondsPerBeat,
  buildPhrasePlan,
  buildLoopNotes,
  totalDurationSeconds,
  noteSequence,
  phraseGainHint,
} from '../src/synth.js';

test('secondsPerBeat matches tempo math', () => {
  assert.equal(secondsPerBeat(120), 0.5);
  assert.equal(secondsPerBeat(60), 1);
});

test('buildPhrasePlan lays out phrases back-to-back with no gaps or overlaps', () => {
  for (const station of STATIONS) {
    const plan = buildPhrasePlan(station);
    assert.equal(plan.length, station.phrases.length);
    let expectedStart = 0;
    for (let i = 0; i < plan.length; i++) {
      assert.equal(plan[i].type, station.phrases[i].type);
      assert.ok(Math.abs(plan[i].startSeconds - expectedStart) < 1e-9);
      expectedStart += plan[i].durationSeconds;
    }
  }
});

test('totalDurationSeconds equals the sum of every phrase duration', () => {
  for (const station of STATIONS) {
    const plan = buildPhrasePlan(station);
    const sum = plan.reduce((acc, p) => acc + p.durationSeconds, 0);
    assert.ok(Math.abs(totalDurationSeconds(station) - sum) < 1e-9);
    assert.ok(totalDurationSeconds(station) > 0);
  }
});

test('noteSequence is deterministic and stays inside the station scale', () => {
  const station = getStation('eighties');
  const a = noteSequence(station, 1);
  const b = noteSequence(station, 1);
  assert.deepEqual(a, b, 'same station + phrase index must repeat exactly');
  for (const freq of a) {
    assert.ok(station.scale.includes(freq));
  }
  const other = noteSequence(station, 2);
  assert.notDeepEqual(a, other, 'different phrases should not melodize identically');
});

test('noteSequence throws for an out-of-range phrase index', () => {
  const station = getStation('lounge');
  assert.throws(() => noteSequence(station, 999));
});

test('phraseGainHint brightens hooks over intro/outro', () => {
  assert.ok(phraseGainHint('hook') > phraseGainHint('verse'));
  assert.ok(phraseGainHint('verse') > phraseGainHint('intro'));
  assert.equal(phraseGainHint('outro'), phraseGainHint('intro'));
});

test('loop notes are ordered, deterministic and bounded by their station loop', () => {
  for (const station of STATIONS) {
    const notes = buildLoopNotes(station);
    const length = totalDurationSeconds(station);
    assert.deepEqual(notes, buildLoopNotes(station));
    assert.equal(notes[0].startSeconds, 0);
    for (const [index, note] of notes.entries()) {
      if (index) assert.ok(notes[index - 1].startSeconds <= note.startSeconds);
      assert.ok(note.durationSeconds > 0 && note.startSeconds + note.durationSeconds <= length);
      assert.ok(note.frequency > 0 && note.peak > 0 && note.peak < 1);
    }
  }
});

test('stations have distinct rhythms even after removing pitch and tempo', () => {
  const rhythms = STATIONS.map(station => {
    const beat = secondsPerBeat(station.bpm);
    const notes = buildLoopNotes(station).filter(n => n.startSeconds < 4 * beat);
    assert.ok(notes.some(n => n.waveform === 'triangle'), 'bass');
    assert.ok(notes.some(n => n.waveform === station.waveform), 'lead');
    return notes.map(n => (n.startSeconds / beat).toFixed(3)).join(',');
  });
  assert.equal(new Set(rhythms).size, STATIONS.length);
});

test('octave accents are confined to hooks', () => {
  for (const station of STATIONS) {
    const notes = buildLoopNotes(station);
    for (const phrase of buildPhrasePlan(station)) {
      const doubled = notes.some(n => n.startSeconds >= phrase.startSeconds &&
        n.startSeconds < phrase.startSeconds + phrase.durationSeconds - 1e-8 &&
        n.frequency > Math.max(...station.scale));
      assert.equal(doubled, phrase.type === 'hook');
    }
  }
});
