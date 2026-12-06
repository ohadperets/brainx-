# BrainX content standards

Load this file whenever you write or review content. It applies to quiz questions, reading passages,
vocabulary, worksheets and explanations, in every grade and subject.

## Difficulty levels

| Level | Share of a pack | What it means |
|---|---|---|
| `easy` | ~25% | One step, recall or direct recognition. Most of the class gets it right. |
| `medium` | ~45% | One or two steps, or applying a rule to a new example. The core of the grade. |
| `hard` | ~20% | Several steps, a reverse question (find the missing part), or a plausible trap. |
| `challenge` | ~10% | The top of the grade's mandatory curriculum: multi-step word problems, inference in a passage, transfer to an unfamiliar context. Still within the grade. Never content from a later grade. |

The importer accepts exactly these four values.

## Every question

- Exactly **one** defensible correct answer. Read every distractor as a teacher would: could a
  strict teacher accept it? If yes, replace it.
- Distractors are plausible errors students really make (wrong operation, forgotten carry,
  wrong agreement, a false friend), never nonsense, never repeated.
- The explanation is specific to the question: a worked solution, or the rule plus this example.
  Never use a generic line shared across questions.
- Write the question in its natural language: Hebrew for Hebrew and Math, English for English.
  Short Hebrew glosses in English questions are fine (`The cat is ___ the box. (בתוך)`).
  The app picks text direction itself (`textDir()`); don't add direction marks.
- No personal data, brands, or real people. Use common Israeli first names (נועה, יואב, דנה, איתי, מאיה, עומר…).
- Original wording only. Official exams and textbooks set the standard and the style; never copy
  an item, passage or illustration from them.
- Set `curriculumTopic` to the topic id from the grade reference file
  (`references/curriculum/<subject>/grade-N.md`, the `curriculum-topics` block) so coverage is exact.

## Mathematics

- **Verify every answer programmatically** (`node -e` or assertions in the generator script),
  including the distractors you mean to be wrong. Fractions: check them with integer arithmetic.
- Stay inside the grade's number range and operations (see the grade file). **Which program
  applies changes by year**: the new Ministry curriculum rolls out one grade per year (grade 1 in
  תשפ״ה, grade 2 in תשפ״ו, grade 3 in תשפ״ז); grades 4–6 stay on the 2006 program for now. Grade 3
  in 2026–27: whole numbers up to 10,000, the times tables, division with remainder, area (סמ״ר,
  מ״ר), boxes and their nets, pictograms and double bar charts. Fractions and length/weight are
  **no longer** grade 3 (mark old items like that as legacy/enrichment). No decimals or negative
  numbers before the grade file allows them.
- Israeli context: shekels (₪, אגורות), metric units (מ״מ, ס״מ, מ׳, ק״מ, גרם, ק״ג, ליטר, מ״ל),
  24-hour clock is fine, dates as DD/MM.
- Always put units in options when the answer has units (ס״מ, סמ״ר, סמ״ק, ₪).
- Write numbers with a thousands separator (7,435), decimals with a point (2.5).
- Geometry: describe the figure fully in words; the quiz has no images.
- Word problems: realistic numbers, one clear question, all data needed and nothing contradictory.

## Hebrew

- Check spelling (כתיב מלא, as in school books), agreement (gender and number), and that no
  distractor is also grammatical. Verb-first order is valid literary Hebrew; don't use it as a
  "wrong" option.
- ניקוד: only where the question is about ניקוד, or for grades 1–2, or to disambiguate a word
  (בִּנְיָן names may be written with ניקוד). Check every vowel mark you add; a wrong ניקוד is a wrong
  answer.
- Use the grade's terminology exactly as the curriculum does (e.g. בניין נפעל, שורש, מילת קישור).
- Reading passages: original, age-appropriate, in a genre the grade studies (see the grade file),
  typical length for the grade. Questions cover locating information, inference, vocabulary in
  context and the main idea, as in the official assessments.

## English

- Vocabulary must come from the grade's Lexical Band (Core I for grades 4–5, Core II from mid
  grade 5 to the end of grade 6; grade 3 only basic, high-frequency, concrete words). Grammar only
  from the grade's Grammar Band. See the grade file.
- Check grammar and spelling (American or British spelling consistently; the curriculum accepts
  both, BrainX uses American).
- Prefer items that map to a Can-Do statement: understanding short texts, social interaction,
  presentation. Spelling, listening and writing items are welcome where a game supports them.
- Avoid ambiguity between "was"/"is", "a"/"the" and similar pairs where both are grammatical.

## Before you finish

1. Every math answer recomputed by code; every Hebrew and English item re-read for a second
   defensible answer.
2. No near-duplicates of existing questions (the importer checks exact duplicates only).
3. Difficulty spread close to the table above.
4. `node tools/import-content.mjs <pack> --dry-run` is clean, then import as drafts.
5. `node tools/curriculum-coverage.mjs` re-run; report which topics moved from ❌/⚠️.
6. `node tools/smoke.mjs` passes.
