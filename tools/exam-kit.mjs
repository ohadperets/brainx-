// Question generators for "חזרה למבחן" (exam review). Every answer is computed here, never typed,
// and every distractor is a typical mistake. Used by content/exams/*.mjs → tools/build-exam-review.mjs.
//
// A question: { q: Hebrew prompt, expr?: math shown left-to-right, options: [...], answer, explanation }

export const fmt = n => (Math.abs(n) >= 1000 ? n.toLocaleString('en-US') : String(n));
const D = ['אלפים', 'מאות', 'עשרות', 'יחידות'];

function mc(q, answer, distractors, explanation, expr) {
  const a = String(answer);
  const opts = [a];
  for (const d of distractors) {
    const s = String(d);
    if (s && !opts.includes(s) && opts.length < 4) opts.push(s);
  }
  const item = { q, options: opts, answer: a, explanation };
  if (expr) item.expr = expr;
  return item;
}
const nums = (answer, cands) => cands.filter(n => Number.isInteger(n) && n >= 0 && n !== answer).map(fmt);

// ---------- part A: numbers to 10,000 ----------
export function compose(parts) {
  const ans = parts.reduce((s, x) => s + x, 0);
  // typical mistakes: dropping the zero placeholders, swapping tens/units, a part one place off
  const lead = p => String(p).replace(/0+$/, '');
  const ds = String(ans).padStart(4, '0').split('').map(Number);
  const cands = [
    Number(parts.map(lead).join('')),                    // zero placeholders dropped
    Number([ds[0], ds[1], ds[3], ds[2]].join('')),        // tens and units swapped
    Number([ds[0], ds[2], ds[1], ds[3]].join('')),        // hundreds and tens swapped
    ans + 100, ans - 10,
  ];
  const expl = `${parts.join(' + ')} = ${fmt(ans)} (${ds.map((d, i) => `${D[i]}: ${d}`).join(', ')}).`;
  return mc('כתבו את המספר:', fmt(ans), nums(ans, cands), expl, `${parts.join(' + ')} = ?`);
}

export function placeValue(n, idx) {
  const s = String(n);
  const d = Number(s[idx]);
  const p = 10 ** (s.length - 1 - idx);
  const ans = d * p;
  const place = D[4 - (s.length - idx)];
  const marked = `${s.slice(0, idx)}[${s[idx]}]${s.slice(idx + 1)}`;
  const cands = d === 0 ? [p, 1, p * 10] : [d, d * 10, d * 100, d * 1000].filter(x => x !== ans);
  const expl = d === 0
    ? `הספרה 0 נמצאת במקום ה${place}, ולכן ערכה 0 (אין ${place}).`
    : `הספרה ${d} נמצאת במקום ה${place}, ולכן ערכה ${fmt(ans)}.`;
  // [x] in expr is shown underlined (the exam's marked digit)
  return mc('מהו ערך הספרה המסומנת?', fmt(ans), cands.map(fmt), expl, marked);
}

// compare(a, b) or compare({ text, value }, { text, value }) for expressions
export function compare(a, b) {
  const L = typeof a === 'object' ? a : { text: fmt(a), value: a };
  const R = typeof b === 'object' ? b : { text: fmt(b), value: b };
  const sign = L.value > R.value ? '>' : L.value < R.value ? '<' : '=';
  const calc = [L, R].filter(x => x.text.replace(/,/g, '') !== String(x.value)).map(x => `${x.text} = ${fmt(x.value)}`);
  let why;
  if (sign === '=') why = `שני הצדדים שווים: ${fmt(L.value)}.`;
  else {
    const big = sign === '>' ? L.value : R.value, small = sign === '>' ? R.value : L.value;
    const sb = String(big), ss = String(small);
    if (sb.length !== ss.length) why = `${fmt(big)} גדול מ־${fmt(small)} כי יש לו יותר ספרות.`;
    else {
      const i = [...sb].findIndex((c, k) => c !== ss[k]);
      why = `${fmt(big)} גדול מ־${fmt(small)}: משווים משמאל, ובמקום ה${D[4 - (sb.length - i)]} ${sb[i]} > ${ss[i]}.`;
    }
  }
  return mc('איזה סימן מתאים במקום ה־☐?', sign, ['<', '>', '='].filter(s => s !== sign),
    [...calc, why].join(' '), `${L.text}  ☐  ${R.text}`);
}

