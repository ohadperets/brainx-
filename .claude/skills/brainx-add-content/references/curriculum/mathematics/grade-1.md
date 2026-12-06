# מתמטיקה — כיתה א' (Mathematics, Grade 1) — תשפ"ז (2026–2027)

Grade 1 is **not in the BrainX app yet**; this file is a concise reference for when it is.

## Sources

| # | Document | URL | Published | Applies to | Pages used |
|---|---|---|---|---|---|
| A | תוכנית הלימודים החדשה לכיתה א' | https://meyda.education.gov.il/files/Mazkirut_Pedagogit/math/primary-school/math2023/Newprogramgrade1.pdf | folder "math2023" | **Grade 1 since תשפ"ה → applies in תשפ"ז** | **PDF pp. 1–4 only (first ~10 KB of 34 KB)** |
| B | תוכנית 2006 — כיתה א' | https://meyda.education.gov.il/files/mazkirut_pedagogit/matematika/tochnyotlemud/kita1.pdf | 2006 | legacy (before תשפ"ה) | printed pp. 17–22 (outline page 17 complete; rest truncated) |
| C | Rollout pages (pop.education.gov.il) | https://pop.education.gov.il/tchumey_daat/matmatika/yesodi/oraat-math/new-curriculum/ | live 2026-12-06 | — | — |
| D | "צומחים מחדש" topic map, 23.1.2024 | https://meyda.education.gov.il/files/Mahoz_Telaviv/maths/lemida/program%20for%20teaching2023.pdf | 2024-01-23 | תשפ"ד (old program) | pp. 3, 5–6 |
| E | חוזר מפמ"ר תשפ"ו | https://meyda.education.gov.il/files/Mazkirut_Pedagogit/math/primary-school/math2025/mafmar_yesodi2025.pdf | 2025-08-05 | תשפ"ו | p.3 |

Verification: **partially verified — 2026-12-06.** Only the first section of the new program (A) was read; the remaining sections
(operations, geometry, measurement, data) are described below from the **old** program B outline and the 2024 topic map D, and
must be re-checked against A before authoring.

## Curriculum in force

New program (A) since תשפ"ה. Number range: **natural numbers and 0 up to 100** (A p.1; B p.17).
Ministry emphasis for grade 1 (E p.3; D p.3): counting at least to 30 incl. counting-on and skip counting, one-to-one
correspondence, cardinality/ordinality, recognising basic shapes, graded teaching of addition/subtraction facts to 20.

## Topics

### מספרים טבעיים ו-0 עד 100 (A: ~45 h) — A pp. 1–4 (verified)
- Counting to 100 forward/back from any number; counting-on by whole tens; skip counting by 5 and by 2; counting back by 2 from 50.
- Enumeration to 100: matching quantity ↔ number; estimating quantities; strategies (grouping by 5 and 10); subitizing; ordinal vs.
  cardinal numbers (terms not taught).
- Reading/writing numbers 0–100, direction of writing digits, number names ↔ symbols ↔ quantities.
- Sequences: numeric patterns with difference 2, 5, 10; shape patterns; repeating patterns; completing and creating sequences.
- Number line: exact placement to 100 with at least two given numbers; approximate placement; lines in different orientations; 0
  not necessarily at the edge.
- Money: price tags in whole shekels, coins and notes (financial-literacy link).
Mandatory. Question types: "how many?" pictures, next number, missing number on a line/100-chart, compare two numbers, open
"find all possibilities" (8 flowers, some red some yellow).

