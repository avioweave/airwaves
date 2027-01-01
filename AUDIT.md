# Airwaves demo audit

On 2027-01-01 I opened the [GitHub Pages demo](https://avioweave.github.io/airwaves/)
at `4f1868d` in headless Chromium 159. The served HTML matched the checkout. I used
the real controls, sampled the Web Audio output with an analyser and inspected
canvas pixels and screenshots. There were no page exceptions or console errors.
The page and scripts loaded successfully. No audio files were requested.

## Findings and fixes

| Area | Observed at `4f1868d` | Change |
| --- | --- | --- |
| Transport | Play produced audio on all three stations. Only Play, Stop and Station ID were present. | Added pause/resume, loop seek, elapsed and total time, and master volume for music and ID. |
| Stop and retune | Stop cleared the screen, but ID audio still measured about 0.22 peak in the following second. Queued tones and gain automation survived station changes. | Cancel all scheduled oscillators and reset the music gain on transport changes. Prevent overlapping IDs. |
| Phrase timing | Night Drive 88 still showed intro at 8.91 s. The verse starts at 8.14 s. The label updated only once per loop. | Read the playhead from the audio clock, independently of the lookahead scheduler. |
| Spectrum | The canvas kept drawing across switches, but sampled only every eighth frequency bin. A lounge frame showed just one bar. | Group all bins into 64 bands with finer bass resolution. Stop drawing and clear the canvas when idle. |
| Ducking library | Short ramps could extend beyond the duck event. A zero sampling step could hang the caller. | Fit both ramps inside the event and reject nonpositive or nonfinite steps. |
| Docs and assets | The page mentioned filtered noise and implied speech. The favicon came from the organization site. The README described a live browser run, but the test defaulted to localhost and mocked Web Audio. | Identify the synthesized tones, serve the project icon, refresh screenshots and run the browser suite against the live URL by default. |

## Station variety and remaining assets

There are **three stations in three intended formats**, each with a single
deterministic loop. The original loops varied in pitch, tempo, waveform, filtering
and phrase length, but all picked one note per beat from six pitches. Switching
stations changed the sound more than the rhythm.

The demo now gives Night Drive 88 a syncopated pattern, Hold Pattern Lounge
longer swung notes and Pulse Aerobics a regular bass pulse with offbeat stabs.
All three have a bass part and octave accents in the hook. Loop lengths remain
81.36, 80 and 61.71 seconds respectively. Each repeats exactly. There is no
track rotation or genre catalog behind the station labels.

A full radio service still needs multiple cleared recordings per format and
station-specific spoken IDs if voice is desired. No such assets or permissions
were supplied. The six ID tones are the same on every station. Before adding
recordings, document their sources, usage and redistribution rights, and credits
in `AUDIO_LICENSE_NOTES.md`. No recordings were added in this audit.

## Verification

The original 20 Node tests and 11 browser checks passed, including the mocked
visualizer check that counted the background as signal. The replacement browser
suite uses native audio and requires changing pixels in the station color.
It checks pause and stop for silence, seeks across phrases and the loop boundary,
tests volume during an ID, and checks gain recovery and switching during an ID.
See the [README](README.md#development) for local and live commands.

Headless sample measurements establish signal and timing in Chromium. They do
not establish speaker quality, genre authenticity or licensing.