export function round(n, base) {
  const down = Math.floor(n / base) * base, up = down + base;
  const ans = n - down >= base / 2 ? up : down;
  const other = ans === up ? down : up;
  const otherBase = base === 10 ? 100 : 10;
  const ob = Math.round(n / otherBase) * otherBase;
  const digit = Math.floor((n % base) / (base / 10));
  const name = base === 10 ? 'עשרות' : 'מאות';
  const look = base === 10 ? 'היחידות' : 'העשרות';
  const expl = `מעגלים ל${name} שלמות לפי ספרת ${look}: ${digit} ${digit >= 5 ? '≥ 5, לכן מעגלים למעלה' : '< 5, לכן מעגלים למטה'} → ${fmt(ans)}.`;
  return mc(`עגלו את ${fmt(n)} ל${name} שלמות:`, fmt(ans), nums(ans, [other, ob, n, ans + base, ans - base]), expl);
}

export function order(list) {
  const asc = [...list].sort((x, y) => x - y);
  const j = a => a.map(fmt).join(' < ');
  const sw = (a, i) => { const c = [...a]; [c[i], c[i + 1]] = [c[i + 1], c[i]]; return c; };
  const expl = `משווים לפי ספרת המאות, אחר כך העשרות והיחידות: ${j(asc)}.`;
  return mc('סדרו מהקטן לגדול:', j(asc), [j([...asc].reverse()), j(sw(asc, 1)), j(sw(asc, 2))], expl,
    list.map(fmt).join(' , '));
}

// ticks: numbers with null for the boxes, evenly spaced
export function numberLine(ticks) {
  const k = ticks.findIndex((v, i) => v != null && ticks[i + 1] != null);
  let step;
  if (k >= 0) step = ticks[k + 1] - ticks[k];
  else {
    const known = ticks.map((v, i) => [v, i]).filter(([v]) => v != null);
    step = (known[1][0] - known[0][0]) / (known[1][1] - known[0][1]);
  }
  const start = ticks.find(v => v != null) - ticks.findIndex(v => v != null) * step;
  const full = ticks.map((_, i) => start + i * step);
  const miss = full.filter((_, i) => ticks[i] == null);
  const say = a => a.map(fmt).join(' , ');
  const expl = `בין כל שתי שנתות יש קפיצה של ${fmt(step)}: ${full.map(fmt).join(', ')}.`;
  return mc('אילו מספרים חסרים בריבועים על ציר המספרים (לפי הסדר)?', say(miss),
    [say(miss.map(m => m + step)), say(miss.map(m => m - step / 2)), say(miss.map(m => m + 10))], expl,
    ticks.map(v => (v == null ? '☐' : fmt(v))).join('   '));
}

// ---------- part B: addition and subtraction ----------
export function add(...ns) {
  const ans = ns.reduce((s, x) => s + x, 0);
  let noCarry = 0;
  for (let p = 1; p <= 1000; p *= 10) noCarry += (ns.reduce((s, x) => s + Math.floor(x / p) % 10, 0) % 10) * p;
  const steps = [];
  let carry = 0;
  for (const [p, name] of [[1, 'יחידות'], [10, 'עשרות'], [100, 'מאות'], [1000, 'אלפים']]) {
    const ds = ns.map(x => Math.floor(x / p) % 10);
    const s = ds.reduce((a, b) => a + b, 0) + carry;
    steps.push(`${name}: ${ds.join('+')}${carry ? `+${carry}` : ''} = ${s}`);
    carry = Math.floor(s / 10);
  }
  const expl = `${steps.join(' · ')} → ${fmt(ans)}.`;
  // column: shown stacked, right-aligned, with the sign on the last row and a line underneath (as in the exam)
  const item = mc('חברו בטור:', fmt(ans), nums(ans, [noCarry, ans + 100, ans - 10, ans + 1000]), expl, `${ns.map(fmt).join(' + ')} = ?`);
  item.column = { op: '+', nums: ns.map(String) };
  return item;
}

