#!/usr/bin/env node
// BrainX smoke test — loads the whole app in a Node VM with a stubbed DOM, then
// opens every route (for grade 3 and grade 6, every subject) and checks that
// nothing throws and that no screen timers are left running after leaving.
//
// Usage: node tools/smoke.mjs            (exit code 1 on failure)
// No dependencies. This is not a visual test — it catches crashes and wiring bugs.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { runAudioChecks } from './audio-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// ---------- minimal DOM ----------
function makeElement(id = '') {
  const el = {
    id, tagName: 'DIV', value: '', textContent: '', innerHTML: '', className: '',
    style: {}, dataset: {}, children: [], childNodes: [], disabled: false, checked: false,
    scrollTop: 0, offsetWidth: 300, offsetHeight: 300, clientWidth: 300, clientHeight: 300,
    parentNode: null, parentElement: null, nextSibling: null, firstChild: null,
    classList: {
      _s: new Set(),
      add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); },
      toggle(c, f) { const on = f === undefined ? !this._s.has(c) : f; on ? this._s.add(c) : this._s.delete(c); return on; },
      contains(c) { return this._s.has(c); },
    },
    appendChild(c) { this.children.push(c); if (c) c.parentNode = this; return c; },
    insertBefore(c) { this.children.push(c); return c; },
    removeChild(c) { return c; }, remove() {}, replaceWith() {},
    setAttribute(k, v) { this['attr_' + k] = v; }, getAttribute(k) { return this['attr_' + k] ?? null; },
    removeAttribute() {}, hasAttribute() { return false; },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    querySelector: () => makeElement(), querySelectorAll: () => [],
    getElementsByClassName: () => [], getElementsByTagName: () => [],
    closest: () => null, matches: () => false, contains: () => false,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40, x: 0, y: 0 }),
    focus() {}, blur() {}, click() {}, select() {}, scrollIntoView() {}, scrollTo() {},
    animate: () => ({ onfinish: null, cancel() {} }),
    cloneNode() { return makeElement(); },
  };
  return el;
}

function makeContext() {
  const els = new Map();
  const getEl = id => { if (!els.has(id)) els.set(id, makeElement(id)); return els.get(id); };
  const store = new Map();
  const timers = { set: 0 };
  const document = {
    getElementById: getEl,
    querySelector: () => makeElement(), querySelectorAll: () => [],
    getElementsByClassName: () => [], getElementsByTagName: () => [],
    createElement: tag => Object.assign(makeElement(), { tagName: String(tag).toUpperCase() }),
    createTextNode: t => ({ textContent: t }),
    addEventListener() {}, removeEventListener() {},
    body: makeElement('body'), documentElement: makeElement('html'), head: makeElement('head'),
    readyState: 'complete', hidden: false,
  };
  const historyStack = [];
  const ctx = {
    console: { log() {}, info() {}, warn() {}, error: (...a) => ctx.__errors.push(a.join(' ')) },
    __errors: [],
    document,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k),
      clear: () => store.clear(), key: i => [...store.keys()][i] ?? null, get length() { return store.size; },
    },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { pathname: '/', hash: '', href: 'http://localhost/', search: '', reload() {} },
    history: {
      pushState: (s) => historyStack.push(s), replaceState() {}, back() {}, go() {},
      get length() { return historyStack.length; },
    },
    navigator: { onLine: true, userAgent: 'node', vibrate: () => true },
    speechSynthesis: { speak() {}, cancel() {}, getVoices: () => [], addEventListener() {}, onvoiceschanged: null },
    SpeechSynthesisUtterance: function (t) { this.text = t; },
    AudioContext: function () {
      const node = () => ({ connect() { return node(); }, disconnect() {}, start() {}, stop() {},
        frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
        gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} },
        type: 'sine', Q: { value: 0 } });
      return { state: 'running', currentTime: 0, destination: {}, resume() {},
        createOscillator: node, createGain: node, createBiquadFilter: node };
    },
    // timers never fire in the smoke test; we only count what is left registered
    setTimeout: () => ++timers.set, clearTimeout() {}, setInterval: () => ++timers.set, clearInterval() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    alert() {}, confirm: () => true, prompt: () => null,
    fetch: () => Promise.reject(new Error('offline')),
    innerWidth: 400, innerHeight: 800, scrollTo() {},
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    addEventListener() {}, removeEventListener() {},
    Date, Math, JSON, Promise, Array, Object, String, Number, Set, Map, URL, Intl, RegExp, Error,
    parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
  };
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  return { ctx, store };
}

