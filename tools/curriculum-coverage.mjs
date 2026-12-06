#!/usr/bin/env node
// Curriculum coverage audit for BrainX.
// Matches every question-like item in data.js + content-imports.js against the curriculum topics
// declared in .claude/skills/brainx-add-content/references/curriculum/<subject>/grade-N.md
// (the ```json curriculum-topics block at the end of each file) and writes docs/content/COVERAGE.md.
//
//   node tools/curriculum-coverage.mjs                 # all subjects/grades, writes the report
//   node tools/curriculum-coverage.mjs --grade 6 --subject math --stdout
//
// Matching is keyword-substring based (case-insensitive) on question + options + topic, so the
// counts are an estimate: use them to find gaps, then read the questions before concluding.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REF = path.join(ROOT, '.claude/skills/brainx-add-content/references/curriculum');
const SUBJECTS = { math: 'mathematics', hebrew: 'hebrew', english: 'english' };
const APP_GRADES = [3, 6];
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const onlyGrade = opt('--grade') ? Number(opt('--grade')) : null;
const onlySubject = opt('--subject');
const toStdout = args.includes('--stdout');

// ---------- load app content ----------
const ctx = {};
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8') + '\n' +
  fs.readFileSync(path.join(ROOT, 'content-imports.js'), 'utf8') +
  ';this.G3=APP_DATA_GRADE3;this.G6=APP_DATA_GRADE6;this.CI=CONTENT_IMPORTS;', ctx);

const HEB = /[֐-׿]/;
function subjectOf(p, item) {
  const k = p[0];
  if (k === 'hebrew' || k === 'english' || k === 'math') return k;
  if (k === 'mathBigExam' || k === 'mathWordProblems') return 'math';
  if (k === 'bigExam' || k === 'wordMatch' || k === 'testPrepDictation') return 'english';
  if ((k === 'hangman' || k === 'memory') && p[1]) return p[1];
  if (k === 'readingComprehension') return HEB.test(item.text || '') ? 'hebrew' : 'english';
  return null;
}
const strOf = v => Array.isArray(v) ? v.map(strOf).join(' ') : (v && typeof v === 'object') ? Object.values(v).map(strOf).join(' ') : String(v ?? '');

const items = []; // {grade, subject, where, kind, text, difficulty, status}
for (const grade of APP_GRADES) {
  const walk = (o, p) => {
    if (Array.isArray(o)) {
      for (const it of o) {
        if (!it || typeof it !== 'object' || p.includes('lessons') || p.includes('dictation')) continue;
        const subject = subjectOf(p, it);
        if (!subject) continue;
        if (Array.isArray(it.questions)) { // reading passage
          for (const q of it.questions) items.push({ grade, subject, where: p.join('.'), kind: 'reading', text: strOf(it.title) + ' ' + strOf(q), difficulty: null, status: 'built-in' });
          continue;
        }
        const kind = it.question || it.sentence ? 'question' : 'practice';
        items.push({ grade, subject, where: p.join('.'), kind, text: strOf(it), difficulty: null, status: 'built-in' });
      }
      return;
    }
    if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], [...p, k]);
  };
  walk(ctx['G' + grade], []);
}
for (const q of ctx.CI) {
  items.push({ grade: q.grade, subject: q.subject, where: q.target, kind: 'question', curriculumTopic: q.curriculumTopic,
    text: [q.topic, q.question, strOf(q.options)].join(' '), difficulty: q.difficulty || 'medium', status: q.status });
}

// ---------- load curriculum topics ----------
function loadTopics(subjectKey, grade) {
  const f = path.join(REF, SUBJECTS[subjectKey], `grade-${grade}.md`);
  if (!fs.existsSync(f)) return { file: null, topics: [] };
  const m = fs.readFileSync(f, 'utf8').match(/```json curriculum-topics\s*\n([\s\S]*?)```/);
  if (!m) return { file: f, topics: [], error: 'no curriculum-topics block' };
  try { return { file: f, topics: JSON.parse(m[1]) }; }
  catch (e) { return { file: f, topics: [], error: 'bad JSON: ' + e.message }; }
}

// ---------- report ----------
const out = [];
const date = new Date().toISOString().slice(0, 10);
out.push('# BrainX curriculum coverage', '',
  `Generated ${date} by \`node tools/curriculum-coverage.mjs\` — do not edit by hand.`,
  'Counts are keyword matches (question + options + topic) against the topics in',
  '`.claude/skills/brainx-add-content/references/curriculum/`. They estimate coverage; read the questions before acting.',
  '', 'Legend: ✅ 8+ items · ⚠️ 1–7 · ❌ none. "Live" = built-in data.js + published imports; "Draft" = imported, not yet published.', '');

