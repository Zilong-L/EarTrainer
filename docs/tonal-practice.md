# Ear Trainer practice guide and engineering review

The starting point is GitHub main at `0394e5c8e46947a596943c2bd95a2d245f582d69`. The local branch is `feature/tonal-practice`. No service, history migration, push or deployment is needed.

## Learn a song by ear

Start with Fill in. The whole line plays, including the hidden attack. Read the visible scale degrees, sing the phrase and touch the missing degree. Leave a gap mutes that melody attack while keeping the backing pattern and cursor. A chord can still include the same pitch class. After checking, compare the original with Your take. Switch Pop and Jazz to hear the same pitches over straight triads or swung seventh chords. The switch replays the phrase once practice has started.

Move from four notes to eight, then sixteen with syncopation. Underlines indicate eighth notes, dots extend a quarter by an eighth and a dash adds a beat. The examples are original short motifs, not excerpts or full song transcriptions. Echo hides the entire phrase. Tap keeps the rhythm alone over the backing. Bass and Chords follow the root movement and harmony, with a two-bar minimum. The same material is retained across modes at the same length. Chord answers here are diatonic roots with harmonies fixed by the style. Use Drills for inversion, altered-bass and chord-color work.

Lab lets you try a second gap, on-screen piano, note monitoring, optional Web MIDI single-note input, backing, tempo, key, fast submit, automatic advance on success and hands-free call and response. A hardware keyboard can also use digits 1–7 or Space for rhythm. The hands-free version waits for your voice or instrument, then plays the solution. It neither records nor grades singing. Touch, computer keyboard and MIDI use the same scale degrees, ignoring MIDI octave. Out-of-scale inputs are ignored. Chords use pads.

Echo and Tap compare the intervals between consecutive attacks with the expected spacing after estimating a personal pulse. The first attack is a free start, the last has no following interval and held lengths are not scored. This measures relative rhythm, not absolute tempo or downbeat alignment. A very slow, interrupted or implausibly fast take has no timing score. Your take reproduces the spacing on a solo track up to 45 seconds. The next playback uses the original spacing for longer takes. Optional rhythm grading for Echo can be turned off. Assisted attempts include replay, gap listening, playing along with Echo or Tap, and monitored multi-note entry. A missed degree may reappear every sixth phrase. Changing screen resets song statistics and does not write a performance history.

## Practice in one key

Each session begins in C major with A minor for the minor lesson. To transpose, choose a major and relative minor pair in Settings. The key stays put across questions, reviews and lesson changes within the same mode. For longer stretches of unaided listening, set Key reference to First question only. The dedicated two-key comparison is opt-in and leaves the session key unchanged.

In Drills the moving line uses the audio output clock. While answering, pitch and hit information is hidden. Open How to practice and choose Sing along, Clap along or Follow chords to see the sounding events. This counts as assistance. Replay after checking to see the same events without changing the score. Rhythm always keeps its count-in.

## Try a session

Use Node 22 or newer. Run `npm ci`, `npm run build` and `npm run preview -- --host 127.0.0.1`. Open the printed local address. Choose Drills on the home page to start Home notes. Play the cadence and the separate target, sing the answer, then select a degree. Listen closer lets you compare the target with your answer. Next plays automatically. After six answers the player can continue or take the next lesson. Tap a lesson name for the complete path, including advanced levels. The step numbers beside lesson names are within each exercise.

For the G comparison, choose Phrase, answer once, open Listen closer and tap C – G – C / D – G – D. The middle chord has the same pitches, spacing and attack pattern in each key. On the last five progression lessons, enter chords in order after the reference. In Settings try acoustic guitar with slow and fast strums. Rhythm uses a count-in and quiet low pulse. Mark only high attacks on the two rows of beats and offbeats.

MIDI opens the existing keyboard trainer. The Settings sheet also links to the original degree and chord-color exercises with their existing saved data, instruments, microphone options and statistics. The new session keeps first-listen and assisted scores in memory. It stores the sound preference in a separate `practice.sound.v1` key and uses the existing language and theme preferences. Switching lessons starts a fresh question bag for that lesson. No recording or account is required.

## Why these exercises

