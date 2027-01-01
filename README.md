# AvioWeave Airwaves

<img src="icon.svg" width="72" height="72" alt="Airwaves" align="right">

Airwaves provides music radio for the [AvioWeave](https://github.com/avioweave) sim.
[Radio Chatter](https://github.com/avioweave/radio-chatter) handles air traffic voice
and [Weather](https://github.com/avioweave/weather) handles weather broadcasts.

## Demo

[Open the live player](https://avioweave.github.io/airwaves/). Each station plays one
repeating, synthesized loop. The format names describe the intended programming.
There are no recorded hits, playlists or spoken announcements.

| Station | Format | BPM | Loop | What you'll hear |
| --- | --- | ---: | ---: | --- |
| Night Drive 88 | 80s Hits | 118 | 81.36 s | Syncopated sawtooth lead and bass |
| Hold Pattern Lounge | Hold / Lounge Jazz | 84 | 80 s | Sustained sine tones with swung entries |
| Pulse Aerobics | Aerobics / Workout | 140 | 61.71 s | Short offbeat square tones over a steady bass pulse |

- **Play** switches to **Pause** during playback. Play resumes from the paused position. **Stop** returns to the start.
- Drag the **seek slider** to move within the loop, even while paused. The label tracks intro, verse, hook and outro. Playback wraps to the intro.
- **Volume** controls both music and ID tones. Changing stations keeps the volume and cues the new intro. If playback was running, it continues on the new station.
- **Station ID** plays six tones while the music dips to 12% of its usual gain and recovers. The effect lasts 2.2 seconds. It is available during playback, once per effect. Pausing, stopping, seeking or retuning cancels it.
- The **frequency spectrum** shows the mixed output in the selected station's color. It clears on pause or stop.

## Audio provenance

Web Audio oscillators generate all sounds in the browser. The music passes through
a low-pass filter. The ID tones stand in for a future DJ voice-over. No audio files
are included or downloaded. The station scales, rhythms and deterministic note
generator are in [stations.js](src/stations.js) and [synth.js](src/synth.js).

Before adding recordings, verify the rights to use and redistribute each track or
voice clip. Record the source, license terms and required attribution in
`AUDIO_LICENSE_NOTES.md` and update the audio asset tests as part of that review.
See [AUDIT.md](AUDIT.md) for the live findings and remaining content needs.

## Development

The reusable library in `src/` exports the catalog, phrase plans, loop notes and
ducking math. GitHub Pages serves `docs/` directly. After editing library modules
used by the demo, run `cp src/{stations,synth,ducking}.js docs/vendor/` in Bash.
The tests check that the copies match.

Use Node.js 20 or later for the browser suite. Run the following from the repo root.

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

The browser command defaults to the live demo. It uses headless Chromium with
native Web Audio and checks output samples, timing, controls, canvas pixels,
errors and network requests. For local changes, serve the Pages directory with
`python3 -m http.server 8000 --directory docs` and run the following in another
terminal. Omit the final argument to skip saving screenshots.

```sh
npm run test:browser -- http://127.0.0.1:8000/ docs/screenshots
```
