# BrainX — project instructions

BrainX is a Hebrew (RTL) learning app for grades **3 and 6** (Hebrew, English, Math): a static
vanilla HTML/CSS/JS PWA (`index.html`, `app.js`, `core/*.js`, `data.js`, `content-imports.js`)
hosted on Firebase Hosting, also shipped as an Android app (Capacitor, `android/`). Firebase is used
for anonymous device sync, global records, classrooms and an admin (Google sign-in + `admins/{uid}`).

## Master requirements

- **No backend, no framework, no build step for the web app.** Classic `<script>` files in
  `index.html`, loaded in order; new files must also be added to `sw.js` `ASSETS`.
- Works **offline** (service worker on the web; bundled files in the Android app).
- Children's privacy: no analytics, no third-party trackers, no user data sent to external services.
  Firestore access only through `firestore.rules` (+ `firestore.final.rules`), with emulator tests
  in `tests/`.
- Hebrew UI, RTL; English/math content uses `textDir()`.
- Every game ends through `finishGame()` (`core/game-kit.js`) and is listed in `GAME_REGISTRY`.
- Screen timers use `T.after` / `T.every` (`core/timers.js`) so navigation cleans them up.
- Bump `APP_VERSION` in `version.js` on every release.
- Content: see `.claude/skills/brainx-add-content` (drafts only; never publish without approval).

## Audio — mandatory (`/game-audio`)

All sound goes through **AudioManager** (`core/audio.js`) via `playSound(id)`. Whenever a request
involves a game, educational activity, quiz, interactive component, UI/UX, gamification, rewards,
achievements, scoring, levels, streaks, timers, animations, transitions or mobile experience, apply
the **game-audio** skill (`.claude/skills/game-audio/SKILL.md`) as part of the work — the user does
not need to ask for it. A `UserPromptSubmit` hook (`.claude/hooks/game-audio-reminder.mjs`) injects
this reminder, and `tools/audio-check.mjs` (run by the smoke test in CI) enforces the rules that
can be checked mechanically. Decisions and progress: `docs/audio/PLAN.md`; coverage:
`docs/audio/AUDIT.md`; licences: `docs/audio/LICENSES.md`.

## Definition of Done (games and interactive features)

A game or interactive feature is done only when:

1. It works for grade 3 and grade 6 and every subject it claims; existing progress, high scores and
   Firebase data are preserved.
2. `node tools/smoke.mjs` passes (it also runs the audio check).
3. **Audio:**
   - applicable events are wired — `gameStart` (via `GAME_REGISTRY`), `correct`/`wrong` on every
     answer, `finishGame()` for the end (puzzle/star/win/levelComplete/gameOver), `AudioManager.tick()`
     in countdowns, `points`/`streak`/`levelup` for bonuses;
   - no audio created outside `core/audio.js`; only ids from `AudioManager.EVENTS`;
   - sound reviewed against the skill's quality standard in at least two themes;
   - mute, volume, sound theme and Studio disables are respected (automated) and checked by ear;
   - mobile (Android app / iOS Safari) and offline behaviour checked where applicable;
   - any new audio asset is licensed and listed in `docs/audio/LICENSES.md`;
   - `docs/audio/AUDIT.md` has a row for the game.
4. Performance: no new network requests at play time; no timers left running after leaving the
   screen (smoke test checks this).
5. Firestore rule changes, if any, have emulator tests (`npm run test:rules`).
