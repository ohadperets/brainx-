#!/usr/bin/env node
// BrainX audio check — the deterministic part of the /game-audio requirements.
// Run alone (`node tools/audio-check.mjs`) or through the smoke test, which runs in CI before every deploy.
//
// Fails when:
//   1. code plays a sound id that is not registered in AudioManager.EVENTS
//   2. anything outside core/audio.js creates an AudioContext or an <audio>/Audio element
//   3. a theme × event × variation fails to render (rendered against a mock WebAudio graph)
//   4. background music fails to schedule in any theme
//   5. a game that ends with finishGame() gives no answer feedback (playSound), or a timed game
//      (a countdown `timeLeft--` / `left--`) does not call AudioManager.tick()
//   6. an audio file is bundled without an entry in docs/audio/LICENSES.md

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// ---------- mock WebAudio (records how many nodes each sound creates) ----------
function mockAudio() {
  const stats = { nodes: 0, started: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(v) {
    if (!(v > 0)) throw new Error('exponentialRamp to non-positive value ' + v); }, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = extra => { stats.nodes++; return { connect() {}, disconnect() {}, gain: param(), frequency: param(), detune: param(), Q: param(),
    delayTime: param(), type: '', start() { stats.started++; }, stop() {}, onended: null, buffer: null, ...extra }; };
  class AudioContext {
    constructor() { this.currentTime = 0; this.sampleRate = 44100; this.state = 'running'; this.destination = node(); }
    createGain() { return node(); } createOscillator() { return node(); } createBiquadFilter() { return node(); }
    createDelay() { return node(); } createBufferSource() { return node(); }
    createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
    resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); }
  }
  return { AudioContext, stats };
}

function loadAudioManager() {
  const { AudioContext, stats } = mockAudio();
  const store = new Map();
  const timers = [];
  const ctx = {
    window: null, AudioContext, Math, JSON, Date, Promise, Float32Array, console,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    document: { addEventListener() {}, hidden: false },
    setInterval: (fn) => { timers.push(fn); return timers.length; }, clearInterval() {}, setTimeout: () => 0,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('core/audio.js') + '\nthis.AudioManager = AudioManager;', ctx, { filename: 'core/audio.js' });
  return { AM: ctx.AudioManager, stats, timers };
}

// ---------- the checks ----------
export function runAudioChecks() {
  const failures = [];
  const { AM, stats, timers } = loadAudioManager();
  const events = Object.keys(AM.EVENTS);
  const themes = Object.keys(AM.THEMES);

  // 3. every theme × event × variation renders
  for (const theme of themes) for (const id of events) for (let v = 0; v < AM.VARIATIONS; v++) {
    const before = stats.nodes;
    let ok = false;
    try { ok = AM.preview(id, v, theme); } catch (e) { failures.push(`audio: ${theme}/${id}/v${v} threw: ${e.message}`); continue; }
    if (!ok) failures.push(`audio: ${theme}/${id}/v${v} did not play`);
    else if (stats.nodes === before) failures.push(`audio: ${theme}/${id}/v${v} produced no sound nodes`);
    else if (stats.nodes - before > 160) failures.push(`audio: ${theme}/${id}/v${v} is too heavy (${stats.nodes - before} nodes)`);
  }
  for (const id of events) if (!AM.hasRecipe(id, 'modern')) failures.push(`audio: event "${id}" has no recipe`);

  // mute + per-event disable are respected
  AM.configure({ enabled: false });
  if (AM.play('correct', { variation: 0 })) failures.push('audio: plays while muted');
  AM.configure({ enabled: true });
  AM.setEvent('wrong', { enabled: false });
  if (AM.play('wrong')) failures.push('audio: plays a sound disabled in the Studio');
  AM.resetStudio();
  // anti-overlap: the same event twice inside its cooldown plays once
  AM.play('tap'); if (AM.play('tap')) failures.push('audio: cooldown does not prevent overlapping taps');

  // 4. music schedules in every theme
  for (const theme of themes) {
    const before = stats.nodes;
    try { AM.previewMusic(theme, 5); timers.at(-1)?.(); } catch (e) { failures.push(`audio: music ${theme} threw: ${e.message}`); }
    if (stats.nodes === before) failures.push(`audio: music ${theme} scheduled nothing`);
    AM.stopMusic();
  }

  // 1. + 2. + 5. static source checks
  const files = ['app.js', 'content-imports.js', ...fs.readdirSync(path.join(ROOT, 'core')).filter(f => f.endsWith('.js')).map(f => 'core/' + f)];
  for (const f of files) {
    const src = read(f).replace(/^\s*\/\/.*$/gm, ''); // ignore comment lines (docs mention example ids)
    for (const m of src.matchAll(/(?:playSound|AudioManager\.(?:play|preview))\(([^)]*)\)/g)) {
      for (const lit of m[1].matchAll(/'([^']+)'|"([^"]+)"/g)) {
        const id = lit[1] || lit[2];
        if (!events.includes(id)) failures.push(`audio: ${f} plays unknown sound "${id}" (add it to AudioManager.EVENTS)`);
      }
    }
    if (f !== 'core/audio.js' && /new\s+(?:window\.)?(?:webkit)?AudioContext|new\s+Audio\s*\(|createElement\(\s*['"]audio['"]/.test(src)) {
      failures.push(`audio: ${f} creates its own audio — use playSound()/AudioManager (core/audio.js)`);
    }
    if (/finishGame\(\{/.test(src) && f !== 'core/game-kit.js' && !/playSound\(/.test(src)) {
      failures.push(`audio: ${f} ends games with finishGame() but never gives answer feedback (playSound)`);
    }
    // timed games: every countdown loop must call AudioManager.tick
    for (const m of src.matchAll(/(\w+(?:\.\w+)?)\.(timeLeft|left)--/g)) {
      const win = src.slice(m.index, m.index + 400);
      if (!/AudioManager\.tick\(/.test(win)) failures.push(`audio: ${f} countdown "${m[0]}" does not call AudioManager.tick()`);
    }
  }

  // 6. bundled audio files must be licensed
  const licenses = fs.existsSync(path.join(ROOT, 'docs/audio/LICENSES.md')) ? read('docs/audio/LICENSES.md') : '';
  const SKIP_DIRS = new Set(['node_modules', '.git', 'android', 'dist', 'marketing', 'AndroidApp', 'www']); // www = generated copy (build-web)
  (function walk(dir) {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name)) continue;
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) walk(rel);
      else if (/\.(mp3|ogg|wav|m4a|aac|flac|opus|webm)$/i.test(e.name) && !licenses.includes(rel)) {
        failures.push(`audio: ${rel} is bundled but not listed in docs/audio/LICENSES.md`);
      }
    }
  })('');

  return { failures, summary: `${themes.length} themes × ${events.length} events × ${AM.VARIATIONS} variations` };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { failures, summary } = runAudioChecks();
  if (failures.length) {
    console.log(`❌ audio check: ${failures.length} problem(s)`);
    failures.forEach(f => console.log(' - ' + f));
    process.exit(1);
  }
  console.log(`✅ audio check passed (${summary})`);
}