export function sub(a, b) {
  const ans = a - b;
  const tens = Math.floor(b / 10) * 10, units = b % 10;
  // classic error: smaller digit taken from the larger one
  const wrong = a >= 100 ? null : (Math.floor(a / 10) - Math.floor(b / 10)) * 10 + Math.abs((a % 10) - units);
  const expl = units
    ? `${a} − ${tens} = ${a - tens}, ואז ${a - tens} − ${units} = ${ans}.`
    : `${a} − ${b} = ${ans}.`;
  return mc('חסרו:', ans, nums(ans, [wrong, ans + 10, ans - 10, ans + 1]).map(String), expl, `${a} − ${b} = ?`);
}

// missing number: 'minuend' (__ − b = c), 'subtrahend' (a − __ = c)
export function subMissing(kind, x, y) {
  const ans = kind === 'minuend' ? x + y : x - y;
  const expr = kind === 'minuend' ? `☐ − ${x} = ${y}` : `${x} − ☐ = ${y}`;
  const expl = kind === 'minuend' ? `☐ = ${y} + ${x} = ${ans}. בדיקה: ${ans} − ${x} = ${y}.`
                                  : `☐ = ${x} − ${y} = ${ans}. בדיקה: ${x} − ${ans} = ${y}.`;
  const cands = kind === 'minuend' ? [x - y, ans + 10, ans - 1] : [x + y, ans + 10, ans - 10];
  return mc('איזה מספר חסר?', ans, nums(ans, cands), expl, expr);
}

// ---------- part C: multiplication and division ----------
export function fact(a, op, b) {
  if (op === '×') {
    const ans = a * b;
    return mc('פתרו:', ans, nums(ans, [ans + a, ans - b, ans + b, a + b]),
      `${a} × ${b} = ${ans} (${b} פעמים ${a}).`, `${a} × ${b} = ?`);
  }
  const ans = a / b;
  return mc('פתרו:', ans, nums(ans, [ans + 1, ans - 1, b, ans + 2]),
    `${a} ÷ ${b} = ${ans}, כי ${ans} × ${b} = ${a}.`, `${a} ÷ ${b} = ?`);
}

// missing factor / dividend: '☐ × b = c', 'a × ☐ = c', '☐ ÷ b = c'
export function factMissing(form, x, y) {
  let ans, expr, expl;
  if (form === 'dividend') { ans = x * y; expr = `☐ ÷ ${x} = ${y}`; expl = `☐ = ${y} × ${x} = ${ans}. בדיקה: ${ans} ÷ ${x} = ${y}.`; }
  else if (form === 'left') { ans = y / x; expr = `☐ × ${x} = ${y}`; expl = `☐ = ${y} ÷ ${x} = ${ans}, כי ${ans} × ${x} = ${y}.`; }
  else { ans = y / x; expr = `${x} × ☐ = ${y}`; expl = `☐ = ${y} ÷ ${x} = ${ans}, כי ${x} × ${ans} = ${y}.`; }
  return mc('איזה מספר חסר?', ans, nums(ans, [ans + 1, ans - 1, form === 'dividend' ? x + y : y - x, ans + 2]), expl, expr);
}

export function family(a, b) {
  const c = a * b;
  return mc(`נתון: ${c} = ${a} × ${b}. איזה תרגיל שייך לאותה משפחת תרגילים?`, `${c} ÷ ${a} = ${b}`,
    [`${a} ÷ ${b} = ${c}`, `${c} − ${a} = ${b}`, `${c} ÷ ${b} = ${a + 1}`],
    `באותה משפחה: ${b} × ${a} = ${c}, ${c} ÷ ${a} = ${b}, ${c} ÷ ${b} = ${a}.`);
}

// ---------- shared ----------
export function custom(q, answer, distractors, explanation, expr) {
  return mc(q, answer, distractors, explanation, expr);
}

