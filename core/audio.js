// ===== CORE / AUDIO — AudioManager: every sound in BrainX goes through here =====
// Procedural WebAudio synthesis: no audio files, no network, no third-party code. Works offline
// (PWA + Android WebView) and every sound is original (licence: project-owned, see docs/audio/LICENSES.md).
//
// Public API (games normally just call playSound(id) from core/feedback.js):
//   AudioManager.play(id, { variation, force, theme })   → true if a sound was scheduled
//   AudioManager.preview(id, variation, theme)            ignores enable/cooldown (Studio, Settings)
//   AudioManager.configure({ enabled, master, sfx, theme, music, musicVolume })   user prefs
//   AudioManager.startMusic() / stopMusic() / previewMusic(theme, seconds)
//   AudioManager.tick(secondsLeft)                        countdown helper for timed games
//   AudioManager.speakClip(url) / stopSpeech()            pre-recorded narration (bundled, licensed in LICENSES.md)
//   AudioManager.getStudio() / setStudio(patch) / setEvent(id, patch) / resetStudio() / exportStudio()
//   AudioManager.EVENTS / THEMES / CATEGORIES             registry (single source of truth)
//
// Rules (enforced by tools/audio-check.mjs, run from the smoke test):
//   - only code in this file creates an AudioContext / Audio element;
//   - playSound('x') / AudioManager.play('x') must use an id from EVENTS;
//   - every theme must be able to render every event.