The [Royal Conservatory of Music level outline](https://www.rcmusic.com/learning/digital-learning/rcm-online-ear-training-rcm-online-sight-reading/ear-training) introduces echoing pitch and rhythm before progression identification. [Miranda Wilson's Integrated Aural Skills](https://uidaho.pressbooks.pub/auralskills/) teaches tonal context, dictation, inversions, cadences, root movement and systematic listening. [Baylor's Rhythm and Meter Compendium](https://openbooks.library.baylor.edu/rhythm/) moves through simple meter, rests and subdivisions. These provide sequencing guidance. This is an original short practice path with no claim of exam equivalence.

[TonedEar](https://tonedear.com/ear-training/functional-solfege-scale-degrees) supplies a useful example of establishing a key before a scale-degree question. [Teoria](https://teoria.com/en/exercises/) distinguishes progression patterns, two voices, and melodic and rhythmic dictation. The useful design lesson is to isolate a perceptual demand before combining it with another. No exercise data or recordings were copied from those courses or products.

| Existing practice | Gap and transfer | Change |
| --- | --- | --- |
| Free degree selections, challenge presets, drone, pitch detector and MIDI | Independent notes can be guessed by range. Sing a phrase relative to home or find a tune on an instrument. | Three tone levels move from 1/3/5 to the full scale. Three melody levels ask for three-note contours, skips and short phrases. Sing first, tap movable degrees, then compare the two lines. |
| Tempo and held chord duration | No separate test of where attacks fall. Recover a rhythmic figure without pitch or notation demands. | Three one-bar lessons introduce pulse and rests, paired eighths, then offbeats. The learner claps and reconstructs onsets on an eighth-note grid. Missing and extra attacks are marked. |
| Chord-color presets and voicings | Distinguish function from sound color, and bass from pitch-class content. Hear changes in accompaniment. | Four chord levels cover primary and minor triads, bass positions and dominant colors. Only the bass task asks which chord tone is lowest. |
| MIDI chord queues and a visible progression book | Reading a sequence and holding the right keys does not test recalling a heard cadence. Recover harmony for playing by ear. | Six progression levels start with comparing short paths and move to entering cadences, bass lines, minor outcomes, suspensions, sevenths and ninths. Functional explanations reflect the actual sequence. |
| Microphone and live MIDI in classic exercises | Polyphonic inner lines and performed timing need reliable input and level calibration. | Keep those input routes available. The new exercises assess pitch order or grid position. Live intonation, real-time clap accuracy, mixed-meter dictation and independent inner-voice transcription are deferred. |

The seeded generator shuffles two copies of each template before refilling, holds the selected key and varies register, shuffles recognition options, and keeps entry pads in musical order. At most every sixth question can revisit a missed template without consuming regular coverage. A hint, reference-only playback or repeat separates the response from the first-listen score. Comparing after submission cannot add attempts. Scoring checks the requested degree or sequence within a closed vocabulary. Contextual function names are explanations. Alternative theoretical descriptions are never graded as text.

## Sound and transfer

The original degree generator draws from allowable pitches; chord color chooses a random enabled combination and voicing. The default global sound store hydrates four medium-quality electric bass files. The new route leaves those Tone.js dependencies on the classic routes. A separate native Web Audio player schedules the entire short score against audio time. Animation frames update only the playhead and completion state. Replacement cancels pending loads by generation, fades the previous bus and stops its sources. An interrupted context can resume on a gesture.

The original sample collection is credited to [N. P. Brosowsky](https://github.com/nbrosowsky/tonejs-instruments) under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). See `public/keys/credits.txt`. A reproducible ffmpeg script creates eight short mono MP3 anchors per instrument. The sampler fetches only the nearest needed anchors, keeps the recorded attack and decay, and adds velocity weighting and a short release. A whole-phrase triangle fallback is labeled Synth if a fetch or decode fails. Rhythm clicks use oscillators. Acoustic strums use low-to-high 59 or 190 ms sweeps and a bounded search over adjacent strings in standard tuning. The search considers pitch classes, bass, fret span and open strings. It does not guarantee ergonomic fingerings. Piano arrangements keep the bass distinct and minimize motion in the upper voices. Per-sample level, pitch and attack corrections, touch-dependent filtering, a small generated stereo room and a gentle peak compressor share one playback bus. The same eight source samples per instrument remain in use. No additional velocity layers were recorded.

| Local production build measurement | Before | After |
| --- | ---: | ---: |
| Initial compressed response bodies | 199,120 B | 144,788 B |
| First degree practice audio | 1,735,400 B | 61,476 B |
| Cumulative response bodies to first sound | 2,093,456 B | 206,264 B |
| Built JS and CSS asset directory | 1,100,766 B | 1,133,686 B |
| Total built file bytes | 496,422,186 B | 103,458,996 B |
| Navigation to first signal, median | 584 ms | 324 ms |
| Final Play gesture to first signal, median | 23 ms | 63 ms |

Three alternating fresh browser contexts per build, Chromium 138 touch emulation, 375 × 667, English, local loopback, no throttling. HTTP gzip for HTML, CSS, JS, JSON and fonts, original compressed media. Resource Timing encodedBodySize excludes headers. Each run allowed 120 ms after the entry control appeared. The old route needed a second navigation and an additional 120 ms settle after the instrument requests completed. This scripted path measures interaction readiness with those pauses included. The old final tap benefits from preloading. Raw navigation times were 621, 584, 540 ms and 402, 324, 312 ms. Tap times were 26, 23, 21 ms and 64, 63, 63 ms. A test-only 512-frame Web Audio probe at 44.1 kHz detected the first block above 0.001 amplitude. This is signal onset, not speaker latency. The new first signal is the tonal reference. Seed 18 produced C major and three piano files. Other questions can fetch different anchors.

Postbuild removes duplicate WAV and OGG versions only from the built sample directory when MP3 exists. Original editable recordings stay in Git. The new bank adds 328,165 bytes including attribution. The compact build assumes MP3 support for legacy instruments. No existing sample URLs were repurposed.

## Review evidence and limits

- Run `npm test` for seven regression groups. They cover determinism, option and register coverage, bounded review, unsorted MIDI with octave doubling and slash bass, the shared G voicing, distinct rendered choices, onset order, strum timing, count-in and response errors. Lint completed with 78 warnings and zero errors. Formatting and production build passed.
- Run `python scripts/songs-browser.py` against the same server for 25 song layouts, both styles, early input, take playback, timing, hands-free response, mock MIDI, auto-next, guitar, two gaps and language switching.
- With a preview running, use Python Playwright and an installed Chromium to run `python scripts/practice-browser.py`. Set BASE_URL, CHROMIUM_PATH or CAPTURES as needed. The script fixes the seed only in its temporary browser page. It verifies 19 lessons at 320 × 568, 375 × 667, 390 × 844, 667 × 375 and 1250 × 800, a 44 px target floor, reduced motion, real touch answers, replay scoring, interrupted context recovery, Chinese dark mode and mocked MIDI. The quiet foreground against paper has 6.03 to 1 contrast in light mode and 9.26 to 1 in dark mode. Primary controls exceed 7 to 1. Safe-area insets are applied in CSS.
- The original MIDI flow recognized C on channel 1 and ignored the same bytes with channel 2 status. The updated handler accepts either. Simulated channel 2 sustain, release and diatonic C/E were checked. The original slash-bass helper trusted array order. It now finds the actual minimum MIDI note. Non-slash targets retain their existing inversion policy. Simultaneous multi-channel pedal isolation remains untested.
- The review captures compare the same I – V – I and E target, with the original electric bass driven by simulated MIDI and the new piano, slow guitar and failed-bank synth rendered through the app. The guitar uses open doublings. Raw peak amplitudes were 0.217, 0.418, 0.397 and 0.645 respectively. These recordings did not clip. Audio playback was unavailable to the reviewer, so timbre and perceptual loudness still need an audition. No repeatable legacy replay glitch was established in the brief replay test.
- Before release, audition headphones and phone speakers, test a physical MIDI keyboard and iPhone Safari interruptions, assess the voicing range with learners and expand the template sets from observed errors. No hardware, real Safari, assistive-technology or mobile-network result is implied.
