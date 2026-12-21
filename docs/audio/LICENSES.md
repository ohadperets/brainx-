# BrainX audio — licensing

## Bundled audio

| Asset | Source | Licence |
|-------|--------|---------|
| All sound effects (19 events × 5 themes × 3 variations) and background music | Generated at runtime by `core/audio.js` (original procedural synthesis written for BrainX) | Project-owned |
| Hebrew dictation narration `audio/voice/<pack>/*.mp3` (הכתבה לפי שורש – words and example sentences; full list below) | Generated once on a developer Mac by `tools/build-root-voice.mjs` with Microsoft's Hebrew neural voice (`he-IL-HilaNeural`) through `edge-tts` 7.3.1 (the same voice pipeline as the video-creator skill). Text = curriculum words/sentences written for BrainX; no user data. Played offline through `AudioManager.speakClip`. | ⚠️ **To confirm before the Play Store release:** `edge-tts` uses Microsoft Edge's read-aloud service, whose terms don't clearly grant redistribution of the audio in an app. The licensed route with the *same* voices is Azure AI Speech (free F0 tier, output may be used in apps) — regenerate with Azure, or confirm the Edge terms. |

**The only bundled audio files are the narration clips above** (stored under `audio/` because Firebase Hosting ignores `assets/**`). `tools/audio-check.mjs` fails the build if an audio file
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

<!-- voice-files:start -->
<details><summary>80 narration clips (generated list)</summary>

- audio/voice/kra/1dnbe1w.mp3
- audio/voice/kra/beryex.mp3
- audio/voice/kra/1jd1azz.mp3
- audio/voice/kra/y0d81t.mp3
- audio/voice/kra/1cs0u0o.mp3
- audio/voice/kra/d3efj1.mp3
- audio/voice/kra/pxh002.mp3
- audio/voice/kra/1fnhlsb.mp3
- audio/voice/kra/16fbunt.mp3
- audio/voice/kra/vqa97e.mp3
- audio/voice/kra/d8vcr7.mp3
- audio/voice/kra/1xpj8u5.mp3
- audio/voice/kra/1rsluly.mp3
- audio/voice/kra/1iyim4j.mp3
- audio/voice/kra/bzyad1.mp3
- audio/voice/kra/juj5tn.mp3
- audio/voice/kra/1g4eqsl.mp3
- audio/voice/kra/17gxvya.mp3
- audio/voice/kra/14nr7f7.mp3
- audio/voice/kra/18erpr0.mp3
- audio/voice/kra/1ldc345.mp3
- audio/voice/kra/kss4g.mp3
- audio/voice/kra/1xgrq0k.mp3
- audio/voice/kra/xgtf3k.mp3
- audio/voice/kra/89xzxt.mp3
- audio/voice/kra/170xw66.mp3
- audio/voice/kra/b9xa5m.mp3
- audio/voice/kra/1h39e09.mp3
- audio/voice/kra/x5wglz.mp3
- audio/voice/kra/49le00.mp3
- audio/voice/kra/1anumr.mp3
- audio/voice/kra/2lvd87.mp3
- audio/voice/kra/aezryf.mp3
- audio/voice/kra/1ypohku.mp3
- audio/voice/kra/16nx027.mp3
- audio/voice/kra/1u4ceqm.mp3
- audio/voice/kra/1um2drg.mp3
- audio/voice/kra/1b0xvcx.mp3
- audio/voice/kra/1hulbpx.mp3
- audio/voice/kra/6tz5x1.mp3
- audio/voice/kra/qmrk2.mp3
- audio/voice/kra/1sqv9t7.mp3
- audio/voice/kra/hp28vz.mp3
- audio/voice/kra/154hplz.mp3
- audio/voice/kra/4zsdg6.mp3
- audio/voice/kra/1y3fx6l.mp3
- audio/voice/kra/ywiz5k.mp3
- audio/voice/kra/1oqph7s.mp3
- audio/voice/kra/1p1uisu.mp3
- audio/voice/kra/1js4m3n.mp3
- audio/voice/kra/fjlz4z.mp3
- audio/voice/kra/9umygx.mp3
- audio/voice/kra/vbch7v.mp3
- audio/voice/kra/rxgvo2.mp3
- audio/voice/kra/16wi83y.mp3
- audio/voice/kra/12gw2hp.mp3
- audio/voice/kra/pxzuj0.mp3
- audio/voice/kra/10y751z.mp3
- audio/voice/kra/144l85m.mp3
- audio/voice/kra/1xxogd9.mp3
- audio/voice/kra/1hdwq4g.mp3
- audio/voice/kra/1sun78l.mp3
- audio/voice/kra/1n7lrys.mp3
- audio/voice/kra/9y8as5.mp3
- audio/voice/kra/p8dsc2.mp3
- audio/voice/kra/16ytk71.mp3
- audio/voice/kra/1yjibbr.mp3
- audio/voice/kra/dskmdp.mp3
- audio/voice/kra/1uwauu5.mp3
- audio/voice/kra/1g4ushm.mp3
- audio/voice/kra/1bdkrx1.mp3
- audio/voice/kra/1mdrui0.mp3
- audio/voice/kra/1eduaae.mp3
- audio/voice/kra/dpn07j.mp3
- audio/voice/kra/1n2t2v4.mp3
- audio/voice/kra/1nxgr1q.mp3
- audio/voice/kra/17hl1ah.mp3
- audio/voice/kra/59e6z2.mp3
- audio/voice/kra/1ox4mnw.mp3
- audio/voice/kra/8nwlk7.mp3

</details>
<!-- voice-files:end -->