const summary = [];
for (const subjectKey of Object.keys(SUBJECTS)) {
  if (onlySubject && onlySubject !== subjectKey && onlySubject !== SUBJECTS[subjectKey]) continue;
  for (let grade = 1; grade <= 6; grade++) {
    if (onlyGrade && onlyGrade !== grade) continue;
    const { file, topics, error } = loadTopics(subjectKey, grade);
    const pool = items.filter(i => i.grade === grade && i.subject === subjectKey);
    out.push(`## ${SUBJECTS[subjectKey]} — grade ${grade}`, '');
    if (!file) { out.push('_No curriculum reference file yet._', ''); continue; }
    if (error) { out.push(`_Reference file problem: ${error}_`, ''); continue; }
    if (!APP_GRADES.includes(grade)) {
      out.push(`Grade ${grade} is not in the app yet. ${topics.length} curriculum topics are ready for when it is (${topics.filter(t => t.mandatory).length} mandatory).`, '');
      summary.push({ subject: SUBJECTS[subjectKey], grade, topics: topics.length, covered: 0, thin: 0, missing: topics.filter(t => t.mandatory).length, items: 0, inApp: false });
      continue;
    }
    const matched = new Set();
    const rows = topics.map(t => {
      const kws = (t.keywords || []).map(k => String(k).toLowerCase()).filter(Boolean);
      const hits = pool.filter(i => i.curriculumTopic ? i.curriculumTopic === t.id : kws.some(k => i.text.toLowerCase().includes(k)));
      hits.forEach(h => matched.add(h));
      const live = hits.filter(h => h.status !== 'draft').length;
      const draft = hits.length - live;
      const mark = live + draft >= 8 ? '✅' : live + draft > 0 ? '⚠️' : '❌';
      return { t, live, draft, mark };
    });
    const qs = pool.filter(i => i.kind !== 'practice');
    const diff = { easy: 0, medium: 0, hard: 0, challenge: 0, untagged: 0 };
    for (const i of qs) diff[i.difficulty && diff[i.difficulty] !== undefined ? i.difficulty : 'untagged']++;
    out.push(`Items: ${pool.length} (${qs.length} questions, ${pool.length - qs.length} practice/vocabulary). ` +
      `Matched to a topic: ${matched.size}. Unmatched: ${pool.length - matched.size}.`,
      `Difficulty (questions): easy ${diff.easy} · medium ${diff.medium} · hard ${diff.hard} · challenge ${diff.challenge} · untagged (built-in) ${diff.untagged}`, '',
      '| | Topic | Mandatory | Live | Draft | Source |', '|---|---|---|---|---|---|');
    for (const r of rows) out.push(`| ${r.mark} | ${r.t.title} \`${r.t.id}\` | ${r.t.mandatory ? 'yes' : 'enrichment'} | ${r.live} | ${r.draft} | ${r.t.source || ''} |`);
    const missing = rows.filter(r => r.t.mandatory && r.mark === '❌');
    const thin = rows.filter(r => r.t.mandatory && r.mark === '⚠️');
    out.push('', '**Recommended additions:** ' + (missing.length || thin.length
      ? [...missing.map(r => `${r.t.title} (none)`), ...thin.map(r => `${r.t.title} (${r.live + r.draft})`)].join(', ')
      : 'mandatory topics all have 8+ items; add variety and harder items.'), '');
    summary.push({ subject: SUBJECTS[subjectKey], grade, topics: topics.length, covered: rows.filter(r => r.mark === '✅').length,
      thin: thin.length, missing: missing.length, items: pool.length, inApp: true });
  }
}
out.splice(8, 0, '## Summary', '', '| Subject | Grade | In app | Items | Topics | ✅ | ⚠️ mandatory | ❌ mandatory |', '|---|---|---|---|---|---|---|---|',
  ...summary.map(s => `| ${s.subject} | ${s.grade} | ${s.inApp ? 'yes' : 'no'} | ${s.items} | ${s.topics} | ${s.covered} | ${s.thin} | ${s.missing} |`), '');

const text = out.join('\n') + '\n';
if (toStdout) process.stdout.write(text);
else {
  const dest = path.join(ROOT, 'docs/content/COVERAGE.md');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, text);
  console.log(`wrote ${path.relative(ROOT, dest)} — ${summary.length} subject×grade sections`);
  for (const s of summary.filter(s => s.inApp)) console.log(`  ${s.subject} ${s.grade}: ${s.items} items, ✅${s.covered} ⚠️${s.thin} ❌${s.missing}`);
}