// length: m + cm → cm
export function mToCm(m, cm) {
  const ans = m * 100 + cm;
  return mc('המירו יחידות:', `${ans} סנטימטר`,
    nums(ans, [m * 1000 + cm, m * 1000 + cm * 10, m + cm, m * 10 + cm, Number(`${m}${cm}`)]).map(x => `${x} סנטימטר`),
    `1 מטר = 100 סנטימטר, לכן ${m} מטר = ${m * 100} ס״מ, ועוד ${cm} ס״מ = ${ans} סנטימטר.`,
    `${m} מטר ו־${cm} סנטימטר = ? סנטימטר`);
}
export function kgToG(kg, g) {
  const ans = kg * 1000 + g;
  return mc('המירו יחידות:', `${fmt(ans)} גרם`,
    nums(ans, [kg * 100 + g, kg + g, kg * 10000 + g, kg * 1000 + g * 10, Number(`${kg}${g}`)]).map(x => `${x} גרם`),
    `1 ק״ג = 1,000 גרם, לכן ${kg} ק״ג = ${fmt(kg * 1000)} גרם, ועוד ${g} גרם = ${fmt(ans)} גרם.`,
    `${kg} ק״ג ו־${g} גרם = ? גרם`);
}
export function timeTo(n, from) {   // from: 'שעות' → דקות, 'דקות' → שניות
  const to = from === 'שעות' ? 'דקות' : 'שניות';
  const unit = from === 'שעות' ? 'שעה' : 'דקה';
  const ans = n * 60;
  return mc('המירו יחידות:', `${ans} ${to}`, [`${n * 100} ${to}`, `${n * 10} ${to}`, `${ans + 60} ${to}`],
    `${unit} אחת = 60 ${to}, לכן ${n} ${from} = ${n} × 60 = ${ans} ${to}.`, `${n} ${from} = ? ${to}`);
}
export function cmToM(n) {
  const m = Math.floor(n / 100), r = n % 100;
  const say = (a, b) => `${a} מטר ו־${b} סנטימטר`;
  const cands = [n % 10 === 0 ? `${n / 10} מטר` : `${Math.floor(n / 10)} מטר ו־${n % 10} סנטימטר`, say(m * 10, r), say(m, r % 10 === 0 ? r / 10 : r * 10), say(m + 1, r)];
  return mc('המירו יחידות:', say(m, r), cands,
    `100 סנטימטר = מטר, לכן ב־${n} ס״מ יש ${m} מטר (${m * 100} ס״מ) ועוד ${r} סנטימטר.`, `${n} סנטימטר = ? מטר ו־? סנטימטר`);
}

// right angles in a described shape
export function rightAngles(shape, count, why) {
  return mc(`כמה זוויות ישרות יש ב${shape}?`, count, [0, 1, 2, 3, 4, 5].filter(n => n !== count).slice(0, 3), why);
}

export function triangle(a, b, c) {
  const kind = a === b && b === c ? 'שווה צלעות' : (a === b || b === c || a === c) ? 'שווה שוקיים' : 'שונה צלעות';
  const why = kind === 'שווה צלעות' ? 'כל שלוש הצלעות שוות.'
    : kind === 'שווה שוקיים' ? 'שתי צלעות שוות (השוקיים) והשלישית שונה.' : 'כל הצלעות באורכים שונים.';
  return mc(`למשולש צלעות באורך ${a}, ${b} ו־${c} ס״מ. איזה משולש זה?`, kind,
    ['שווה צלעות', 'שווה שוקיים', 'שונה צלעות'].filter(k => k !== kind), why);
}

// ---------- validation ----------
export function validate(exams) {
  const problems = [];
  const ids = new Set();
  for (const ex of exams) {
    if (ids.has(ex.id)) problems.push(`duplicate exam id ${ex.id}`);
    ids.add(ex.id);
    if (!ex.title || !Array.isArray(ex.parts) || !ex.parts.length) problems.push(`${ex.id}: needs title and parts`);
    for (const part of ex.parts) {
      if (!/^[a-f]$/.test(part.id) || !part.title) problems.push(`${ex.id}/${part.id}: part id must be a–f and have a title`);
      if (part.passage && (!part.passage.title || typeof part.passage.text !== 'string' || part.passage.text.length < 80))
        problems.push(`${ex.id}/${part.id}: passage needs a title and text`);
      if (!part.questions.length) problems.push(`${ex.id}/${part.id}: no questions`);
      part.questions.forEach((q, i) => {
        const where = `${ex.id}/${part.id}#${i + 1}`;
        if (!q.q || !q.explanation) problems.push(`${where}: missing text/explanation`);
        if (!Array.isArray(q.options) || q.options.length < 3) problems.push(`${where}: needs ≥3 options (${q.options})`);
        if (!q.options.includes(q.answer)) problems.push(`${where}: answer not in options`);
        if (new Set(q.options).size !== q.options.length) problems.push(`${where}: duplicate options`);
      });
    }
  }
  return problems;
}
