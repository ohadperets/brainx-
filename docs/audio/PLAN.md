# BrainX Audio System — Plan & Progress Tracker

Recovery file. If a session restarts or context is compacted, read this first, then
`docs/audio/AUDIT.md`, then continue from the first unchecked phase.

## Architecture decisions (ADR log)

| # | Decision | Why |
|---|----------|-----|
| A1 | Keep audio **procedural (WebAudio synthesis), no audio files** by default. | Existing engine already works this way; zero bytes to download, works offline in the PWA and the Android WebView, no licensing exposure, every sound is original. |
| A2 | New `core/audio.js` = **AudioManager** (synthesis, themes, events, buses, music, prefs). `core/feedback.js` keeps haptics + screen-reader announcements and delegates sound to AudioManager. `playSound(type)` stays the one public call. | Every game already calls `playSound()`; no game rewrite needed, migration is centralized. |
| A3 | Event registry (`AudioManager.EVENTS`) is the single source of truth. `tools/audio-check.mjs` fails the smoke test if code plays an unregistered event or any theme is missing one. | Deterministic enforcement instead of relying on conversation. |
| A4 | User prefs (mute, master volume, haptics, **sound theme, music on/off, music volume**) stay in the existing per-profile `brainx-settings-<id>` localStorage. Admin Audio Studio overrides (per-event enable/volume/mapping, default theme) live in device localStorage `brainx-audio-studio`, and can be **exported as JSON** to bake into `STUDIO_DEFAULTS` in `core/audio.js` for all users. | No backend, no new Firestore rules (rules files were mid-edit for the classroom feature). Admin changes can never reach other devices except through a reviewed commit. |
| A5 | Third-party engines (PlinkFX, sxhzju/sfx, SFXMint MCP) **not installed**. | Could not be vetted: corporate URL filtering blocked the GitHub pages and API access was denied. Brief requires verification before install. SFXMint is a cloud MCP (network + likely key) — conflicts with offline/no-key goals regardless. |
| A6 | Kenney *Interface Sounds* (CC0, verified on kenney.nl) listed as an **approved optional** library, not bundled. | Procedural set covers all events; files would add size. Approved if a future feature needs a recorded sound. |
| A7 | Background music **off by default**, procedural, ducked under celebration jingles, paused when the app is hidden. | Children's app, battery, autoplay rules. |

## Phases

- [x] P0 Inspect architecture, existing audio, games, admin, CI (no CLAUDE.md existed)
- [x] P1 Vet external sources → decisions A5/A6, `docs/audio/LICENSES.md`
- [x] P2 `core/audio.js` AudioManager (18 events × 5 themes × 3 variations, buses, music, ducking, anti-overlap, unlock/visibility, prefs)
- [x] P3 `core/feedback.js` delegates to AudioManager; compat kept
- [x] P4 New event hooks: gameStart (registry games), countdown/hurry/timeUp (race, speed-math, lightning, classroom race), streak, achievement, gameOver, puzzle, nav, levelup
- [x] P5 User settings: theme picker with preview, music toggle + volume
- [x] P6 Admin Audio Studio screen (`core/audio-studio.js`), admin-only guard
- [x] P7 `/game-audio` skill (`.claude/skills/game-audio/`), preview page, audit check
- [x] P8 Requirements integration: `CLAUDE.md` (master requirements + DoD), UserPromptSubmit hook for auto-activation, smoke test gate
- [x] P9 Audit matrix `docs/audio/AUDIT.md`
- [x] P10 Validation: smoke + audio-check pass; manual device checks listed as pending in AUDIT.md

## Pending / blockers

- B1 Vet PlinkFX / sxhzju-sfx / SFXMint once GitHub access is allowed (see A5).
- B2 Real-device listening tests (iOS Safari, Android app, desktop browsers) — needs a human with devices; checklist in `AUDIT.md`.
- B3 Optional: publish Studio config app-wide via Firestore `appConfig/audio` (needs rules + tests + deploy decision).