const AudioManager = (() => {
  // ---------- registry ----------
  const CATEGORIES = {
    answers: 'תשובות',
    ui: 'ממשק וניווט',
    game: 'מהלך משחק',
    timer: 'זמן',
    rewards: 'פרסים והישגים',
  };

  // cooldown: min ms between two plays of the same event; low: may be dropped when busy
  const EVENTS = {
    correct:       { cat: 'answers', label: 'תשובה נכונה', cooldown: 60 },
    wrong:         { cat: 'answers', label: 'תשובה שגויה (עדינה)', cooldown: 120 },
    streak:        { cat: 'answers', label: 'רצף תשובות נכונות', cooldown: 400 },
    tap:           { cat: 'ui', label: 'לחיצת כפתור', cooldown: 40, low: true },
    nav:           { cat: 'ui', label: 'ניווט בין מסכים', cooldown: 90, low: true },
    transition:    { cat: 'ui', label: 'מעבר קסום', cooldown: 300, low: true },
    gameStart:     { cat: 'game', label: 'תחילת משחק', cooldown: 600 },
    puzzle:        { cat: 'game', label: 'השלמת פאזל / התאמה', cooldown: 150 },
    levelComplete: { cat: 'game', label: 'סיום שלב', cooldown: 800 },
    gameOver:      { cat: 'game', label: 'סוף משחק (מעודד)', cooldown: 800 },
    countdown:     { cat: 'timer', label: 'ספירה לאחור', cooldown: 300 },
    hurry:         { cat: 'timer', label: 'הזמן אוזל', cooldown: 300 },
    timeUp:        { cat: 'timer', label: 'נגמר הזמן', cooldown: 800 },
    star:          { cat: 'rewards', label: 'כוכב', cooldown: 120 },
    points:        { cat: 'rewards', label: 'נקודות / מטבע', cooldown: 70 },
    win:           { cat: 'rewards', label: 'ניצחון', cooldown: 800, duck: 2.2 },
    levelup:       { cat: 'rewards', label: 'עלייה ברמה / קושי', cooldown: 800, duck: 2.0 },
    record:        { cat: 'rewards', label: 'שיא אישי חדש', cooldown: 800, duck: 1.8 },
    achievement:   { cat: 'rewards', label: 'הישג נפתח', cooldown: 600, duck: 2.0 },
  };
  const VARIATIONS = 3;

  // Themes change the timbre, tempo, register and echo of the same musical ideas.
  const THEMES = {
    modern:  { name: 'מודרני פרימיום', icon: '✨', desc: 'נקי, חם ומלוטש',
      wave: 'triangle', bell: 'sine', filter: 3200, transpose: 0, gain: 1, tempo: 1, attack: 0.008, echo: 0.08, echoTime: 0.16, sparkle: 1,
      music: { bpm: 84, wave: 'sine', arp: 'triangle', chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]] } },
    magical: { name: 'הרפתקה קסומה', icon: '🪄', desc: 'פעמונים, נצנוצים והד',
      wave: 'sine', bell: 'sine', filter: 4200, transpose: 2, gain: 1, tempo: 1.05, attack: 0.01, echo: 0.3, echoTime: 0.22, sparkle: 1.8,
      music: { bpm: 76, wave: 'sine', arp: 'sine', chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5]] } },
    arcade:  { name: 'ארקייד קלאסי', icon: '🕹️', desc: 'צ׳יפטיון רך ומודרני',
      wave: 'square', bell: 'square', filter: 2400, transpose: 0, gain: 0.55, tempo: 0.8, attack: 0.004, echo: 0, echoTime: 0.1, sparkle: 0.6,
      music: { bpm: 116, wave: 'triangle', arp: 'square', chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [5, 9, 12]] } },
    calm:    { name: 'למידה רגועה', icon: '🍃', desc: 'רך, נמוך ושקט',
      wave: 'sine', bell: 'sine', filter: 1800, transpose: -3, gain: 0.75, tempo: 1.3, attack: 0.025, echo: 0.14, echoTime: 0.25, sparkle: 0.5,
      music: { bpm: 62, wave: 'sine', arp: 'sine', chords: [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 0, 4, 7], [5, 9, 12]] } },
    space:   { name: 'הרפתקה בחלל', icon: '🚀', desc: 'גלישות, מרחב והד',
      wave: 'sawtooth', bell: 'sine', filter: 1500, transpose: -2, gain: 0.7, tempo: 1.1, attack: 0.012, echo: 0.38, echoTime: 0.3, sparkle: 1.2, detune: 7, glide: true,
      music: { bpm: 70, wave: 'sawtooth', arp: 'sine', chords: [[0, 3, 7], [-4, 0, 3], [-9, -5, 0], [-2, 2, 5]] } },
  };
  const DEFAULT_THEME = 'modern';

  // Admin Audio Studio defaults shipped to everyone. Paste the Studio "Export" JSON here.
  const STUDIO_DEFAULTS = { defaultTheme: DEFAULT_THEME, sfxLevel: 1, musicLevel: 1, events: {} };

  const LICENSE = {
    engine: 'BrainX AudioManager (core/audio.js) — original procedural synthesis, project-owned.',
    assets: 'Sound effects and music are generated at runtime. Narration clips for Hebrew dictation are bundled under audio/voice/ (see docs/audio/LICENSES.md).',
    approvedLibraries: [{ name: 'Kenney — Interface Sounds', licence: 'CC0 1.0', url: 'https://kenney.nl/assets/interface-sounds', bundled: false }],
  };

  // ---------- state ----------
  const prefs = { enabled: true, master: 0.7, sfx: 1, theme: 'auto', music: false, musicVolume: 0.35 };
  let studio = loadStudio();
  let ctx = null, master = null, sfxBus = null, musicBus = null, duckGain = null, delay = null, delayWet = null, delayFb = null;
  let noiseBuffer = null;
  let activeVoices = 0;
  const MAX_VOICES = 48;
  const lastPlayed = {};
  const lastVariation = {};

  const sfxLevel = () => prefs.sfx * (studio.sfxLevel ?? 1);
  const musicLevel = () => prefs.musicVolume * (studio.musicLevel ?? 1);
  function hasWindow() { return typeof window !== 'undefined'; }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  function loadStudio() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem('brainx-audio-studio');
      const s = raw ? JSON.parse(raw) : {};
      return { ...STUDIO_DEFAULTS, ...s, events: { ...STUDIO_DEFAULTS.events, ...(s.events || {}) } };
    } catch (e) { return { ...STUDIO_DEFAULTS, events: { ...STUDIO_DEFAULTS.events } }; }
  }
  function saveStudio() {
    try { localStorage.setItem('brainx-audio-studio', JSON.stringify(studio)); } catch (e) { /* storage full / private mode */ }
  }

  function themeId(override) {
    const t = override || (prefs.theme && prefs.theme !== 'auto' ? prefs.theme : studio.defaultTheme);
    return THEMES[t] ? t : DEFAULT_THEME;
  }

  // ---------- audio graph ----------
  let unsupported = false;
  // Builds the graph on first use. A browser/WebView with a partial WebAudio implementation stays
  // silent instead of throwing: the graph is only kept when every node could be created.
  function ensure() {
    if (unsupported || !hasWindow()) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { unsupported = true; return null; }
        const c = new AC();
        const g = {
          master: c.createGain(), sfx: c.createGain(), music: c.createGain(), duck: c.createGain(),
          delay: c.createDelay(1), fb: c.createGain(), wet: c.createGain(), tone: c.createBiquadFilter(),
        };
        g.master.gain.value = prefs.enabled ? prefs.master : 0;
        g.master.connect(c.destination);
        g.sfx.gain.value = sfxLevel();
        g.sfx.connect(g.master);
        // echo send (theme-dependent): sfx → delay ⟲ feedback → wet → master
        g.tone.type = 'lowpass'; g.tone.frequency.value = 2500;
        g.sfx.connect(g.delay); g.delay.connect(g.tone); g.tone.connect(g.fb); g.fb.connect(g.delay);
        g.tone.connect(g.wet); g.wet.connect(g.master);
        g.music.gain.value = musicLevel();
        g.duck.gain.value = 1;
        g.music.connect(g.duck); g.duck.connect(g.master);
        if (typeof g.master.gain.setTargetAtTime !== 'function') throw new Error('incomplete WebAudio');
        ctx = c; master = g.master; sfxBus = g.sfx; musicBus = g.music; duckGain = g.duck;
        delay = g.delay; delayFb = g.fb; delayWet = g.wet;
        applyThemeFx();
      }
      if (ctx.state !== 'running' && ctx.resume) {
        const r = ctx.resume();
        if (r && r.catch) r.catch(() => {});
      }
      return ctx;
    } catch (e) {
      if (!ctx) unsupported = true;
      return null;
    }
  }

  let fxTheme = null;
  function applyThemeFx(t = THEMES[themeId()]) {
    if (!ctx) return;
    fxTheme = t;
    const now = ctx.currentTime;
    delay.delayTime.setTargetAtTime(t.echoTime, now, 0.05);
    delayFb.gain.setTargetAtTime(t.echo * 0.8, now, 0.05);
    delayWet.gain.setTargetAtTime(t.echo, now, 0.05);
  }

  function ramp(param, value, secs = 0.08) {
    if (!ctx || !param) return;
    try {
      param.cancelScheduledValues(ctx.currentTime);
      param.setTargetAtTime(value, ctx.currentTime, secs / 3);
    } catch (e) { param.value = value; }
  }

  function getNoise() {
    if (noiseBuffer) return noiseBuffer;
    noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuffer;
  }

  // ---------- synthesis primitives (used by recipes through `api`) ----------
  function makeApi(t, bus, volume) {
    const ROOT = 523.25; // C5
    const hz = semi => ROOT * Math.pow(2, (semi + t.transpose) / 12);
    const at = s => s * t.tempo;
    function voice(osc, startAt, stopAt) {
      activeVoices++;
      osc.onended = () => { activeVoices = Math.max(0, activeVoices - 1); };
      osc.start(startAt); osc.stop(stopAt);
    }
    // one enveloped tone → low-pass → bus
    function n(semi, start, dur, o = {}) {
      const t0 = ctx.currentTime + at(start) + 0.005;
      const d = dur * (o.fixed ? 1 : t.tempo);
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = o.wave || t.wave;
      osc.frequency.setValueAtTime(hz(semi), t0);
      if (t.detune) osc.detune.value = (Math.random() - 0.5) * t.detune;
      if (o.glide != null) osc.frequency.exponentialRampToValueAtTime(hz(semi + o.glide), t0 + d);
      else if (t.glide && o.slide !== false) osc.frequency.exponentialRampToValueAtTime(hz(semi) * 1.012, t0 + d);
      lp.type = 'lowpass'; lp.frequency.value = o.filter || t.filter; lp.Q.value = 0.7;
      const peak = (o.gain ?? 0.14) * t.gain * volume;
      const attack = o.attack ?? t.attack;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(d, attack + 0.01));
      osc.connect(lp); lp.connect(env); env.connect(bus);
      voice(osc, t0, t0 + d + 0.05);
    }
    const bell = (semi, start, dur, o = {}) => n(semi, start, dur, { wave: t.bell, gain: 0.07, ...o });
    const sparkle = (start, o = {}) => {
      if (t.sparkle <= 0) return;
      bell(24 + (o.semi || 0), start, 0.18, { gain: 0.035 * t.sparkle, slide: false });
      bell(31 + (o.semi || 0), start + 0.04, 0.2, { gain: 0.025 * t.sparkle, slide: false });
    };
    // filtered noise sweep (whoosh / shimmer / click)
    function noise(start, dur, o = {}) {
      const t0 = ctx.currentTime + at(start) + 0.005;
      const src = ctx.createBufferSource();
      src.buffer = getNoise();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = o.q || 1.2;
      bp.frequency.setValueAtTime(o.from || 800, t0);
      bp.frequency.exponentialRampToValueAtTime(o.to || 3000, t0 + dur);
      const env = ctx.createGain();
      const peak = (o.gain ?? 0.05) * volume;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + dur * 0.35);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp); bp.connect(env); env.connect(bus);
      voice(src, t0, t0 + dur + 0.05);
    }
    const chord = (semis, start, dur, o = {}) => semis.forEach(s => n(s, start, dur, { gain: 0.05, attack: 0.03, ...o }));
    return { n, bell, sparkle, noise, chord, theme: t };
  }

  // ---------- sound designs: (api, variation) ----------
  // Semitones relative to C5. Warm, encouraging, never harsh; errors are low and soft.
  const RECIPES = {
    correct(a, v) {
      const p = [[4, 11], [7, 12], [4, 7, 12]][v];
      p.forEach((s, i) => a.n(s, i * 0.07, 0.18, { gain: 0.15 }));
      a.sparkle(0.08, { semi: p[p.length - 1] - 12 });
    },
    wrong(a, v) {
      const s = [-14, -16, -13][v];
      a.n(s, 0, 0.26, { gain: 0.13, glide: -5, filter: 900, wave: a.theme.wave === 'square' ? 'triangle' : undefined });
      a.n(s - 5, 0.09, 0.24, { wave: 'sine', gain: 0.07, filter: 700 });
    },
    streak(a, v) {
      const top = [16, 19, 24][v];
      [0, 4, 7, 12, top].forEach((s, i) => a.n(s, i * 0.045, 0.14, { gain: 0.1 }));
      a.sparkle(0.24, { semi: 4 });
    },
    tap(a, v) {
      a.n([17, 19, 15][v], 0, 0.035, { wave: 'sine', gain: 0.05, attack: 0.002, filter: 5000, fixed: true, slide: false });
    },
    nav(a, v) {
      a.noise(0, 0.13, { from: [600, 900, 500][v], to: [2600, 3400, 2200][v], gain: 0.03 });
      a.n([12, 14, 10][v], 0.02, 0.06, { wave: 'sine', gain: 0.035, fixed: true, slide: false });
    },
    transition(a, v) {
      a.noise(0, 0.45, { from: 1200, to: 7000, gain: 0.025, q: 3 });
      a.n([7, 9, 4][v], 0, 0.45, { wave: 'sine', gain: 0.05, glide: 12, attack: 0.08 });
      a.sparkle(0.3);
    },
    gameStart(a, v) {
      const p = [[0, 4, 7], [0, 7, 12], [-5, 0, 4]][v];
      p.forEach((s, i) => a.n(s, i * 0.11, 0.16, { gain: 0.12 }));
      a.n(p[p.length - 1] + 5, 0.36, 0.45, { gain: 0.12 });
      a.chord([0, 4, 7].map(s => s + (v === 2 ? -5 : 0)), 0.36, 0.5, { gain: 0.04 });
    },
    puzzle(a, v) {
      a.noise(0, 0.05, { from: 3000, to: 1500, gain: 0.05, q: 4 });
      [[0, 7, 12, 16], [4, 7, 12], [0, 4, 9, 12]][v].forEach((s, i) => a.bell(s, 0.04 + i * 0.06, 0.25, { gain: 0.08 }));
    },
    levelComplete(a, v) {
      const k = [0, 2, -3][v];
      a.chord([5, 9, 12].map(s => s + k), 0, 0.3, { gain: 0.06 });
      a.chord([7, 11, 14].map(s => s + k), 0.22, 0.3, { gain: 0.06 });
      a.chord([12, 16, 19].map(s => s + k), 0.44, 0.7, { gain: 0.07 });
      a.sparkle(0.5);
    },
    gameOver(a, v) {
      // gentle, hopeful "try again": falls, then lands on a warm major chord
      const k = [0, -2, 2][v];
      [7, 4, 2].forEach((s, i) => a.n(s + k - 12, i * 0.16, 0.22, { gain: 0.1, filter: 1800 }));
      a.chord([0, 4, 7].map(s => s + k - 12), 0.5, 0.8, { gain: 0.05, filter: 1600 });
    },
    countdown(a, v) {
      a.n([12, 12, 14][v], 0, 0.06, { wave: 'sine', gain: 0.07, attack: 0.002, filter: 4000, fixed: true, slide: false });
    },
    hurry(a) {
      a.n(19, 0, 0.05, { wave: 'sine', gain: 0.08, attack: 0.002, fixed: true, slide: false });
      a.n(19, 0.1, 0.05, { wave: 'sine', gain: 0.06, attack: 0.002, fixed: true, slide: false });
    },
    timeUp(a, v) {
      const k = [0, 2, -2][v];
      a.bell(12 + k, 0, 0.5, { gain: 0.11 });
      a.bell(7 + k, 0.22, 0.7, { gain: 0.1 });
    },
    star(a, v) {
      const k = [0, 2, 5][v];
      a.bell(16 + k, 0, 0.18, { gain: 0.1 });
      a.bell(23 + k, 0.04, 0.2, { gain: 0.05 });
    },
    points(a, v) {
      const k = [0, 2, -1][v];
      a.n(19 + k, 0, 0.06, { wave: a.theme.bell, gain: 0.08, slide: false });
      a.n(24 + k, 0.06, 0.16, { wave: a.theme.bell, gain: 0.08, slide: false });
    },
    win(a, v) {
      const k = [0, 2, -3][v];
      [0, 2, 4, 7, 9, 12].forEach((s, i) => a.n(s + k, i * 0.07, 0.22, { gain: 0.12 }));
      a.chord([0, 4, 7, 12].map(s => s + k), 0.45, 0.7, { gain: 0.06 });
      a.sparkle(0.5, { semi: k });
    },
    levelup(a, v) {
      const k = [0, 2, 5][v];
      [[0, 0], [4, 0.1], [7, 0.2], [12, 0.32]].forEach(([s, t]) => a.n(s + k, t, 0.3, { gain: 0.13 }));
      a.chord([7, 12, 16].map(s => s + k), 0.45, 0.8, { gain: 0.06, attack: 0.04 });
    },
    record(a, v) {
      const k = [0, 2, -2][v];
      [19, 16, 14, 12, 16, 19, 24].forEach((s, i) => a.bell(s + k, i * 0.06, 0.2, { gain: 0.08 }));
      a.chord([0, 4, 7].map(s => s + k), 0.42, 0.6, { gain: 0.05 });
    },
    achievement(a, v) {
      const k = [0, 3, -2][v];
      [[0, 0], [7, 0.12], [12, 0.24]].forEach(([s, t]) => a.n(s + k, t, 0.24, { gain: 0.12 }));
      a.chord([4, 7, 12, 16].map(s => s + k), 0.4, 0.9, { gain: 0.05, attack: 0.05 });
      a.sparkle(0.45); a.sparkle(0.65, { semi: 5 });
    },
  };

  // ---------- playback ----------
  function eventConf(id) { return { enabled: true, volume: 1, map: null, ...(studio.events[id] || {}) }; }

  function render(recipeId, variation, theme, volume) {
    const t = THEMES[theme];
    if (fxTheme !== t) applyThemeFx(t);
    RECIPES[recipeId](makeApi(t, sfxBus, volume), variation);
  }

  function pickVariation(id) {
    let v = Math.floor(Math.random() * VARIATIONS);
    if (v === lastVariation[id]) v = (v + 1) % VARIATIONS;
    lastVariation[id] = v;
    return v;
  }

  function duck(seconds) {
    if (!ctx || !prefs.music) return;
    const now = ctx.currentTime;
    duckGain.gain.cancelScheduledValues(now);
    duckGain.gain.setTargetAtTime(0.25, now, 0.05);
    duckGain.gain.setTargetAtTime(1, now + seconds, 0.4);
  }

  // ---------- narration clips ----------
  // Pre-recorded speech (Hebrew dictation words / sentences). Fetched + decoded through WebAudio (works with
  // the service-worker cache offline; no <audio> range requests). Speech is content, not an effect: it follows
  // the master volume but not the effects mute (same as the device text-to-speech it replaces), and ducks music.
  let speechSrc = null, speechToken = 0;
  const speechCache = new Map();
  function stopSpeech() {
    speechToken++;
    if (speechSrc) { try { speechSrc.stop(); } catch (e) { /* already stopped */ } speechSrc = null; }
  }
  function decode(c, ab) {
    return new Promise((ok, bad) => { const p = c.decodeAudioData(ab, ok, bad); if (p && p.then) p.then(ok, bad); });
  }
  // resolves true when the clip started, false when it could not play (caller falls back to device TTS)
  async function speakClip(url) {
    stopSpeech();
    const token = speechToken;
    const c = ensure();
    if (!c || typeof fetch !== 'function' || !c.createBufferSource || !c.decodeAudioData) return false;
    try {
      let buf = speechCache.get(url);
      if (!buf) {
        const res = await fetch(url);
        if (!res.ok) return false;
        buf = await decode(c, await res.arrayBuffer());
        speechCache.set(url, buf);
        if (speechCache.size > 40) speechCache.delete(speechCache.keys().next().value);
      }
      if (token !== speechToken) return true;          // another clip (or stop) came first
      const src = c.createBufferSource();
      const g = c.createGain();
      src.buffer = buf;
      g.gain.value = clamp(prefs.master * 1.3, 0.15, 1);
      src.connect(g); g.connect(c.destination);
      src.onended = () => { if (speechSrc === src) speechSrc = null; };
      speechSrc = src;
      src.start();
      duck(buf.duration + 0.3);
      return true;
    } catch (e) {
      return false;
    }
  }

  function play(id, o = {}) {
    const ev = EVENTS[id];
    if (!ev) return false;
    const conf = eventConf(id);
    if (!o.force && (!prefs.enabled || !conf.enabled)) return false;
    const now = Date.now();
    if (!o.force && lastPlayed[id] && now - lastPlayed[id] < ev.cooldown) return false;
    if (!ensure()) return false;
    if (activeVoices > MAX_VOICES && ev.low && !o.force) return false;
    lastPlayed[id] = now;
    const recipeId = conf.map && RECIPES[conf.map] ? conf.map : id;
    const variation = o.variation != null ? clamp(o.variation, 0, VARIATIONS - 1) : pickVariation(id);
    try {
      render(recipeId, variation, themeId(o.theme), clamp(conf.volume, 0, 1.5));
      if (ev.duck) duck(ev.duck);
      return true;
    } catch (e) { return false; }
  }

  // Timed games call this once per second with the seconds left.
  function tick(left) {
    if (left <= 0) return play('timeUp');
    if (left <= 3) return play('hurry');
    if (left <= 5) return play('countdown');
    return false;
  }

  // Renders one sound to an AudioBuffer (OfflineAudioContext) — used by tools/audio-preview.html to
  // export WAV files (marketing videos, store listing). Not used during play.
  function renderOffline(id, variation = 0, theme, seconds = 2.5) {
    const OAC = hasWindow() && (window.OfflineAudioContext || window.webkitOfflineAudioContext);
    if (!OAC || !EVENTS[id]) return Promise.resolve(null);
    const rate = 44100;
    const off = new OAC(2, Math.ceil(rate * seconds), rate);
    const t = THEMES[themeId(theme)];
    const saved = { ctx, sfxBus, noiseBuffer };
    try {
      ctx = off; noiseBuffer = null;
      const bus = off.createGain(); bus.gain.value = 0.9; bus.connect(off.destination);
      const d = off.createDelay(1), fb = off.createGain(), wet = off.createGain();
      d.delayTime.value = t.echoTime; fb.gain.value = t.echo * 0.8; wet.gain.value = t.echo;
      bus.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(off.destination);
      sfxBus = bus;
      const conf = eventConf(id);
      RECIPES[conf.map && RECIPES[conf.map] ? conf.map : id](makeApi(t, bus, 1), clamp(variation, 0, VARIATIONS - 1));
    } finally { ctx = saved.ctx; sfxBus = saved.sfxBus; noiseBuffer = saved.noiseBuffer; }
    return off.startRendering();
  }

  // ---------- background music (procedural loop) ----------
  let musicTimer = null, nextBar = 0, barIndex = 0, musicTheme = null, musicStopAt = 0;

  function scheduleBar(t, at) {
    const m = t.music;
    const beat = 60 / m.bpm;
    const chord = m.chords[barIndex % m.chords.length];
    const a = makeApi({ ...t, tempo: 1, transpose: t.transpose - 12, echo: 0 }, musicBus, 1);
    const offset = at - ctx.currentTime;
    // pad
    chord.forEach(s => a.n(s, offset, beat * 4, { wave: m.wave, gain: 0.05, attack: beat * 0.8, filter: 1200, fixed: true, slide: false }));
    a.n(chord[0] - 12, offset, beat * 4, { wave: 'sine', gain: 0.06, attack: 0.05, fixed: true, slide: false });
    // soft arpeggio (8ths), skipped notes keep it airy
    for (let i = 0; i < 8; i++) {
      if ((i + barIndex) % 3 === 2) continue;
      const s = chord[i % chord.length] + 12 + (i >= 4 ? 12 * (i % 2) : 0);
      a.n(s, offset + i * beat / 2, beat * 0.45, { wave: m.arp, gain: 0.025, attack: 0.01, filter: 2600, fixed: true, slide: false });
    }
    barIndex++;
    return beat * 4;
  }

  function musicLoop() {
    if (!ctx) return;
    if (musicStopAt && ctx.currentTime > musicStopAt) {
      stopMusic(); musicStopAt = 0; musicTheme = null;
      setTimeout(syncMusic, 900); // a preview ended: resume the user's own music if it is on
      return;
    }
    const t = THEMES[musicTheme || themeId()];
    if (nextBar < ctx.currentTime - 0.1) nextBar = ctx.currentTime + 0.05; // tab was throttled
    while (nextBar < ctx.currentTime + 1.2) nextBar += scheduleBar(t, nextBar);
  }

  function startMusic(themeOverride, seconds) {
    if (!ensure()) return false;
    stopMusicNow();
    musicTheme = themeOverride || null;
    musicStopAt = seconds ? ctx.currentTime + seconds : 0;
    barIndex = 0;
    nextBar = ctx.currentTime + 0.1;
    ramp(musicBus.gain, 0.0001, 0.01);
    ramp(musicBus.gain, musicLevel(), 1.2); // fade in
    musicLoop();
    musicTimer = setInterval(musicLoop, 250);
    return true;
  }
  function stopMusicNow() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }
  function stopMusic() {
    stopMusicNow();
    if (ctx && musicBus) ramp(musicBus.gain, 0.0001, 0.6); // fade out
  }
  function syncMusic() {
    const want = prefs.enabled && prefs.music;
    if (want && !musicTimer && ctx) startMusic();
    if (!want && musicTimer && !musicStopAt) stopMusic();
  }

  // ---------- lifecycle: autoplay unlock, background tabs ----------
  if (typeof document !== 'undefined' && document.addEventListener) {
    const unlock = () => { if (ensure()) syncMusic(); };
    ['pointerdown', 'touchend', 'keydown'].forEach(e =>
      document.addEventListener(e, unlock, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      try { document.hidden ? ctx.suspend() : ctx.resume(); } catch (e) { /* ignore */ }
    });
  }

  return {
    EVENTS, THEMES, CATEGORIES, VARIATIONS, LICENSE, STUDIO_DEFAULTS,
    ensure, play, tick, duck, renderOffline, speakClip, stopSpeech,
    preview(id, variation, theme) { return play(id, { force: true, variation, theme }); },
    configure(next = {}) {
      if (typeof next.enabled === 'boolean') prefs.enabled = next.enabled;
      if (typeof next.master === 'number') prefs.master = clamp(next.master, 0, 1);
      if (typeof next.sfx === 'number') prefs.sfx = clamp(next.sfx, 0, 1);
      if (typeof next.musicVolume === 'number') prefs.musicVolume = clamp(next.musicVolume, 0, 1);
      if (typeof next.music === 'boolean') prefs.music = next.music;
      if (typeof next.theme === 'string') prefs.theme = next.theme;
      if (ctx) {
        ramp(master.gain, prefs.enabled ? prefs.master : 0);
        ramp(sfxBus.gain, sfxLevel());
        if (musicTimer) ramp(musicBus.gain, musicLevel());
        applyThemeFx();
      }
      syncMusic();
    },
    get prefs() { return { ...prefs }; },
    get theme() { return themeId(); },
    startMusic: () => startMusic(),
    stopMusic,
    previewMusic(theme, seconds = 12) { return startMusic(theme, seconds); },
    get musicPlaying() { return !!musicTimer; },
    // ---- Studio (admin) ----
    getStudio() { return JSON.parse(JSON.stringify(studio)); },
    setStudio(patch = {}) {
      if (patch.defaultTheme && THEMES[patch.defaultTheme]) studio.defaultTheme = patch.defaultTheme;
      if (typeof patch.sfxLevel === 'number') studio.sfxLevel = clamp(patch.sfxLevel, 0, 1.5);
      if (typeof patch.musicLevel === 'number') studio.musicLevel = clamp(patch.musicLevel, 0, 1.5);
      saveStudio(); applyThemeFx();
      if (ctx) { ramp(sfxBus.gain, sfxLevel()); if (musicTimer) ramp(musicBus.gain, musicLevel()); }
    },
    setEvent(id, patch = {}) {
      if (!EVENTS[id]) return;
      const cur = { ...(studio.events[id] || {}) };
      if (typeof patch.enabled === 'boolean') cur.enabled = patch.enabled;
      if (typeof patch.volume === 'number') cur.volume = clamp(patch.volume, 0, 1.5);
      if ('map' in patch) cur.map = patch.map && RECIPES[patch.map] && patch.map !== id ? patch.map : null;
      studio.events[id] = cur;
      saveStudio();
    },
    resetStudio() {
      studio = { ...STUDIO_DEFAULTS, events: { ...STUDIO_DEFAULTS.events } };
      try { localStorage.removeItem('brainx-audio-studio'); } catch (e) { /* ignore */ }
      applyThemeFx();
      if (ctx) { ramp(sfxBus.gain, sfxLevel()); if (musicTimer) ramp(musicBus.gain, musicLevel()); }
    },
    exportStudio() { return JSON.stringify(studio, null, 2); },
    eventConfig: eventConf,
    hasRecipe(id, theme) { return !!RECIPES[id] && !!THEMES[theme]; },
    get activeVoices() { return activeVoices; },
  };
})();
