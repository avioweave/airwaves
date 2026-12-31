# AvioWeave Airwaves

<img src="icon.svg" width="72" height="72" alt="icon" align="right">


Music radio stations for the sim — the "what's playing" layer, separate from
[Radio Chatter](https://github.com/avioweave/radio-chatter) (air traffic voice) and
[Weather](https://github.com/avioweave/weather) (weather broadcasts). Part of the
[AvioWeave](https://github.com/avioweave) family.

## Vision
First station concepts: an 80s hits station, a hold/lounge-jazz station, and an aerobics/workout station —
each with a distinct look-and-feel and music that actually fits the format.

The point isn't just playback: tools to divide a track into phrases (intro, verse, hook, outro) and to
duck/interrupt the instrumental for a DJ voice-over or a station ID, the way real radio actually works.
The more of that logic is visible and reusable — not just a hardcoded playlist — the more useful this
becomes beyond AvioWeave itself (any sim or game wanting believable in-world radio).

Needs real music content with clear licensing (royalty-free catalogs, CC-licensed tracks, or originals) before
anything ships publicly — flag this before adding real audio files.

## Demo

**[Live demo →](https://avioweave.github.io/airwaves/)** — a working Web Audio API player covering the
three station formats above, a live frequency visualizer, and a "Station ID" button that ducks the music
bed for a DJ voice-over instead of cutting it dead, demonstrating the phrase (intro/verse/hook/outro) and
duck/interrupt mechanics this repo is really about.

Source: `src/` is the small Node-testable library (station catalog, phrase scheduling math, duck envelope
math); `docs/` is the GitHub Pages demo, which vendors flat copies of those same modules (`docs/vendor/`)
so the published site has no cross-boundary imports. Tests: `npm test` (pure logic, 20 cases) and
`npm run test:browser` (headless Playwright against the live demo page, 11 checks: station switching,
playback, the visualizer, duck/station-ID, no network audio requests).

### Audio provenance

**Every sound in the demo is synthesized live** by the Web Audio API — oscillators (sine/square/sawtooth
per station format) and a low-pass filter, scheduled note-by-note from the phrase/scale data in
`src/stations.js` and `src/synth.js`. The "DJ voice-over" heard under the Station ID button is a short
synthesized tone blip sequence, explicitly placeholder, not a speech recording.

No audio *files* (sampled, recorded, or third-party) are loaded, fetched, or shipped anywhere in this
repo — checked by `test/public-files.test.mjs`, which fails the suite if any `.mp3/.wav/.ogg/.m4a/.flac`
file or `decodeAudioData` call ever gets added. This keeps the "needs real music content with clear
licensing" line above true going forward: nothing here claims to be anyone's real recording, because
nothing here is a recording at all. When real royalty-free/CC/original tracks are sourced for a given
station, their own license and attribution belong in a new `AUDIO_LICENSE_NOTES.md` in this repo —
checked against the source's *own* license text, not inherited from another AvioWeave repo's claims.