### From program B / D (to be re-verified against A)
- Equality / inequality signs `< > =` (B p.17).
- Even and odd (B p.20; D p.6: could be deferred to grade 2 in תשפ"ד).
- Operations (B: 70 h): add/sub to 10 incl. 0; second ten; whole tens; to 20 and beyond; add/sub word problems; × and ÷ to 20
  (D p.6: deferrable to grade 2); simple equations by trial (`5 + □ = 7`).
- Measurement & geometry (B: 30 h): length comparison/measurement; time in whole hours; polygons; quadrilaterals — identify
  rectangle and square; reflection or translation (D p.6: "אפשר לא ללמד").
- Gematria א–י (B p.18; D p.5: optional).
- Half without formal notation (D p.6: optional).

## Assessment

No external grade-1 exam. RAMA announced a formative assessment tool for grade 1 (E p.7; D p.21: interview + written, three time
points). Recommended item style: picture-based counting, drag/compare, number-line taps, very short word problems read aloud.

```json curriculum-topics
[
{"id":"math-1-counting-100","title":"ספירה ומנייה עד 100","mandatory":true,"keywords":["ספרו","כמה יש","ספירה","מנייה","עד 100"],"source":"Newprogramgrade1.pdf p.1"},
{"id":"math-1-read-write-numbers","title":"קריאה וכתיבה של מספרים עד 100","mandatory":true,"keywords":["כתבו את המספר","בספרות","במילים","עשרות ויחידות"],"source":"Newprogramgrade1.pdf p.3"},
{"id":"math-1-compare","title":"השוואת מספרים, סימני שוויון ואי-שוויון","mandatory":true,"keywords":["גדול מ","קטן מ","שווה ל","<",">"],"source":"kita1.pdf printed p.17 (to re-verify in new program)"},
{"id":"math-1-number-line","title":"ישר המספרים עד 100","mandatory":true,"keywords":["ישר המספרים","על הישר"],"source":"Newprogramgrade1.pdf p.4"},
{"id":"math-1-sequences","title":"סדרות וחוקיות (מספרים, צורות, דגמים חוזרים)","mandatory":true,"keywords":["סדרה","חוקיות","מה בא אחרי","המספר הבא"],"source":"Newprogramgrade1.pdf pp.3-4"},
{"id":"math-1-skip-counting","title":"ספירה בדילוגים של 2, 5, 10","mandatory":true,"keywords":["בדילוגים","בקפיצות","בזוגות","בעשרות"],"source":"Newprogramgrade1.pdf p.1"},
{"id":"math-1-add-sub-10","title":"חיבור וחיסור עד 10 (כולל 0)","mandatory":true,"keywords":["ועוד","פחות","חיבור","חיסור"],"source":"kita1.pdf printed p.21 (to re-verify in new program)"},
{"id":"math-1-add-sub-20","title":"חיבור וחיסור עד 20 ובעשרות שלמות","mandatory":true,"keywords":["עד 20","עשרות שלמות","העשרת השנייה"],"source":"kita1.pdf printed p.17 (to re-verify)"},
{"id":"math-1-word-problems","title":"שאלות מילוליות בחיבור ובחיסור","mandatory":true,"keywords":["כמה נשארו","כמה יש עכשיו","כמה בסך הכול","כמה יותר"],"source":"kita1.pdf printed p.17 (to re-verify)"},
{"id":"math-1-even-odd","title":"זוגי ואי-זוגי","mandatory":false,"keywords":["זוגי","אי-זוגי"],"source":"kita1.pdf printed p.20"},
{"id":"math-1-length-time","title":"מדידות אורך וזמן בשעות שלמות","mandatory":true,"keywords":["ארוך יותר","קצר יותר","אורך","שעון","השעה"],"source":"kita1.pdf printed p.17 (to re-verify)"},
{"id":"math-1-shapes","title":"מצולעים; זיהוי מלבן וריבוע","mandatory":true,"keywords":["משולש","ריבוע","מלבן","מצולע","עיגול"],"source":"kita1.pdf printed p.17 (to re-verify)"},
{"id":"math-1-money","title":"מטבעות ושטרות, מחירים בשקלים שלמים","mandatory":false,"keywords":["שקל","מטבע","שטר","מחיר"],"source":"Newprogramgrade1.pdf p.3"}
]
```
