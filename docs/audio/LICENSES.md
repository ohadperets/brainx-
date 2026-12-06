# BrainX audio — licensing

## Bundled audio

| Asset | Source | Licence |
|-------|--------|---------|
| All sound effects (19 events × 5 themes × 3 variations) and background music | Generated at runtime by `core/audio.js` (original procedural synthesis written for BrainX) | Project-owned |

**No audio files are bundled.** `tools/audio-check.mjs` fails the build if an audio file
(`.mp3 .ogg .wav .m4a .aac .flac .opus .webm`) appears outside `marketing/`, `android/`, `dist/` without
its path listed in the table above.

WAV files exported from `tools/audio-preview.html` are renders of the same project-owned sounds and
may be used in BrainX marketing material.

## Evaluated sources (2026-12-06)

| Source | Status | Notes |
|--------|--------|-------|
| Kenney — Interface Sounds (kenney.nl/assets/interface-sounds) | **Approved, not bundled** | CC0 1.0 (verified on the official page), 100 UI sounds. Use only if a recorded sound is ever needed; convert to small OGG/M4A and list each file here. |
| PlinkFX (github.com/maximilianfeix/plinkfx) | **Not installed — unverified** | Repository page blocked by corporate URL filtering; GitHub API access denied in this session. Re-evaluate licence, maintenance and code before any use. |
| sxhzju/sfx (github.com/sxhzju/sfx) | **Not installed — unverified** | Same as above. |
| SFXMint MCP (github.com/sfxmint/sfxmint-mcp) | **Not installed — unverified** | Same as above. An MCP that generates sounds through a remote service conflicts with the offline / no-API-key / no-data-to-third-parties requirements even if the licence is fine; only acceptable as an offline authoring aid whose output is then licensed and listed here. |

## Vetting checklist for any new source

1. Licence allows commercial use in a children's app (CC0, MIT, Apache-2.0, CC-BY with credit recorded here).
2. Actively maintained or a finished asset pack from a known author.
3. Code read before installation; no install scripts that fetch remote code; no runtime CDN.
4. No user data leaves the device; no mandatory API key; works offline.
5. Files optimised (mono, ≤ 50 KB per UI sound), stored under `assets/audio/`, listed above.