// ---------- load the app ----------
// the same classic scripts, in the same order, as index.html (module scripts = Firebase, skipped)
const SCRIPTS = [...read('index.html').matchAll(/<script\s+src="([^"]+)"><\/script>/g)].map(m => m[1]);
const failures = [];

function load(ctx) {
  for (const f of SCRIPTS) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    vm.runInContext(read(f), ctx, { filename: f });
  }
}

// routes = every `case '...':` inside navigate()
const appSrc = read('app.js');
const navStart = appSrc.indexOf('function navigate(');
const navEnd = appSrc.indexOf('\nfunction goBack(');
const routes = [...new Set([...appSrc.slice(navStart, navEnd).matchAll(/case '([^']+)':/g)].map(m => m[1]))];
// routes that need extra context to make sense in isolation
const SKIP = new Set(['lesson-detail', 'dictation-session', 'grade6-word-match', 'word-match-session']);

function run(grade) {
  const { ctx, store } = makeContext();
  // a legacy user saved by an older version (grade 5 → should become 6)
  const legacy = JSON.parse(read('tools/fixtures/legacy-users.json'));
  store.set('brainx-users', JSON.stringify(legacy.users.map(u => ({ ...u, grade: grade === 6 ? 5 : 2 }))));
  store.set('brainx-currentUser', legacy.users[0].id);
  store.set('brainx-progress-' + legacy.users[0].id, JSON.stringify(legacy.progress));
  try { load(ctx); } catch (e) { failures.push(`[g${grade}] load: ${e.message}`); return; }

  const exec = code => vm.runInContext(code, ctx);
  try {
    exec(`selectUser(${JSON.stringify(legacy.users[0].id)})`);
  } catch (e) { failures.push(`[g${grade}] selectUser: ${e.message}`); return; }
  const g = exec('normalizeGrade(profile.grade)');
  if (g !== grade) failures.push(`[g${grade}] legacy grade migrated to ${g}, expected ${grade}`);

  let opened = 0;
  for (const subject of ['hebrew', 'english', 'math']) {
    for (const route of routes) {
      if (SKIP.has(route)) continue;
      if (route.startsWith('admin')) { exec('isAdminLoggedIn = true'); }
      try {
        exec(`navigate(${JSON.stringify(route)}, ${JSON.stringify(subject)})`);
        opened++;
      } catch (e) {
        failures.push(`[g${grade}/${subject}] navigate('${route}'): ${e.message}`);
      }
      try {
        exec(`navigate('home')`);
        const left = exec('T.pending()');
        if (left) failures.push(`[g${grade}/${subject}] ${left} timer(s) still running after leaving '${route}'`);
      } catch (e) {
        failures.push(`[g${grade}/${subject}] back home from '${route}': ${e.message}`);
      }
    }
  }

  // flows that prepare their own state and then open a screen must record history
  // (so Back returns to the menu they came from)
  const flows = [
    ['dictation', 'startTestPrepDictation', 'dictation-session', 'english'],
    ['dictation-general', 'startGeneralDictation', 'dictation-session', 'english'],
    ['dictation-general', 'startGeneralWordMatch', 'word-match-session', 'english'],
    ['grade6-dictation', 'startGrade6WordMatch', 'grade6-word-match', 'english'],
  ];
  for (const [menu, fn, expected, subject] of flows) {
    // grade 3 has no grade-6 dictation and no general dictation list (those buttons are hidden)
    if (grade !== 6 && (menu.startsWith('grade6') || menu === 'dictation-general')) continue;
    try {
      exec(`navigate('home'); navigate(${JSON.stringify(menu)}, ${JSON.stringify(subject)}); ${fn}();`);
      const [screen, back] = exec('[currentScreen, (screenHistory[screenHistory.length - 1] || {}).screen]');
      if (screen !== expected) failures.push(`[g${grade}] ${fn}() opened '${screen}', expected '${expected}'`);
      if (back !== menu) failures.push(`[g${grade}] ${fn}(): Back would go to '${back}', expected '${menu}'`);
    } catch (e) { failures.push(`[g${grade}] ${fn}(): ${e.message}`); }
  }
  exec(`navigate('home')`);

  // every migrated game must end on the shared results card and award 0–3 stars
  const endings = [
    // [route, subject, end call, grades]
    ['quiz', 'hebrew', 'showQuizResults()', [3, 6]],
    ['balloon-pop', 'english', 'endBalloonPop()', [3, 6]],
    ['game-race', 'english', 'endRace()', [3, 6]],
    ['game-scramble', 'hebrew', 'endScramble()', [3, 6]],
    ['game-speed-math', 'math', 'endSpeedMath()', [3, 6]],
    ['game-fill-blank', 'hebrew', 'endFillBlank()', [3, 6]],
    ['game-true-false', 'math', 'endTrueFalse()', [3, 6]],
    ['game-match-drag', 'english', 'endMatchDrag()', [3, 6]],
    ['game-spelling', 'english', 'endSpelling()', [6]],
    ['game-word-problems', 'math', 'endWordProblems()', [6]],
    ['geometry-quiz', 'math', 'showGeoResults()', [6]],
    ['multiplication-quiz', 'math', 'showMulResults()', [3]],
    ['exam-review-play', 'math', 'endExamReview()', [3]],
    ['root-play', 'hebrew', 'endRoot()', [3]],
    ['big-exam-grammar', 'english', 'showGrammarResults()', [6]],
    ['math-big-natural', 'math', 'showMathNaturalResults()', [6]],
  ];
  let endingsChecked = 0;
  for (const [route, subject, endCall, grades] of endings) {
    if (!grades.includes(grade)) continue;
    endingsChecked++;
    try {
      const r = exec(`(() => {
        navigate('home'); navigate(${JSON.stringify(route)}, ${JSON.stringify(subject)});
        lastFinishedGame = null;
        const before = progress.stars;
        ${endCall};
        return [!!lastFinishedGame, progress.stars - before, !!document.getElementById('results-overlay')];
      })()`);
      if (!r[0]) failures.push(`[g${grade}] ${endCall} did not call finishGame()`);
      if (r[1] < 0 || r[1] > 3 || Number.isNaN(r[1])) failures.push(`[g${grade}] ${endCall} awarded ${r[1]} stars (expected 0–3)`);
    } catch (e) { failures.push(`[g${grade}] ${endCall}: ${e.message}`); }
  }
  exec(`navigate('home')`);

  // חזרה למבחן: every subject with exams shows the card, subjects without hide it; a full run of every
  // part ends with the right score and the passage travels with its part; Back returns to the exam list.
  for (const subj of ['hebrew', 'english', 'math']) try {
    const r = exec(`(() => {
      const subj = ${JSON.stringify(subj)};
      navigate('home'); navigate('subject', subj);
      const card = document.getElementById('subject-features').innerHTML.includes("navigate('exam-review')");
      navigate('exam-review', subj);
      const exams = examReviewExams(subj);
      const out = { card, exams: exams.length, bad: [] };
      for (const ex of exams) for (const part of [...ex.parts.map(p => p.id), 'all']) {
        startExamReview(ex.id, part);
        if (currentSubject !== subj) out.bad.push(ex.id + '/' + part + ': subject ' + currentSubject);
        const back = (screenHistory[screenHistory.length - 1] || {}).screen;
        if (back !== 'exam-review') out.bad.push(ex.id + '/' + part + ': back → ' + back);
        const n = examReviewState.questions.length;
        let k = 0;
        while (examReviewState.current < n && k++ < 500) {
          const q = examReviewState.questions[examReviewState.current];
          if (q.passage && q.partIndex === 0 && !document.getElementById('er-question').innerHTML.includes('er-passage'))
            out.bad.push(ex.id + '/' + part + ': passage not shown');
          const pick = examReviewState.current % 3 === 0 ? (q.options.indexOf(q.answer) + 1) % q.options.length : q.options.indexOf(q.answer);
          answerExamReview(pick);
          nextExamReviewQuestion();
        }
        const want = n - Math.ceil(n / 3);
        if (!lastFinishedGame || lastFinishedGame.correct !== want || lastFinishedGame.total !== n)
          out.bad.push(ex.id + '/' + part + ': got ' + (lastFinishedGame && lastFinishedGame.correct) + '/' + n + ', want ' + want);
        if (examReviewState.mistakes.length !== n - want) out.bad.push(ex.id + '/' + part + ': mistakes ' + examReviewState.mistakes.length);
        navigate('exam-review', subj);
      }
      navigate('home');
      return out;
    })()`);
    const want = exec(`(typeof EXAM_REVIEW === "undefined" ? [] : ((EXAM_REVIEW[${grade}] || {})[${JSON.stringify(subj)}] || [])).length`);
    if (r.exams !== want) failures.push(`[g${grade}] ${subj}: expected ${want} exams, found ${r.exams}`);
    if (r.exams && !r.card) failures.push(`[g${grade}] ${subj} subject screen has no חזרה למבחן card`);
    if (!r.exams && r.card) failures.push(`[g${grade}] ${subj}: חזרה למבחן card shown without exams`);
    if (grade === 3 && subj === 'math' && r.exams !== 6) failures.push(`[g3] math: expected 6 exams, found ${r.exams}`);
    r.bad.forEach(b => failures.push(`[g${grade}] ${subj} exam review ${b}`));
    if (r.exams) console.log(`grade ${grade}: חזרה למבחן ${subj} — ${r.exams} exams played through (every part + full exam)`);
  } catch (e) { failures.push(`[g${grade}] ${subj} exam review: ${e.message}`); }
  exec(`navigate('home')`);

  // מדעים — חזרה למבחן: not a subject tab (science isn't in ALL_SUBJECTS), just a standalone home-screen
  // card shown for grade 6 while science exam-review content exists. Same play-through check as above,
  // entered from the home card instead of a subject screen.
  try {
    const r = exec(`(() => {
      navigate('home');
      const card = document.getElementById('home-science-card').style.display !== 'none';
      navigate('exam-review', 'science');
      const exams = examReviewExams('science');
      const out = { card, exams: exams.length, bad: [] };
      for (const ex of exams) for (const part of [...ex.parts.map(p => p.id), 'all']) {
        startExamReview(ex.id, part);
        if (currentSubject !== 'science') out.bad.push(ex.id + '/' + part + ': subject ' + currentSubject);
        const back = (screenHistory[screenHistory.length - 1] || {}).screen;
        if (back !== 'exam-review') out.bad.push(ex.id + '/' + part + ': back → ' + back);
        const n = examReviewState.questions.length;
        let k = 0;
        while (examReviewState.current < n && k++ < 500) {
          const q = examReviewState.questions[examReviewState.current];
          const pick = examReviewState.current % 3 === 0 ? (q.options.indexOf(q.answer) + 1) % q.options.length : q.options.indexOf(q.answer);
          answerExamReview(pick);
          nextExamReviewQuestion();
        }
        const want = n - Math.ceil(n / 3);
        if (!lastFinishedGame || lastFinishedGame.correct !== want || lastFinishedGame.total !== n)
          out.bad.push(ex.id + '/' + part + ': got ' + (lastFinishedGame && lastFinishedGame.correct) + '/' + n + ', want ' + want);
        if (examReviewState.mistakes.length !== n - want) out.bad.push(ex.id + '/' + part + ': mistakes ' + examReviewState.mistakes.length);
        navigate('exam-review', 'science');
      }
      navigate('home');
      return out;
    })()`);
    const want = exec(`(typeof EXAM_REVIEW === "undefined" ? [] : ((EXAM_REVIEW[${grade}] || {}).science || [])).length`);
    if (r.exams !== want) failures.push(`[g${grade}] science: expected ${want} exams, found ${r.exams}`);
    if (grade === 6 && r.exams && !r.card) failures.push(`[g${grade}] science: home screen has no חזרה למבחן card`);
    if (!(grade === 6 && r.exams) && r.card) failures.push(`[g${grade}] science: home card shown without exams / wrong grade`);
    r.bad.forEach(b => failures.push(`[g${grade}] science exam review ${b}`));
    if (r.exams) console.log(`grade ${grade}: חזרה למבחן science — ${r.exams} exams played through (every part + full exam)`);
  } catch (e) { failures.push(`[g${grade}] science exam review: ${e.message}`); }
  exec(`navigate('home')`);

  // הכתבה לפי שורש (core/heb-roots.js): grade-3 only; pack data is consistent; every activity plays
  // through with right answers (100%) and with every 2nd answer wrong; typed answers are judged exactly;
  // the hub / learn / paper screens render; Back from an activity returns to the hub.
  try {
    const r = exec(`(() => {
      const out = { pack: !!rootPack(), bad: [], played: [] };
      if (!out.pack) return out;
      const pack = rootPack();
      const plain = new Set(pack.words.map(w => w.w));
      if (plain.size !== pack.words.length) out.bad.push('duplicate words');
      for (const w of pack.words) {
        if (rtPlain(w.n) !== w.w) out.bad.push('niqqud ' + w.n + ' ≠ ' + w.w);
        if (!rtMark(w.w).includes('rt-root') || (rtMark(w.w).match(/rt-root/g) || []).length !== 3) out.bad.push('root letters not found in ' + w.w);
        if (!pack.cats[w.cat]) out.bad.push('bad category ' + w.w);
        if (w.s.length < 2 || w.s.some(x => x.split('___').length !== 2)) out.bad.push('sentence blank ' + w.w);
        if (new Set(rtDistractors(w.w)).size < 3) out.bad.push('fewer than 3 misspellings for ' + w.w);
        if (rtDistractors(w.w).some(x => plain.has(x))) out.bad.push('misspelling is a real family word: ' + w.w);
        if (!rtAccepts(w, w.n) || !rtAccepts(w, ' ' + w.w + ' ') || rtAccepts(w, w.w + 'ה')) out.bad.push('rtAccepts wrong for ' + w.w);
      }
      for (const x of pack.sounds) if (!x.o.includes(x.a) || x.s.split('___').length !== 2 || x.o.some(o => !pack.soundWhy[o])) out.bad.push('sound item ' + x.s);
      for (const x of pack.riddles) if (!rtWord(x.a)) out.bad.push('riddle answer ' + x.a);
      if (rtTip('קרה', 'קרא').indexOf('א׳') < 0 || rtTip('כוראת', 'קוראת').indexOf('ק׳') < 0 || rtTip('קרתי', 'קראתי').indexOf('א׳') < 0) out.bad.push('tips');
      navigate('home'); navigate('subject', 'hebrew');
      if (!document.getElementById('subject-features').innerHTML.includes("navigate('root-hub'")) out.bad.push('no card on the Hebrew screen');
      navigate('root-hub', 'hebrew');
      if (!document.getElementById('rt-hub').innerHTML.includes("startRoot('test')")) out.bad.push('hub has no mock test');
      navigate('root-learn', 'hebrew');
      if ((document.getElementById('rt-learn').innerHTML.match(/class="rt-card"/g) || []).length !== pack.words.length) out.bad.push('learn screen cards');
      navigate('root-paper', 'hebrew');
      if ((document.getElementById('rt-paper').innerHTML.match(/<li>/g) || []).length !== 10) out.bad.push('paper list');
      const answerRight = q => {
        if (q.type === 'choice') return rtChoose(q.answer);
        if (q.type === 'type') { document.getElementById('rt-input').value = q.word.n; return rtCheckTyped(); }
        if (q.type === 'build') return rtBuildType(q.word.w);
      };
      const answerWrong = q => {
        if (q.type === 'choice') return rtChoose((q.answer + 1) % q.options.length);
        if (q.type === 'type') { const at = rootState.current; for (let t = 0; t < 2 && !rootState.answered && rootState.current === at; t++) { document.getElementById('rt-input').value = q.word.w.replace('א', 'ה'); rtCheckTyped(); } return; }
        if (q.type === 'build') { for (let t = 0; t < 2 && !rootState.answered; t++) { rootState.built = []; q.tiles.forEach(x => { x.used = false; }); const wrong = q.tiles.map((x, i) => i).filter(i => !q.word.w.includes(q.tiles[i].c) || true).slice(0, q.word.w.length); if (wrong.map(i => q.tiles[i].c).join('') === q.word.w) wrong.reverse(); wrong.forEach(i => rtTile(i)); } }
      };
      for (const mode of Object.keys(ROOT_MODES).filter(m => m !== 'speed')) for (const pass of ['right', 'half']) {
        navigate('root-hub', 'hebrew');
        startRoot(mode);
        if ((screenHistory[screenHistory.length - 1] || {}).screen !== 'root-hub') out.bad.push(mode + ': back does not return to the hub');
        const n = rootState.questions.length;
        if (n !== ROOT_MODES[mode].n) out.bad.push(mode + ': ' + n + ' questions');
        lastFinishedGame = null;
        let k = 0, wrongs = 0;
        while (rootState.current < n && k++ < 200) {
          const q = rootState.questions[rootState.current];
          if (q.type === 'choice' && (q.options[q.answer] == null || new Set(q.options).size !== q.options.length)) out.bad.push(mode + ': bad options ' + JSON.stringify(q.options));
          const i = rootState.current;
          if (pass === 'half' && i % 2 === 1) { answerWrong(q); wrongs++; } else answerRight(q);
          if (mode === 'test') continue;          // the exam moves on by itself
          if (!rootState.answered) out.bad.push(mode + ': question ' + i + ' not finished');
          nextRootQuestion();
        }
        const want = n - wrongs;
        if (!lastFinishedGame || lastFinishedGame.correct !== want || lastFinishedGame.total !== n)
          out.bad.push(mode + '/' + pass + ': got ' + (lastFinishedGame && lastFinishedGame.correct) + '/' + (lastFinishedGame && lastFinishedGame.total) + ', want ' + want + '/' + n);
        else out.played.push(mode);
      }
      // speed: start, answer a few, end
      navigate('root-hub', 'hebrew'); startRoot('speed'); rtSpeedStart();
      for (let i = 0; i < 6; i++) { const it = rootState.item; rootState.locked = false; rtSpeedAnswer(i % 3 ? it.right : !it.right); rtSpeedNext(); }
      lastFinishedGame = null; endRootSpeed();
      if (!lastFinishedGame || lastFinishedGame.correct !== 4 || lastFinishedGame.total !== 6) out.bad.push('speed: ' + JSON.stringify(lastFinishedGame && [lastFinishedGame.correct, lastFinishedGame.total]));
      else out.played.push('speed');
      for (let i = 0; i < 300; i++) { const it = rtSpeedItem(); if (it.right !== (it.shown === it.word.w)) out.bad.push('speed item'); }
      navigate('home');
      return out;
    })()`);
    if (grade === 3 && !r.pack) failures.push('[g3] no root dictation pack for grade 3');
    if (grade === 6 && r.pack) failures.push('[g6] root dictation pack shown to grade 6');
    r.bad.forEach(b => failures.push(`[g${grade}] root dictation: ${b}`));
    // narration clips: every clip the pack needs is in the manifest and on disk
    if (r.pack) {
      const v = exec(`(() => { const p = rootPack(); const m = typeof ROOT_VOICE !== 'undefined' && ROOT_VOICE.packs[p.id];
        return { m: !!m, base: m && m.base, need: rtClips(p).map(c => c.key), have: m ? m.keys : [],
                 urls: p.words.every(w => rtClipUrl('word', w.n) && rtClipUrl('slow', w.n) && w.s.every(s => rtClipUrl('say', rtClipText(w, s)))) }; })()`);
      if (!v.m) failures.push(`[g${grade}] root dictation: no narration clips (run node tools/build-root-voice.mjs)`);
      else {
        const missing = v.need.filter(k => !v.have.includes(k) || !fs.existsSync(path.join(ROOT, v.base, k + '.mp3')));
        if (missing.length) failures.push(`[g${grade}] root dictation: ${missing.length} narration clip(s) missing — run node tools/build-root-voice.mjs`);
        if (!v.urls) failures.push(`[g${grade}] root dictation: rtClipUrl misses a clip`);
      }
    }
    if (r.pack) console.log(`grade ${grade}: הכתבה לפי שורש — played ${r.played.length} rounds (${[...new Set(r.played)].join(', ')})`);
  } catch (e) { failures.push(`[g${grade}] root dictation: ${e.message}`); }
  exec(`navigate('home')`);

  // star rule
  try {
    const got = exec('[starsFor(0), starsFor(49), starsFor(50), starsFor(74), starsFor(75), starsFor(89), starsFor(90), starsFor(100)].join(",")');
    if (got !== '0,0,1,1,2,2,3,3') failures.push(`[g${grade}] starsFor thresholds wrong: ${got}`);
  } catch (e) { failures.push(`[g${grade}] starsFor: ${e.message}`); }

  // sound settings: defaults load for legacy users and mute persists
  try {
    const r = exec(`(() => { const a = settings.sound; toggleSound(); const b = loadSettings().sound; toggleSound(); return [a, b, loadSettings().sound]; })()`);
    if (r.join(',') !== 'true,false,true') failures.push(`[g${grade}] mute toggle/persist wrong: ${r}`);
  } catch (e) { failures.push(`[g${grade}] sound settings: ${e.message}`); }

  // ---- R3: levels, XP, migration, registry, generated content ----
  try {
    const curve = exec('[1,2,3,4,5,10].map(l => levelStartXp(l)).join(",")');
    if (curve !== '0,100,300,600,1000,4500') failures.push(`[g${grade}] level curve wrong: ${curve}`);
    const lv = exec('[levelInfo(0).level, levelInfo(99).level, levelInfo(100).level, levelInfo(1370).level].join(",")');
    if (lv !== '1,1,2,5') failures.push(`[g${grade}] levelInfo wrong: ${lv}`);
    // legacy fixture: 137 stars, no xp → 1370 XP (level 5); migrating twice changes nothing
    const mig = exec(`(() => { const p = migrateProgressSchema({ stars: 137 }); const once = p.xp; migrateProgressSchema(p); return [once, p.xp, p.schema]; })()`);
    if (mig.join(',') !== '1370,1370,2') failures.push(`[g${grade}] migration wrong: ${mig}`);
    if (exec('progress.xp') < 1370) failures.push(`[g${grade}] legacy user did not get migrated XP: ${exec('progress.xp')}`);
    const daily = exec('[xpForRound({correct: 4, total: 5, stars: 2}), xpForRound({correct: 4, total: 5, stars: 2, daily: true})].join(",")');
    if (daily !== '30,60') failures.push(`[g${grade}] daily XP not doubled: ${daily}`);
    const xpGain = exec(`(() => { const b = progress.xp; navigate('quiz', 'hebrew'); quizState.score = quizState.questions.length; showQuizResults(); return progress.xp - b; })()`);
    if (!(xpGain > 0)) failures.push(`[g${grade}] finishing a game gave ${xpGain} XP`);
    exec(`navigate('home')`);
  } catch (e) { failures.push(`[g${grade}] rewards: ${e.message}`); }

  try {
    const missing = exec(`GAME_REGISTRY.filter(g => !${JSON.stringify(routes)}.includes(g.route)).map(g => g.route)`);
    if (missing.length) failures.push(`[g${grade}] registry routes without a screen: ${missing}`);
    const counts = exec(`ALL_SUBJECTS.map(s => s + ':' + availableGames(s).length).join(' ')`);
    for (const s of ['hebrew', 'english', 'math']) {
      exec(`navigate('home')`);
      for (const g of exec(`availableGames(${JSON.stringify(s)}).map(g => g.route)`)) {
        try { exec(`navigate(${JSON.stringify(g)}, ${JSON.stringify(s)})`); }
        catch (e) { failures.push(`[g${grade}/${s}] available game '${g}' failed to open: ${e.message}`); }
      }
    }
    exec(`navigate('home')`);
    console.log(`grade ${grade}: games per subject — ${counts}`);
  } catch (e) { failures.push(`[g${grade}] registry: ${e.message}`); }

  try {
    const bad = exec(`(() => { let bad = 0; for (let i = 0; i < 500; i++) for (const s of ALL_SUBJECTS) for (const st of generateTrueFalseFromQuiz(s)) { if (typeof st.isTrue !== 'boolean' || !st.statement) bad++; } return bad; })()`);
    if (bad) failures.push(`[g${grade}] ${bad} malformed generated true/false statements`);
    const fb = exec(`ALL_SUBJECTS.map(s => getFillBlankSource(s).filter(q => !(q.options && q.options[q.answer] !== undefined)).length).join(',')`);
    if (fb !== '0,0,0') failures.push(`[g${grade}] fill-blank items whose answer is not among the options: ${fb}`);
  } catch (e) { failures.push(`[g${grade}] generators: ${e.message}`); }

  // ---- v67: new games ----
  try {
    const bad = exec(`(() => { let bad = []; for (let i = 0; i < 1000; i++) { const q = makePattern(${grade});
      const ok = q.options.length === 4 && new Set(q.options).size === 4 && q.options[q.correct] === String(q.answer) && q.seq[q.gap] === q.answer && (${grade} !== 3 || q.options.every(o => +o >= 0));
      if (!ok) bad.push(JSON.stringify(q)); } return bad.slice(0, 2); })()`);
    if (bad.length) failures.push(`[g${grade}] bad number patterns: ${bad.join(' | ')}`);
    for (const s of ['hebrew', 'english']) {
      const n = exec(`sentenceSource(${JSON.stringify(s)}).length`);
      console.log(`grade ${grade}: ${n} ${s} sentences for the sentence builder`);
      if (n >= 4) {
        // play a perfect round: picking words in their original order must be judged correct
        const r = exec(`(() => { navigate('home'); navigate('game-sentence', ${JSON.stringify(s)}); let right = 0;
          for (let k = 0; k < sentenceState.sentences.length; k++) {
            const order = sentenceState.words.map((x, idx) => [x.i, idx]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
            order.forEach(idx => sentencePick(idx)); const before = sentenceState.score; sentenceCheck(); if (sentenceState.score === before + 1) right++;
            AutoAdvance.next(); }
          return [right, sentenceState.sentences.length, !!lastFinishedGame]; })()`);
        if (r[0] !== r[1]) failures.push(`[g${grade}/${s}] sentence builder judged ${r[0]}/${r[1]} perfect answers correct`);
      }
    }
    const lt = exec(`(() => { navigate('home'); navigate('game-lightning'); startLightning(); for (let i = 0; i < 6; i++) answerLightning(lightningState.pool[lightningState.index].correct); lastFinishedGame = null; endLightning(); return [lightningState.correct, !!lastFinishedGame]; })()`);
    if (lt[0] !== 1 || !lt[1]) failures.push(`[g${grade}] lightning round: correct=${lt[0]} finished=${lt[1]}`);
    exec(`navigate('home')`);
    if (exec('T.pending()')) failures.push(`[g${grade}] timers left after the new games`);
  } catch (e) { failures.push(`[g${grade}] new games: ${e.message}`); }

  // ---- security: names are escaped wherever they reach the page ----
  try {
    const html = exec(`(() => {
      const evil = "<img src=x onerror=alert(1)>ג'ורג'";
      const users = getAllUsers(); users.push({ id: 'user_evil', name: evil, avatar: '😎', grade: ${grade}, createdAt: 1 }); saveAllUsers(users);
      showUserSelectScreen();
      const out = document.getElementById('user-list').innerHTML;
      saveAllUsers(getAllUsers().filter(u => u.id !== 'user_evil'));
      return out; })()`);
    if (/<img/i.test(html)) failures.push(`[g${grade}] user list renders raw HTML from a name`);
    if (/confirmDeleteUser\('[^']*',/.test(html)) failures.push(`[g${grade}] user name still passed inside an inline handler`);
  } catch (e) { failures.push(`[g${grade}] escaping: ${e.message}`); }

  // ---- privacy ----
  try {
    const pn = exec(`[BrainXCloud.displayName({ tag: 'שועל 37', userName: 'נועה' }), BrainXCloud.displayName({ userName: 'נועה' }), BrainXCloud.displayName({})].join('|')`);
    if (pn !== 'שועל 37|נ.|אנונימי') failures.push(`[g${grade}] displayName wrong: ${pn}`);
    // the cloud copy of a profile never contains the child's name
    const doc = exec(`(() => { const u = ensurePublicTag(getUserById(currentUserId)); return BrainXCloud.buildProfileDoc({ user: u, progress, serverTimestamp: () => 'TS' }); })()`);
    if ('name' in doc || JSON.stringify(doc).includes(exec('profile.name'))) failures.push(`[g${grade}] profile cloud doc leaks the name`);
    if (!/^\S+ \d{2}$/.test(doc.tag)) failures.push(`[g${grade}] generated tag looks wrong: ${doc.tag}`);
    if (exec('getUserById(currentUserId).publicTag') !== doc.tag) failures.push(`[g${grade}] tag not persisted on the profile`);
    // admin sign-in without Firebase (non-production host) fails gracefully
    exec(`adminLogin()`);
    exec(`openParentGate('privacy'); navigate('home'); document.getElementById('parent-gate')?.remove()`);
  } catch (e) { failures.push(`[g${grade}] privacy helpers: ${e.message}`); }

  // auto-advance: Next must advance exactly once even with a pending timer
  try {
    const r = exec(`(() => { let n = 0; AutoAdvance.schedule(2000, () => n++); AutoAdvance.next(); AutoAdvance.next(); return [n, T.pending()]; })()`);
    if (r[0] !== 1 || r[1] !== 0) failures.push(`[g${grade}] AutoAdvance advanced ${r[0]}x, ${r[1]} timer(s) left`);
  } catch (e) { failures.push(`[g${grade}] AutoAdvance: ${e.message}`); }

  // saved progress from the legacy fixture must survive
  try {
    const stars = exec('progress.stars');
    if (stars < legacy.progress.stars) failures.push(`[g${grade}] legacy stars lost: ${stars}`);
  } catch (e) { failures.push(`[g${grade}] progress: ${e.message}`); }

  if (ctx.__errors.length) ctx.__errors.slice(0, 5).forEach(e => failures.push(`[g${grade}] console.error: ${e}`));
  console.log(`grade ${grade}: opened ${opened} route×subject combinations (${routes.length} routes), ended ${endingsChecked} games`);
}

run(3);
run(6);

// static privacy checks
const indexHtml = read('index.html');
if (/googletagmanager|gtag\(/.test(indexHtml)) failures.push('analytics script is back in index.html');
if (/wa\.me|972544756518/.test(indexHtml + appSrc)) failures.push('personal phone number / WhatsApp link is back');
if (/ADMIN_CREDENTIALS|password:\s*'[^']+'/.test(appSrc)) failures.push('hardcoded admin credentials are back in app.js');
if (/admin-password|admin-username/.test(indexHtml)) failures.push('password login form is back in index.html');

// audio requirements (/game-audio skill): registered events, themes render, timers tick, licensing
const audio = runAudioChecks();
failures.push(...audio.failures);
console.log(`audio: ${audio.summary}`);

if (failures.length) {
  console.log(`\n❌ ${failures.length} problem(s):`);
  failures.slice(0, 60).forEach(f => console.log(' - ' + f));
  process.exit(1);
}
console.log('\n✅ smoke test passed');
