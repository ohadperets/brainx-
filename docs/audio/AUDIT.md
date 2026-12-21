# BrainX audio audit — game coverage matrix

Audit date: 2026-12-06 (app v73). Before this work every game already used the shared
`playSound()` engine (no duplicate implementations, no audio files); it had 8 sounds and no themes,
no music, no timer/start/game-over/puzzle/achievement-specific sounds.

Legend: ✅ present · 🆕 added in this migration · — not applicable · ⚠️ gap (recommended)

Common to all games below (via `finishGame()` / `core/feedback.js`): 🆕 star · win (2–3★) ·
🆕 levelComplete (1★) · 🆕 gameOver (0★, encouraging) · record · levelup (XP) · 🆕 achievement ·
🆕 streak (daily) · tap/🆕 nav on buttons · haptics + screen-reader announcement.

| Game (route) | correct/wrong | gameStart | timer (countdown/hurry/timeUp) | puzzle | in-game bonus | Notes |
|---|---|---|---|---|---|---|
| Quiz (`quiz`) | ✅ | 🆕 | — | — | — | |
| Balloon pop (`balloon-pop`) | ✅ | 🆕 | — | — | — | |
| Hangman (`game-hangman`) | ✅ | 🆕 | — | — | — | loss now plays gameOver instead of silence |
| Memory (`game-memory`) | ✅ (pair) | 🆕 | — | 🆕 | — | |
| Knowledge race (`game-race`, 30 s) | ✅ | 🆕 | 🆕 | — | ⚠️ | recommend `streak` every 5 correct |
| Fill the blank (`game-fill-blank`) | ✅ | 🆕 | — | — | — | |
| True / false (`game-true-false`) | ✅ | 🆕 | — | — | — | |
| Word scramble (`game-scramble`) | ✅ | 🆕 | — | 🆕 | — | |
| Reading comprehension (`reading-comp`) | ✅ | 🆕 | — | — | — | |
| Spelling bee (`game-spelling`) | ✅ | 🆕 | — | — | — | |
| English dictation (`dictation`) | ✅ | 🆕 | — | — | — | uses TTS; sounds don't overlap speech (short) |
| Speed math (`game-speed-math`, 60 s) | ✅ | 🆕 | 🆕 | — | ⚠️ | recommend `streak` every 5 correct |
| Word problems (`game-word-problems`) | ✅ | 🆕 | — | — | — | |
| Geometry (`geometry-quiz`) | ✅ | 🆕 | — | — | — | |
| Times tables (`multiplication-quiz`) | ✅ | 🆕 | — | — | — | |
| What's missing? (`game-patterns`) | ✅ | 🆕 | — | — | — | |
| Exam review (`exam-review-play`, חזרה למבחן) | ✅ | ✅ | — | — | ✅ streak every 5 in a row | v90 (math g3), v93 (Hebrew & English, grades 3 & 6); finishGame per exam/part |
| Root dictation (`root-play`, הכתבה לפי שורש ק.ר.א – 10 activities) | ✅ every answer (choice, typed, tiles) | ✅ | ✅ speed round (45 s, `AudioManager.tick`) | ✅ build mode | ✅ streak every 5 in a row; speed: points (+2 s) / streak | v94, grade 3; tap on keyboard/tiles; narration: bundled neural-voice clips (Hila, `audio/voice/kra/`, 80 clips / 946 KB, via `AudioManager.speakClip`, offline, ducks music, follows master volume; device TTS fallback), checked with Hebrew Whisper — v95 |
| Sentence builder (`game-sentence`) | ✅ | 🆕 | — | 🆕 | — | |
| Lightning (`game-lightning`, 45 s) | ✅ | 🆕 | 🆕 | — | 🆕 points (+2 s) / streak (every 6) | |
| Match / drag (`match-drag`) | ✅ | 🆕 | — | 🆕 | — | via EXTRA_GAME_ROUTES |
| Daily challenge | ✅ | 🆕 | — | — | — | via EXTRA_GAME_ROUTES |
| Word match (grade 6 / general) | ✅ | 🆕 | — | 🆕 | — | via EXTRA_GAME_ROUTES |
| Grade 6 dictation (write / complete) | ✅ | ⚠️ | — | — | — | not in GAME_REGISTRY |
| Big exam: grammar / reading / writing / vocab | ✅ | 🆕 | — | — | — | via EXTRA_GAME_ROUTES |
| Math big exam: natural / fractions / decimals / geometry | ✅ | 🆕 | — | — | — | via EXTRA_GAME_ROUTES |
| English test parts / reading (`et*`) | ✅ | 🆕 | — | — | — | via EXTRA_GAME_ROUTES |
| Classroom race (`core/classroom.js`, 60 s) | ✅ | ⚠️ | 🆕 | — | — | ends with its own screen (win), not finishGame |

Recommended next steps (not done, low risk): answer-streak sounds in race and speed math; a start sound
for grade 6 dictation (it opens from a word list, not a route) and the classroom race.

## Compatibility review

| Area | Status |
|---|---|
| Autoplay | Context created/resumed on first pointerdown/touchend/keydown (iOS-safe); music only after a gesture. |
| Background | Context suspended when the page is hidden, resumed when visible; throttled music scheduler resyncs. |
| Overlap | Per-event cooldowns, 48-voice cap drops low-priority UI sounds, music ducks under celebrations. |
| Partial WebAudio | Graph is built atomically; an incomplete implementation stays silent instead of throwing (smoke test covers this). |
| Offline | No files, no network; `core/audio.js` + `core/audio-studio.js` precached in `sw.js`, bundled in the Android build (`core/` dir). |
| iOS ringer switch | WebAudio follows the hardware mute switch on iOS — expected platform behaviour. |

## Validation log

| Check | Result |
|---|---|
| `node tools/smoke.mjs` (all routes × grades 3/6, timers, + audio check) | ✅ pass |
| `node tools/audio-check.mjs` — 5 themes × 19 events × 3 variations render; mute, Studio-disable, cooldown, music in every theme; static rules | ✅ pass |
| Hook: "Create a new math game for third grade." / Hebrew equivalent inject audio requirements; unrelated prompt silent | ✅ pass |
| Desktop browser listening test | see final report |
| Android app, iOS Safari, offline airplane mode, multiple themes by ear | ⏳ pending — needs a person with devices |
