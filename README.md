# Guitar Study

A free practice companion for people starting guitar. It gives you a 15-minute routine, nine short modules and a journal, and it runs in the browser with no account.

**[Start practicing](https://pedrosatin.github.io/guitar-study/)**. The interface is in Brazilian Portuguese.

<img src=".github/readme/home.png" alt="Home panel with the 15-minute routine and the daily goal">

- **Know what to do today.** The home panel suggests a 15-minute routine and tracks your daily goal.
- **Tune and keep time with the microphone.** The tuner checks one string at a time, and rhythm training measures your speed and consistency.
- **Watch your own hands.** The practice mirror uses the camera, if you want it, to review chord changes.
- **Turn a recording into tablature.** An experimental module transcribes up to 30 seconds and exports TXT or MIDI.
- **Your practice stays with you.** Audio and video are processed on the device, and the journal lives in this browser.

> [!NOTE]
> The tuner, camera and transcription are study aids and can be wrong. They do not judge posture, finger pressure or whether a chord is correct. Clearing the site's data erases your progress.

## Modules

| Page | What to do |
| --- | --- |
| [My study](https://pedrosatin.github.io/guitar-study/) | Set a daily goal, pick a module, and check/export the journal |
| [Fundamentals](https://pedrosatin.github.io/guitar-study/poc/m1-theory-foundation/) | Follow the first lesson, play an open string and the first fret, check your practice, and answer five questions |
| [Chords and changes](https://pedrosatin.github.io/guitar-study/poc/m2-chords-diagram/) | Form Em and Am, check the strings, switch without a clock, then try a one-minute drill |
| [Chord sheets and metronome](https://pedrosatin.github.io/guitar-study/poc/m3-chordpro-player/) | Count clicks, play Em, and switch between Em/Am with lead-in, pause, and self-assessment |
| [Tuner](https://pedrosatin.github.io/guitar-study/poc/m4-pitch-detect/) | Identify strings and tuning pegs, adjust one string at a time, and follow the six checks |
| [Practice mirror](https://pedrosatin.github.io/guitar-study/poc/m5-mediapipe-mirror/) | Watch five Em/Am switches, check the strings, and review your practice with an optional camera |
| [Fretboard map](https://pedrosatin.github.io/guitar-study/poc/m6-fretdetection-marks/) | Count frets in the diagram, check five positions, and mark references with an optional camera |
| [Rhythm training](https://pedrosatin.github.io/guitar-study/poc/m7-onset-rhythm/) | Practice for 30 seconds with a lead-in, then check speed and consistency by taps or microphone |
| [Study plan](https://pedrosatin.github.io/guitar-study/poc/m8-lesson-curator/) | Organize 5, 10, or 20-minute sessions, resume lessons, and note what to repeat |
| [Audio to tablature](https://pedrosatin.github.io/guitar-study/poc/m9-audio-tabs/) | Open or record audio, transcribe up to 30 seconds, review note positions, and export TXT/MIDI |

Start with Fundamentals and the Study plan. Use the tuner before playing, and practice changes at a tempo where you can keep the sound clean.

<details>
<summary>What is saved, what is exported and what the camera downloads</summary>

The journal records minutes you enter and your notes. Completing the full 60-second drill in Chords and changes adds a minute automatically when you save the result, so avoid logging that same minute again in the form at the bottom of the page.

Data stays in this browser's and this origin's local storage. Clearing site data erases progress. The panel exports goal and journal data as JSON; quiz results, Fundamentals self-assessments, chord-change records, and lesson completion have their own storage and are not included in that export. There is no cross-device sync or import.

Audio and video are processed on-device. The camera only opens on the student's action. Hand landmarks use MediaPipe Vision Tasks (Apache-2.0), served from the site itself, with the `.task` hand model downloaded from Google on demand. If the download fails, the mirror and manual marking still work.

</details>

<details>
<summary>Known limits of each module</summary>

- Reference sounds are synthesized.
- The tuner analyzes a single isolated note. Chords, noise, and harmonics can produce wrong readings.
- Rhythm training estimates tempo and consistency from volume spikes. It does not measure exact sync with a recording.
- Chord sheets use a fixed duration per chord for exercises, without inferring the song's actual rhythm.
- Camera and marking are experimental visual references. They do not assess posture, finger pressure, string played, or chord correctness.
- Clean sound and exercise completion rely on self-assessment.
- Tests with simulated media don't prove accuracy with a real instrument.

</details>

## Run it locally

With Python 3 and npm installed:

```sh
git clone https://github.com/pedrosatin/guitar-study.git
cd guitar-study
npm run dev
```

The site opens at http://127.0.0.1:4173/.

<details>
<summary>Why a plain static server is not enough</summary>

Or directly: `python3 scripts/package-site.py --serve`. This generates `shared/catalog.js` and the home cards from `shared/catalog.json`, then serves the site at http://127.0.0.1:4173/.

A plain static server (`python3 -m http.server`) on the repo root no longer works: it would deliver the `{{module-cards}}` placeholder and 404 on `shared/catalog.js`. The single source for module titles, tags and card descriptions is `shared/catalog.json`; edit it there; `index.html` and `catalog.js` are generated. Don't open the HTML files directly via `file://`: the JavaScript modules and media access need a server. Microphone and camera only work on localhost or HTTPS, after explicit permission.

</details>

<details>
<summary>Tests</summary>

Use Node.js 20 or later and npm for the test tooling. The app itself runs on the files already included in the repo. The transcriber has a generated JavaScript bundle and a local model.

```sh
npm ci
npm test
# With the server running in another terminal and Chromium installed:
npm run test:browser
npm run test:a11y
npm run test:transcriber
# Optional, Linux/X11 graphical session with xdotool:
npm run test:zoom
```

Browser tests use `/usr/bin/chromium`. Set `CHROMIUM_PATH` for a different path, or `TEST_BASE_URL` for a different server. Screenshots are saved to `test-results/`.

</details>

<details>
<summary>Project structure and how to contribute code</summary>

- `index.html`: the panel, goal, and practice history.
- `poc/`: nine independent modules, each with its own HTML, styles, scripts, and assets.
- `shared/`: module catalog, navigation, journal, storage, camera, and common styles.
- `tests/`: logic, audio, and browser integration tests.

`shared/study.css` holds the shared styles. Colors, typography, and spacing live in `shared/tokens.css`. Exercise-specific styles stay in each module's own directory.

Navigation is assembled by `shared/shell.js` from `shared/catalog.js`, which is generated from `shared/catalog.json`, the single source for module titles, tasks, and home cards. The journal uses `shared/progress.js`; modules may keep their own exercise state. Preserve storage keys when changing the data format, or implement a migration.

To contribute, create a branch, implement the change, and run the affected tests. Changes to shared components should pass `npm test` and `npm run test:browser`. Use `npm run test:visual` to check the flow between pages on desktop and emulated mobile.

Tests use disposable browser profiles. Audio and camera are exercised with synthetic data; accuracy with a real instrument and clarity of the instructions still need validation with real people.

</details>

<details>
<summary>Deployment to GitHub Pages</summary>

Available at https://pedrosatin.github.io/guitar-study/.

GitHub Actions publishes automatically on every push to `main`. You can also run the "Deploy GitHub Pages" workflow manually. The repository is public; the deployed site and its runtime files are public as well.

The `python3 scripts/package-site.py` script prepares `_site/` with only the tracked application files, from `index.html`, `shared/`, and `poc/`, plus the pinned `@mediapipe/tasks-vision` runtime files installed via `npm ci --ignore-scripts`. It also generates `shared/catalog.js` and fills the `{{module-cards}}` marker in `index.html` from `shared/catalog.json`; `npm run dev` does the same on the fly, so a plain static server over the repository root is not enough. There's no backend or database on the server. To add new assets, commit them to Git and check the extensions accepted by the script. The `_site/` directory is generated and gitignored.

GitHub Pages provides HTTPS. Microphone and camera remain subject to browser permission. Progress stays in each person's browser; records made on localhost are not transferred to the published site.

</details>

<details>
<summary>Transcription engine: licenses, limits and how to rebuild it</summary>

The `poc/m9-audio-tabs/` module uses Basic Pitch 1.0.1 and TensorFlow.js 3.21.0, both under the Apache-2.0 license. `engine.js` and `model/` are served by the site itself, only when an analysis starts. Execution runs in JavaScript on the CPU inside a Web Worker, with no WebAssembly and no audio sent anywhere. Each analysis terminates the worker afterward to free the model and its tensors.

To regenerate the bundle and copy the model after engine changes:

```sh
npm ci
npm run build:transcriber
npm run test:transcriber
```

The worker's source lives in `scripts/transcription-worker.js`; the build script is `scripts/build-transcriber.cjs`. Commit the generated bundle, the model, and their licenses along with your changes. Deployment only copies these files.

Accepted files depend on the browser's codecs, up to 20 MB and 5 minutes. Analysis uses a 0.5-to-30-second slice converted to mono at 22050 Hz, with a 3-minute processing cap and cancellation support. Recording stops after 30 seconds, or when the tab is hidden or the page is closed. Audio and results are not persisted, so export before closing.

`tablature.js` suggests positions in standard tuning, avoids stacking overlapping notes on one string, and leaves unplaceable notes available for review. Conflicting manual changes are flagged. The review view lets you change string/fret and delete notes; it doesn't support inserting notes or editing pitch/duration. TXT export shows seconds without rhythmic notation; MIDI preserves detected timing without inferring measures or playing technique. Full-band audio doesn't go through instrument separation.

</details>

## Contributing

Report problems and suggest improvements at https://github.com/pedrosatin/guitar-study/issues.

Made by [@pedrosatin](https://github.com/pedrosatin). MIT, see [LICENSE](LICENSE).
