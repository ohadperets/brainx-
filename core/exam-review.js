// ===== חזרה למבחן — exam review =====
// Practice exams from school (exam-review.js, generated from content/exams/*.mjs), by grade and
// subject. Menu (route 'exam-review') → pick an exam and a part, or the whole exam → play
// ('exam-review-play', in GAME_REGISTRY). Questions keep the exam's order; options are shuffled.
// Built on the shared engine: playSound, AutoAdvance / T, finishGame.

let examReviewState = { examId: null, partId: 'all', questions: [], current: 0, score: 0, run: 0, answered: false, mistakes: [] };

const ER_PART_LETTER = { a: 'א', b: 'ב', c: 'ג', d: 'ד', e: 'ה', f: 'ו' };

function examReviewExams(subject = currentSubject) {
  const grade = normalizeGrade(profile?.grade);
  return (typeof EXAM_REVIEW !== 'undefined' && EXAM_REVIEW[grade]?.[subject]) || [];
}

function erEscape(s) { return typeof escapeText === 'function' ? escapeText(s) : String(s ?? ''); }
const erHasHebrew = s => /[֐-׿]/.test(String(s));
// direction by the letters the text is mostly written in: English questions with a Hebrew gloss stay
// left-to-right, Hebrew explanations quoting an English word stay right-to-left, pure math is left-to-right
function erDir(text) {
  const t = String(text ?? '');
  const he = (t.match(/[\u05D0-\u05EA]/g) || []).length, la = (t.match(/[A-Za-z]/g) || []).length;
  return he === 0 && la === 0 ? 'ltr' : he >= la ? 'rtl' : 'ltr';
}
// reading passage of a part: open on the part's first question, folded (one tap to reopen) afterwards
function erPassage(p, open) {
  const dir = erDir(p.text);
  const paras = String(p.text).split(/\n\s*\n/).map(x => `<p>${erEscape(x.trim())}</p>`).join('');
  return `<details class="er-passage"${open ? ' open' : ''}><summary dir="rtl">📖 <bdi>${erEscape(p.title)}</bdi>${open ? '' : ' · לקריאה חוזרת'}</summary><div class="er-passage-text" dir="${dir}">${paras}</div></details>`;
}
// expression: shown left-to-right; [7] = the exam's marked digit
const erExpr = s => erEscape(s).replace(/\[(\d)\]/g, '<u class="er-mark">$1</u>');
// column arithmetic ("חברו בטור"): numbers right-aligned, sign on the last row, a line, then ?
function erColumn(c, small) {
  const rows = c.nums.map((n, i) => `<span class="er-col-op">${i === c.nums.length - 1 ? erEscape(c.op) : ''}</span><span class="er-col-num">${erEscape(n)}</span>`).join('');
  return `<div class="er-col-wrap"><div class="er-col${small ? ' er-col-sm' : ''}" dir="ltr" aria-label="${erEscape(c.nums.join(' ' + c.op + ' '))}">${rows}<span class="er-col-line"></span><span class="er-col-op"></span><span class="er-col-num er-col-ans">?</span></div></div>`;
}
// Hebrew text with math inside: every math run (numbers joined by + − × ÷ = < > …) is isolated
// left-to-right, so "75 − 20 = 55" is not flipped to "55 = 20 − 75" inside a right-to-left sentence.
const ER_MATH_RUN = /[\d☐?][\d,.\s+\-−×÷=<>≤≥☐?]*[\d☐?]/g;
function erRich(text) {
  const str = String(text ?? '');
  let out = '', last = 0;
  for (const m of str.matchAll(ER_MATH_RUN)) {
    if (!/[+\-−×÷=<>≤≥]/.test(m[0])) continue;          // a lone number needs no isolation
    out += erEscape(str.slice(last, m.index)) + `<span class="er-m" dir="ltr">${erEscape(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + erEscape(str.slice(last));
}
const erMath = (q, small) => q.column ? erColumn(q.column, small) : q.expr ? `<div class="er-expr${small ? ' er-expr-sm' : ''}" dir="ltr">${erExpr(q.expr)}</div>` : '';

function examReviewBest(examId, partId) {
  const rec = (typeof getHighScores === 'function' ? getHighScores() : {})[`exam-${examId}-${partId}`];
  return rec && rec.score != null ? rec.score : null;
}

// ---------- menu ----------
function renderExamReviewMenu() {
  const el = document.getElementById('er-list');
  if (!el) return;
  const exams = examReviewExams();
  if (!exams.length) {
    el.innerHTML = '<p class="er-empty">אין עדיין מבחנים לחזרה בכיתה הזו.</p>';
    return;
  }
  el.innerHTML = exams.map(ex => {
    const total = ex.parts.reduce((n, p) => n + p.questions.length, 0);
    const best = examReviewBest(ex.id, 'all');
    const chips = ex.parts.map(p => {
      const b = examReviewBest(ex.id, p.id);
      return `<button class="btn-secondary er-chip" onclick="startExamReview('${ex.id}','${p.id}')">
          חלק ${ER_PART_LETTER[p.id] || p.id}<span class="er-chip-sub" dir="auto">${erEscape(p.title.replace(/^חלק .\: ?/, ''))}</span>
          ${b != null ? `<span class="er-chip-best">${b}%</span>` : ''}</button>`;
    }).join('');
    return `<div class="er-card${ex.challenge ? ' er-challenge' : ''}">
        <div class="er-card-head">
          <div><div class="er-card-title" dir="${erDir(ex.title)}">${erEscape(ex.title)}</div><div class="er-card-sub" dir="${erDir(ex.subtitle)}">${erEscape(ex.subtitle || '')}</div></div>
          ${best != null ? `<div class="er-best" title="הציון הטוב ביותר במבחן המלא">🏅 ${best}%</div>` : ''}
        </div>
        <button class="btn-primary er-full" onclick="startExamReview('${ex.id}','all')">כל המבחן · ${total} שאלות</button>
        <div class="er-chips">${chips}</div>
      </div>`;
  }).join('');
}

// ---------- play ----------
function startExamReview(examId, partId = 'all') {
  examReviewState.examId = examId;
  examReviewState.partId = partId;
  if (typeof currentUserId !== 'undefined' && currentUserId) {
    progress.examReviewLast = { examId, partId, grade: normalizeGrade(profile?.grade) };
    saveProgress(progress);
  }
  if (currentScreen === 'exam-review-play') beginExamReview();
  else navigate('exam-review-play', currentSubject);
}

function beginExamReview() {
  const exams = examReviewExams();
  const s = examReviewState;
  let exam = exams.find(e => e.id === s.examId);
  if (!exam) {                       // opened from "continue" / all games: last exam, else the first
    const last = progress && progress.examReviewLast;
    exam = (last && exams.find(e => e.id === last.examId)) || exams[0];
    s.partId = exam && last && last.examId === exam.id ? last.partId : 'all';
  }
  const set = (id, text) => { const e = document.getElementById(id); if (e) e.textContent = text; };
  if (!exam) {
    s.questions = [];
    set('er-title', 'אין מבחנים לחזרה בכיתה הזו');
    ['er-question', 'er-options'].forEach(id => { const e = document.getElementById(id); if (e) e.innerHTML = ''; });
    return;
  }
  s.examId = exam.id;
  const parts = s.partId === 'all' ? exam.parts : exam.parts.filter(p => p.id === s.partId);
  if (!parts.length) { s.partId = 'all'; return beginExamReview(); }
  s.questions = parts.flatMap(p => p.questions.map((q, k) => ({ ...q, part: p.title, passage: p.passage || null, partIndex: k, options: shuffle([...q.options]) })));
  s.current = 0; s.score = 0; s.run = 0; s.answered = false; s.mistakes = [];
  set('er-title', `${exam.title}${s.partId === 'all' ? ' · כל המבחן' : ' · ' + parts[0].title}`);
  const review = document.getElementById('er-review');
  if (review) { review.classList.add('hidden'); review.innerHTML = ''; }
  renderExamReviewQuestion();
}

function renderExamReviewQuestion() {
  const s = examReviewState;
  if (s.current >= s.questions.length) return endExamReview();
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('er-counter').textContent = `שאלה ${s.current + 1} מתוך ${s.questions.length}`;
  document.getElementById('er-progress-fill').style.width = `${(s.current / s.questions.length) * 100}%`;
  document.getElementById('er-part').textContent = q.part;
  document.getElementById('er-question').innerHTML =
    (q.passage ? erPassage(q.passage, q.partIndex === 0) : '') +
    `<div class="er-q" dir="${erDir(q.q)}">${erRich(q.q)}</div>` + erMath(q);
  document.getElementById('er-options').innerHTML = q.options.map((o, i) =>
    `<button class="quiz-option" dir="${erDir(o)}" onclick="answerExamReview(${i})">${erEscape(o)}</button>`).join('');
  document.getElementById('er-feedback').classList.add('hidden');
  const next = document.getElementById('er-next');
  next.classList.add('hidden');
  next.classList.remove('btn-timer-fill');
}

function answerExamReview(i) {
  const s = examReviewState;
  if (s.answered || !s.questions[s.current]) return;
  s.answered = true;
  const q = s.questions[s.current];
  const correctIdx = q.options.indexOf(q.answer);
  const buttons = document.querySelectorAll('#er-options .quiz-option');
  buttons.forEach(b => b.classList.add('disabled'));
  if (buttons[correctIdx]) buttons[correctIdx].classList.add('correct');
  const fb = document.getElementById('er-feedback');
  const ok = i === correctIdx;
  if (ok) {
    s.score++; s.run++;
    playSound(s.run % 5 === 0 ? 'streak' : 'correct');
    if (typeof showPointsPopup === 'function') showPointsPopup(10);
    fb.className = 'quiz-feedback correct';
    fb.dir = 'rtl';
    fb.textContent = '✅ נכון!';
  } else {
    s.run = 0;
    if (buttons[i]) buttons[i].classList.add('wrong');
    playSound('wrong');
    s.mistakes.push({ ...q, chosen: q.options[i] });
    fb.className = 'quiz-feedback wrong';
    fb.dir = erDir(q.explanation);
    fb.innerHTML = `💡 ${erRich(q.explanation)}`;
  }
  const next = document.getElementById('er-next');
  next.textContent = s.current === s.questions.length - 1 ? 'סיום ←' : 'הבא →';
  next.classList.remove('hidden');
  next.classList.add('btn-timer-fill');
  AutoAdvance.schedule(ok ? 1300 : 5000, nextExamReviewQuestion, next);
}

function nextExamReviewQuestion() {
  examReviewState.current++;
  renderExamReviewQuestion();
}

function endExamReview() {
  const s = examReviewState;
  const exam = examReviewExams().find(e => e.id === s.examId);
  const total = s.questions.length;
  const pct = total ? Math.round((s.score / total) * 100) : 0;
  document.getElementById('er-progress-fill').style.width = '100%';
  document.getElementById('er-question').innerHTML = '';
  document.getElementById('er-options').innerHTML = '';
  document.getElementById('er-feedback').classList.add('hidden');
  document.getElementById('er-next').classList.add('hidden');
  const review = document.getElementById('er-review');
  if (review) {
    review.classList.remove('hidden');
    review.innerHTML = `<h3 class="er-review-title">${s.mistakes.length ? `📋 שאלות לחזרה (${s.mistakes.length})` : '🎯 בלי טעויות – מוכנים למבחן!'}</h3>` +
      s.mistakes.map(m => `<div class="er-review-item">
          <div class="er-review-part">${erEscape(m.part)}</div>
          <div class="er-q" dir="${erDir(m.q)}">${erRich(m.q)}</div>
          ${erMath(m, true)}
          <div class="er-review-ans">❌ <bdi>${erEscape(m.chosen)}</bdi> &nbsp; ✅ <bdi>${erEscape(m.answer)}</bdi></div>
          <div class="er-review-why" dir="${erDir(m.explanation)}">💡 ${erRich(m.explanation)}</div>
        </div>`).join('') +
      `<div class="er-review-actions">
         <button class="btn-primary" onclick="startExamReview('${s.examId}','${s.partId}')">נסו שוב 🔄</button>
         <button class="btn-secondary" onclick="goBack()">לרשימת המבחנים</button>
       </div>`;
  }
  if (typeof currentUserId !== 'undefined' && currentUserId) {
    progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
    saveProgress(progress);
  }
  const partTitle = s.partId === 'all' ? 'כל המבחן' : `חלק ${ER_PART_LETTER[s.partId] || s.partId}`;
  finishGame({ gameId: `exam-${s.examId}-${s.partId}`, title: `חזרה למבחן · ${exam ? exam.title : ''} · ${partTitle}`,
               correct: s.score, total, score: pct, scoreLabel: 'ציון',
               summary: s.mistakes.length ? `${s.mistakes.length} שאלות לחזרה – פרטים ב״לפרטים״` : 'בלי טעויות!',
               replay: () => startExamReview(s.examId, s.partId) });
}
