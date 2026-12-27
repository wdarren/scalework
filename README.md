# Scalework

**Guitar Scales Visualization and Comparison**

[繁體中文](README.zh-TW.md) · [Release notes](CHANGELOG.md)

Scalework is a browser-based guitar practice tool. Compare two scales on the fretboard, find chords that fit, and hear what changes over the same backing chord.

## Try it with A Dorian and A Aeolian

1. Choose **Scale vs scale**. Set A to **A Dorian** and B to **A Aeolian (Natural Minor)**.
2. Look at the sixth degree in the table. Dorian has **F♯** and Aeolian has **F**. The other six notes match.
3. Select **Ambient Pad** and **Backing only**. Over the shared Am7 chord, play E–F♯–G–E and then E–F–G–E.
4. Switch to **Full Groove** for bass and drums while the beat continues. Use **Play A**, **Play B** or **Alternate** to hear the scales.

The interface starts in Traditional Chinese. Choose **EN** in the toolbar to switch to English.

## Practice modes

| Mode | What to try |
| --- | --- |
| Single scale | Explore a scale, change position and play along with its tonic chord. |
| Scale vs scale | Overlay the notes, show separate fretboards or isolate the differences. |
| Scale → Chord | Choose an available chord from the scale and highlight its chord tones. |
| Chord → Scale | Find scales with the same root that contain every note of a chord. |

Tap a fret to hear the pitch. Tap a note in the table to locate it on the neck. Adjust tuning, fret range and handedness, or export a PNG for practice.

**Backing only** loops without a lead line. **Ambient Pad** sustains the harmony. **Full Groove** adds bass and drums. BPM controls the quarter-note pulse. To hear a tempo change with the sustained pad, enable the click or play a scale.

Under **Advanced**, choose a shared, individual or custom chord where available, change the melody tone, set the count-in or change the loop gap. If no shared chord is available, select **Custom** to hold a chord of your choice. Press **Space** to play or stop and **Esc** to stop or leave the focused fretboard.

## Run locally

No build, package installation or server-side API is required. From the repository root, serve the static files over HTTP so the browser can load modules and audio.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [Scalework locally](http://127.0.0.1:8080/). For static hosting, publish the **contents of `dist/`** together, including `players.wav`. Serve JavaScript modules with a JavaScript MIME type. The app uses relative URLs and works under a subdirectory.

## Verify a change

With Node.js 22 or later, run `npm test`. No third-party packages are required. Tests cover release files, harmony, fingering, timing, live switching and the sample loop boundary.

For browser checks, run the following command from the repository root.

```sh
python3 -m http.server 8081 --bind 127.0.0.1
```

- [Layout](http://127.0.0.1:8081/test/layout.html) shows the phone and tablet layouts.
- [Melody timing](http://127.0.0.1:8081/test/audio-test.html) renders notes and measures the onset intervals.
- [Backing audio](http://127.0.0.1:8081/test/bed-test.html) renders the accompaniment at 44.1 and 48 kHz, including changes and silence when disabled.

## Files and local data

- `dist/index.html`, `dist/scale.css` and `dist/app.js` implement the interface.
- `dist/music.js` handles scales, chords, positions and phrases.
- `dist/sound.js` and `dist/backing.js` schedule the melody, click and accompaniment.
- `dist/players.wav` holds the pad, bass and drum samples in a single PCM audio file.

Audio is generated in the browser. Settings stay in local storage. Existing ScaleLab v0.4 or v0.3 settings are imported when available on the same browser and origin. Settings do not transfer across domains.

## License

[MIT](LICENSE) · Copyright © 2026 Darren Wang
<!-- Cloudflare deployment check after reconnecting GitHub. -->
