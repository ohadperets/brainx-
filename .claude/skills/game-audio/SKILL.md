---
name: game-audio
description: BrainX sound design and audio integration — MANDATORY supporting skill for any BrainX game, educational activity, quiz, interactive component, UI/UX change, gamification, rewards, achievements, scoring, levels, streaks, timers/countdowns, animations, transitions, mobile experience or audio work. Generates original procedural sound effects and music (WebAudio, offline, no files, no API keys), previews them, maps them to game events through the central AudioManager (core/audio.js), manages sound themes and the admin Audio Studio, vets external sound libraries and licensing, and validates audio with tools/audio-check.mjs. Use even when audio is not mentioned — e.g. "create a new math game for third grade", "add a reward animation", "improve the quiz screen", "add a timer", "צור משחק חדש", "שפר את המסך", "הוסף הישג" — and for "/game-audio", "add a sound", "the sounds are annoying", "change the sound theme".
---

# BrainX — game audio

Every interactive BrainX feature gives audio feedback through **one** engine. This skill is how
that happens. It applies automatically to games, activities and interactive UI — the user should
never have to ask for it.

## Architecture (read before changing anything)

| File | Role |
|------|------|
| `core/audio.js` | **AudioManager** — event registry (`EVENTS`), 5 themes (`THEMES`), sound recipes (`RECIPES`, 3 variations each), sfx/music buses, echo, ducking, cooldowns, voice limit, autoplay unlock, background-tab suspend, Studio overrides, offline WAV render. The only file allowed to touch WebAudio. |
| `core/feedback.js` | `playSound(id)` — the call games use. Adds haptics + screen-reader announcement, respects the profile's mute. |
| `core/game-kit.js` | `finishGame()` plays puzzle / star / win / levelComplete / gameOver automatically. |
| `core/audio-studio.js` | Admin Audio Studio (Admin → 🎚️ סטודיו סאונד). |
| `app.js` | Settings (sound theme, music, volumes — per profile), `navigate()` plays `gameStart` for every `GAME_REGISTRY` route, achievements play `achievement`, daily streak plays `streak`. |
| `tools/audio-check.mjs` | Deterministic gate, run by `tools/smoke.mjs` in CI before every deploy. |
| `tools/audio-preview.html` | Local preview + WAV export (not deployed). |
| `docs/audio/` | `PLAN.md` (decisions/tracker), `AUDIT.md` (game coverage matrix), `LICENSES.md`. |

Events: `correct wrong streak tap nav transition gameStart puzzle levelComplete gameOver countdown
hurry timeUp star points win levelup record achievement`. Themes: `modern magical arcade calm space`.

## Workflow A — new game or activity (default for "create a game…")

Do these as part of building the game, not as a follow-up:

1. **Register the game** in `GAME_REGISTRY` (app.js) → `gameStart` plays on entry automatically.
2. **Answers:** `playSound('correct')` / `playSound('wrong')` on every answer. Never write a
   separate sound for this.
3. **Round end:** call `finishGame({...})` — stars, win/levelComplete/gameOver, record and XP sounds
   come for free. Matching / ordering / pairing games: pass `puzzle: true` (or use a gameId starting
   with `memory- match-drag- scramble- sentence-`).
4. **Timed games:** in the 1-second loop call `AudioManager.tick(secondsLeft)` right after the
   decrement (countdown at ≤5 s, hurry at ≤3 s, timeUp at 0). The check fails the build otherwise.
5. **In-game bonuses:** `playSound('points')` for coins/points/time bonuses, `playSound('streak')`
   for answer streaks (e.g. every 5th in a row), `playSound('levelup')` when difficulty rises.
6. **Buttons:** class `btn-primary`/`btn-secondary`/`feature-card`/`results-btn` get a tap sound
   automatically; navigation (`nav-item`, `btn-back`) gets `nav`. Don't add more click sounds.
7. Run `node tools/smoke.mjs` (includes the audio check). Update `docs/audio/AUDIT.md` with a row
   for the new game.

## Workflow B — new kind of sound

1. Add the id to `EVENTS` in `core/audio.js` (category, Hebrew label, `cooldown`, `low` for UI
   chatter, `duck` seconds for celebrations).
2. Add a recipe in `RECIPES` with **3 variations** (`v` = 0..2). Build it only from the `api`
   primitives: `a.n(semi, start, dur, opts)`, `a.bell`, `a.chord`, `a.noise`, `a.sparkle`. Semitones
   are relative to C5 and shifted by the theme, so one recipe works in every theme.
3. Preview it in all 5 themes (`node .claude/skills/game-audio/scripts/preview.mjs`).
4. `node tools/audio-check.mjs` — renders every theme × event × variation against a mock graph.

## Sound quality standard (children 8–12, Hebrew UI)

- Warm and encouraging. **Errors are soft**: low register, low-passed ≤ 1 kHz, gliding down,
  never buzzers, never square waves, never louder than `correct`.
- Feedback sounds ≤ 0.4 s; celebrations ≤ 1.5 s; nothing loops except opt-in music.
- Per-note gain ≤ 0.16 (the master and theme scale it). Celebrations duck music.
- 3 variations per event so repetition doesn't grate; consecutive plays never repeat a variation.
- Musical: major/pentatonic material, resolve to the tonic; no dissonant stingers.
- Original only — "inspired by the polish of Duolingo / Nintendo", never imitating a known jingle.
- Respect `prefers-reduced-motion` for visuals; audio respects mute, volume and Studio disables.

## Settings and Studio

- Children (per profile, Settings): mute, volume, haptics, **sound theme** (preview on tap),
  **background music** on/off + volume. Music is off by default.
- Admin (Admin → 🎚️ סטודיו סאונד, Google admin sign-in required): default theme, global
  sfx/music levels, per-event enable / volume / remap, 3-variation preview, music preview, search,
  category filter, restore defaults, licensing. Changes affect **this device only**. To ship them to
  everyone: Export → paste into `STUDIO_DEFAULTS` in `core/audio.js` → commit.

## External sound libraries and tools

Default answer: **don't add files**. The procedural engine covers every event, works offline, and
has no licensing exposure. Approved / evaluated sources are tracked in `docs/audio/LICENSES.md`.

Before adding any third-party sound, tool or MCP:
1. Verify the source is reachable, maintained, and the licence permits commercial use without
   attribution problems (CC0 / MIT / Apache-2.0 preferred). Record it in `LICENSES.md`.
2. Read its code before installing. No runtime dependency from a CDN; no service that receives user
   data; no mandatory API key; must work offline.
3. Convert files to a small format (OGG/M4A, mono, ≤ 50 KB per UI sound), put them under
   `assets/audio/`, list each path in `LICENSES.md` (the audio check enforces this), and play them
   only through AudioManager.

## Testing (Definition of Done for audio)

Automated: `node tools/smoke.mjs` (CI). Manual, before release: desktop Chrome/Safari/Firefox,
Android app (Capacitor WebView), iOS Safari (ringer switch on); mute on/off; each theme; music on
with a celebration (ducking); rapid tapping (no pile-up); offline (airplane mode, PWA); app to
background and back (no stuck audio). Record results in `docs/audio/AUDIT.md`.
