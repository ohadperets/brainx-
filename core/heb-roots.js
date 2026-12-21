// ===== הכתבה לפי שורש — Hebrew root dictation practice (grade 3) =====
// One "root pack" per school dictation test (e.g. "10 words from the root ק.ר.א on Friday").
// The pack holds the word family (with niqqud, two example sentences each), homophone traps,
// riddles and "not in the family" words; every activity is generated from it, so next week's
// root only needs a new entry in HEB_ROOT_PACKS.
//
// Routes: 'root-hub' (menu + readiness), 'root-learn' (word family), 'root-paper' (paper dictation
// read by a parent), 'root-play' (every activity; in GAME_REGISTRY).
// Built on the shared engine: playSound / AudioManager.tick, AutoAdvance / T, finishGame, speak().

const HEB_ROOT_PACKS = [
  {
    id: 'kra', grade: 3, root: 'ק.ר.א', letters: ['ק', 'ר', 'א'], testDate: '2026-12-25',
    title: 'משפחת השורש ק.ר.א',
    meaning: 'כל מה שקשור לקריאה – לקרוא ספר, או לקרוא למישהו (לקרוא בשם).',
    words: [
      { w: 'קרא', n: 'קָרָא', cat: 'past', who: 'הוא · עבר', s: ['אתמול דני ___ ספר על דינוזאורים.', 'המורה ___ לי לבוא ללוח.'] },
      { w: 'קראה', n: 'קָרְאָה', cat: 'past', who: 'היא · עבר', s: ['נועה ___ את כל הספר בשבוע אחד.', 'אמא ___ לנו לבוא לארוחת ערב.'] },
      { w: 'קראתי', n: 'קָרָאתִי', cat: 'past', who: 'אני · עבר', s: ['אמש ___ שני פרקים לפני השינה.', '___ לך שלוש פעמים, למה לא ענית?'] },
      { w: 'קראת', n: 'קָרָאתָ', cat: 'past', who: 'אתה / את · עבר', s: ['האם ___ את המכתב ששלחתי לך?', '___ את ההוראות לפני שהתחלת?'] },
      { w: 'קראנו', n: 'קָרָאנוּ', cat: 'past', who: 'אנחנו · עבר', s: ['בשיעור עברית ___ שיר על החורף.', 'אתמול ___ יחד סיפור מצחיק.'] },
      { w: 'קראו', n: 'קָרְאוּ', cat: 'past', who: 'הם / הן · עבר', s: ['הילדים ___ את ההודעה על הלוח.', 'השכנים ___ לנו מהחלון.'] },
      { w: 'הקריא', n: 'הִקְרִיא', cat: 'past', who: 'הוא · עבר (קרא בקול לאחרים)', s: ['המורה ___ לנו סיפור מצחיק.', 'המנהל ___ את ההודעה בטקס.'] },
      { w: 'קורא', n: 'קוֹרֵא', cat: 'present', who: 'הוא · הווה', s: ['סבא ___ עיתון כל בוקר.', 'יואב ___ ספרי הרפתקאות.'] },
      { w: 'קוראת', n: 'קוֹרֵאת', cat: 'present', who: 'היא · הווה', s: ['אמא ___ לי סיפור לפני השינה.', 'מיכל ___ מהר מאוד.'] },
      { w: 'קוראים', n: 'קוֹרְאִים', cat: 'present', who: 'הם · הווה', s: ['בספרייה כולם ___ בשקט.', '___ לי תמר, ומה שמך?'] },
      { w: 'קוראות', n: 'קוֹרְאוֹת', cat: 'present', who: 'הן · הווה', s: ['הבנות ___ את ההוראות בעיון.', 'התלמידות ___ שיר מול הכיתה.'] },
      { w: 'מקריאה', n: 'מַקְרִיאָה', cat: 'present', who: 'היא · הווה (קוראת בקול לאחרים)', s: ['הגננת ___ לילדים סיפור.', 'סבתא ___ לי שירים מהספר הישן.'] },
      { w: 'אקרא', n: 'אֶקְרָא', cat: 'future', who: 'אני · עתיד', s: ['מחר ___ את הספר החדש שקיבלתי.', 'אני ___ לך כשהאוכל יהיה מוכן.'] },
      { w: 'יקרא', n: 'יִקְרָא', cat: 'future', who: 'הוא · עתיד', s: ['מחר המורה ___ את שמות הזוכים.', 'אבא ___ לנו כשיגיע הזמן לצאת.'] },
      { w: 'תקרא', n: 'תִּקְרָא', cat: 'future', who: 'היא / אתה · עתיד', s: ['מחר מיכל ___ את החיבור שלה בכיתה.', 'דנה ___ לנו סיפור בטיול.'] },
      { w: 'נקרא', n: 'נִקְרָא', cat: 'future', who: 'אנחנו · עתיד', s: ['בחופש ___ יחד הרבה ספרים.', 'בואו ___ את השאלה עוד פעם בקול.'] },
      { w: 'לקרוא', n: 'לִקְרוֹא', cat: 'noun', who: 'שם הפועל', alt: ['לקרא'], s: ['אני אוהב ___ ספרי קומיקס.', 'בכיתה א׳ למדנו ___ ולכתוב.'] },
      { w: 'קריאה', n: 'קְרִיאָה', cat: 'noun', who: 'שם הפעולה', s: ['שעת ___ היא השעה האהובה עליי.', '___ בקול עוזרת להבין את הסיפור.'] },
      { w: 'מקראה', n: 'מִקְרָאָה', cat: 'noun', who: 'שם עצם – ספר ללימוד קריאה', s: ['בכיתה א׳ למדנו לקרוא מתוך ___.', 'המורה ביקשה לפתוח את ___ בעמוד עשר.'] },
      { w: 'קריא', n: 'קָרִיא', cat: 'noun', who: 'תואר – שקל לקרוא אותו', s: ['כתב היד שלך ___ וברור.', 'השלט קטן מדי ולא ___ מרחוק.'] },
    ],
    cats: {
      past: { title: 'עבר – מה כבר קרה', icon: '⏪', tip: 'הא׳ נשארת גם כשמוסיפים סוף: קָרָאתִי, קָרָאנוּ, קָרְאוּ.' },
      present: { title: 'הווה – מה קורה עכשיו', icon: '▶️', tip: 'בהווה יש ו׳ אחרי הק׳: קוֹרֵא, קוֹרֵאת, קוֹרְאִים, קוֹרְאוֹת.' },
      future: { title: 'עתיד – מה יקרה', icon: '⏩', tip: 'אות אחת בהתחלה (א / י / ת / נ) ואחריה ק-ר-א: אֶקְרָא, יִקְרָא, תִּקְרָא, נִקְרָא.' },
      noun: { title: 'שמות ומילים נוספות', icon: '📚', tip: 'לִקְרוֹא עם ו׳ · קְרִיאָה ומַקְרִיאָה עם י׳ · מִקְרָאָה מתחילה במ׳.' },
    },
    rules: [
      { icon: '🔑', text: 'תמיד ק׳ (קוף) – אף פעם לא כ׳.' },
      { icon: '🤫', text: 'הא׳ של ק.ר.א שקטה – לא שומעים אותה, אבל תמיד כותבים אותה! (קָרָאתִי, יִקְרָא)' },
      { icon: '👂', text: 'לא לבלבל: קָרָא (א׳) = ספר / קריאה בשם · קָרָה (ה׳) = משהו התרחש · קָרַע (ע׳) = תלש.' },
      { icon: '🎯', text: 'בסוף המילה ת׳ ולא ט׳: קוֹרֵאת, קָרָאתִי.' },
    ],
    // same sound, different spelling and meaning
    sounds: [
      { s: 'דני ___ ספר עד הסוף.', o: ['קרא', 'קרה', 'קרע'], a: 'קרא' },
      { s: 'מה ___ לך? למה אתה בוכה?', o: ['קרא', 'קרה', 'קרע'], a: 'קרה' },
      { s: 'החתול ___ את השקית בציפורניים.', o: ['קרא', 'קרה', 'קרע'], a: 'קרע' },
      { s: 'המורה ___ בשמי ואני קמתי.', o: ['קרא', 'קרה', 'קרע'], a: 'קרא' },
      { s: 'אתמול ___ דבר מצחיק בהפסקה.', o: ['קרא', 'קרה', 'קרע'], a: 'קרה' },
      { s: 'הילד ___ דף מהמחברת וזרק אותו לפח.', o: ['קרא', 'קרה', 'קרע'], a: 'קרע' },
      { s: 'לא ___ כלום, הכול בסדר!', o: ['קרא', 'קרה', 'קרע'], a: 'קרה' },
      { s: 'מה ___ פה? למה כולם צועקים?', o: ['קורא', 'קורה', 'קורע'], a: 'קורה' },
      { s: 'אבא ___ את העיתון בכורסה.', o: ['קורא', 'קורה', 'קורע'], a: 'קורא' },
      { s: 'התינוק ___ את העיתון לחתיכות.', o: ['קורא', 'קורה', 'קורע'], a: 'קורע' },
      { s: 'נועה ___ את הסיפור לאחיה הקטן.', o: ['קראה', 'קרתה', 'קרעה'], a: 'קראה' },
      { s: 'דנה ___ את המכנסיים כשנפלה.', o: ['קראה', 'קרתה', 'קרעה'], a: 'קרעה' },
      { s: 'ההפתעה ___ בדיוק ביום ההולדת שלי.', o: ['קראה', 'קרתה', 'קרעה'], a: 'קרתה' },
      { s: 'שעת ___ בספרייה היא הכי שקטה.', o: ['קריאה', 'קריעה'], a: 'קריאה' },
      { s: 'שמענו רעש של ___ נייר.', o: ['קריאה', 'קריעה'], a: 'קריעה' },
      { s: '___ את העטיפה ומצאתי בפנים מתנה.', o: ['קראתי', 'קרעתי'], a: 'קרעתי' },
      { s: '___ את כל הספר בסוף השבוע.', o: ['קראתי', 'קרעתי'], a: 'קראתי' },
    ],
    soundWhy: {
      'קרא': 'עם א׳ – מהשורש ק.ר.א: קוראים ספר, או קוראים למישהו.',
      'קורא': 'עם א׳ – מהשורש ק.ר.א: קוראים ספר, או קוראים למישהו.',
      'קראה': 'עם א׳ – מהשורש ק.ר.א: קוראים ספר, או קוראים למישהו.',
      'קריאה': 'עם א׳ – מהשורש ק.ר.א: קוראים ספר, או קוראים למישהו.',
      'קראתי': 'עם א׳ – מהשורש ק.ר.א: קוראים ספר, או קוראים למישהו.',
      'קרה': 'עם ה׳ – מהשורש ק.ר.ה: משהו התרחש.',
      'קורה': 'עם ה׳ – מהשורש ק.ר.ה: משהו מתרחש.',
      'קרתה': 'מהשורש ק.ר.ה: משהו התרחש (היא).',
      'קרע': 'עם ע׳ – מהשורש ק.ר.ע: תלש לחתיכות.',
      'קורע': 'עם ע׳ – מהשורש ק.ר.ע: תולש לחתיכות.',
      'קרעה': 'עם ע׳ – מהשורש ק.ר.ע: תלשה לחתיכות.',
      'קריעה': 'עם ע׳ – מהשורש ק.ר.ע: תלישה לחתיכות.',
      'קרעתי': 'עם ע׳ – מהשורש ק.ר.ע: תלשתי לחתיכות.',
    },
    // look alike, but a different root
    intruders: [
      { n: 'קָרָה', root: 'ק.ר.ה' }, { n: 'מִקְרֶה', root: 'ק.ר.ה' }, { n: 'קוֹרֶה', root: 'ק.ר.ה' },
      { n: 'קָרַע', root: 'ק.ר.ע' }, { n: 'קְרִיעָה', root: 'ק.ר.ע' }, { n: 'קָרוֹב', root: 'ק.ר.ב' },
      { n: 'מִתְקָרֵב', root: 'ק.ר.ב' }, { n: 'קֶרַח', root: 'ק.ר.ח' }, { n: 'מְקָרֵר', root: 'ק.ר.ר' },
      { n: 'קָרִיר', root: 'ק.ר.ר' }, { n: 'קֶרֶן', root: 'ק.ר.ן' }, { n: 'כָּרַע', root: 'כ.ר.ע' },
      { n: 'יָקָר', root: 'י.ק.ר' }, { n: 'רָקַד', root: 'ר.ק.ד' },
    ],
    riddles: [
      { q: 'אני ספר מיוחד שממנו לומדים לקרוא בכיתה א׳. מי אני?', a: 'מקראה' },
      { q: 'סבא מחזיק עיתון ועיניו רצות על השורות. מה הוא עושה עכשיו?', a: 'קורא' },
      { q: 'זה שם הפעולה של מי שקורא: "שעת ___".', a: 'קריאה' },
      { q: 'כך אומרים על כתב יד ברור, שקל לקרוא אותו.', a: 'קריא' },
      { q: 'המורה קרא בקול כדי שכל הכיתה תשמע. במילה אחת – מה הוא עשה?', a: 'הקריא', not: ['קרא'] },
      { q: 'אני באה אחרי "אני אוהב..." או "אני רוצה...". מי אני?', a: 'לקרוא', not: ['קריאה'] },
      { q: 'אתמול סיימתי ספר. איך אגיד את זה? "אתמול ___ ספר."', a: 'קראתי' },
      { q: 'מה אעשה מחר עם הספר החדש? "מחר ___ אותו."', a: 'אקרא' },
      { q: 'כך מציגים את השם שלנו: "___ לי דנה."', a: 'קוראים', not: ['קראו'] },
      { q: 'אני והחברים סיימנו לקרוא את הסיפור. מה עשינו?', a: 'קראנו' },
      { q: 'הבנות יושבות עכשיו בספרייה עם ספרים. מה הן עושות?', a: 'קוראות' },
      { q: 'הגננת קוראת בקול סיפור לילדי הגן. במילה אחת – מה היא עושה?', a: 'מקריאה', not: ['קוראת'] },
    ],
  },
];

// ---------------------------------------------------------------------
// activities
// ---------------------------------------------------------------------
const ROOT_MODES = {
  dictate: { title: 'הכתבה מתורגלת', icon: '🎧', desc: 'שומעים, כותבים, ובודקים מיד', tone: 'blue', n: 10 },
  build: { title: 'בונים מילה', icon: '🔤', desc: 'מסדרים אותיות – בלי אותיות מלכודת', tone: 'teal', n: 8 },
  spell: { title: 'איזה כתיב נכון?', icon: '🔍', desc: 'מוצאים את המילה הכתובה נכון', tone: 'purple', n: 10 },
  missing: { title: 'האות החסרה', icon: '🧩', desc: 'א׳ או ה׳? ק׳ או כ׳?', tone: 'amber', n: 10 },
  sound: { title: 'קרא, קרה או קרע?', icon: '👂', desc: 'נשמע אותו דבר – נכתב אחרת', tone: 'rose', n: 10 },
  family: { title: 'מי לא מהמשפחה?', icon: '🌳', desc: 'בלשי שורשים', tone: 'green', n: 8 },
  riddle: { title: 'חידות מילים', icon: '🕵️', desc: 'איזו מילה מסתתרת כאן?', tone: 'orange', n: 8 },
  speed: { title: 'בודק האיות', icon: '⚡', desc: '45 שניות – נכון או טעות?', tone: 'pink', n: 0 },
  mix: { title: 'תרגול מעורב', icon: '🎲', desc: 'קצת מכל דבר', tone: 'blue', n: 10 },
  test: { title: 'מבחן דמה – כמו ביום שישי', icon: '📝', desc: '10 מילים, בלי עזרה, ציון בסוף', tone: 'rose', n: 10 },
};
if (typeof TIMED_TARGETS !== 'undefined') TIMED_TARGETS['root-speed'] = { 3: 12, 6: 16 };

let rootState = { mode: null, questions: [], current: 0, score: 0, run: 0, answered: false, mistakes: [], tries: 0, built: [], focus: null };

// ---------- helpers ----------
const rtEsc = s => (typeof escapeText === 'function' ? escapeText(s) : String(s ?? ''));
const rtShuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rtPick = arr => arr[Math.floor(Math.random() * arr.length)];
const RT_MARKS = /[\u0591-\u05C7]/g;
const rtPlain = s => String(s ?? '').replace(RT_MARKS, '').replace(/[^\u05D0-\u05EA]/g, '');

function rootPack() {
  const grade = typeof normalizeGrade === 'function' ? normalizeGrade(typeof profile !== 'undefined' ? profile?.grade : 3) : 3;
  return HEB_ROOT_PACKS.find(p => p.grade === grade) || null;
}

function rtDaysLeft(pack) {
  if (!pack || !pack.testDate) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const test = new Date(pack.testDate + 'T00:00:00');
  return Math.round((test - today) / 86400000);
}
function rtCountdownText(pack) {
  const d = rtDaysLeft(pack);
  if (d == null || d < 0) return '';
  if (d === 0) return '🗓️ המבחן היום – בהצלחה! 🍀';
  if (d === 1) return '🗓️ המבחן מחר – עוד חזרה אחת קטנה!';
  return `🗓️ מבחן הכתבה ביום ${['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][new Date(pack.testDate + 'T00:00:00').getDay()]} · עוד ${d} ימים`;
}

// letters of the root inside a word (works with or without niqqud): wraps them in <b class="rt-root">
function rtMark(word, pack = rootPack()) {
  const groups = [];
  for (const ch of String(word)) {
    if (/[\u0591-\u05C7]/.test(ch) && groups.length) groups[groups.length - 1] += ch;
    else groups.push(ch);
  }
  const hit = new Set();
  let k = 0;
  if (pack) groups.forEach((g, i) => { if (k < pack.letters.length && g[0] === pack.letters[k]) { hit.add(i); k++; } });
  if (k < (pack ? pack.letters.length : 0)) return rtEsc(word);
  return groups.map((g, i) => hit.has(i) ? `<b class="rt-root">${rtEsc(g)}</b>` : rtEsc(g)).join('');
}

function rtWord(w, pack = rootPack()) { return pack && pack.words.find(x => x.w === w); }
function rtAccepts(word, typed) {
  const t = rtPlain(typed);
  return t === word.w || (word.alt || []).includes(t);
}
const rtBlank = s => rtEsc(s).replace('___', '<span class="rt-blank">______</span>');
const rtFilled = (s, w) => rtEsc(s).replace('___', `<span class="rt-fill">${rtEsc(w)}</span>`);

// ---------- speech ----------
function rtHasVoice() {
  try {
    const pack = rootPack();
    if (pack && typeof ROOT_VOICE !== 'undefined' && ROOT_VOICE.packs && ROOT_VOICE.packs[pack.id]) return true;
    if (typeof nativeTts === 'function' && nativeTts()) return true;
    return !!(window.speechSynthesis && window.speechSynthesis.getVoices().some(v => /^(he|iw)/i.test(v.lang || '')));
  } catch (e) { return false; }
}
// Narration: natural pre-recorded clips (Microsoft neural voice, generated once by
// tools/build-root-voice.mjs into audio/voice/<pack>/, listed in core/heb-roots-voice.js). Words without a
// clip, or devices where the clip can't play, fall back to the device text-to-speech.
// teacher style: word – sentence – word
// spoken form: letter names read as names (כיתה א׳ → כִּתָּה אָלֶף)
const RT_SPOKEN = { 'א׳': 'אָלֶף', 'ב׳': 'בֵּית', 'ג׳': 'גִּימֶל' };
function rtClipText(word, sentence) {
  if (!sentence) return word.n;
  const s = sentence.replace('___', word.n).replace(/[אבג]׳/g, m => RT_SPOKEN[m] || m);
  return `${word.n}. ${s} ${word.n}.`;
}
function rtHash(str) {                        // FNV-1a, base 36 — same in the browser and the build tool
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
const rtClipKey = (kind, text) => rtHash(kind + '|' + text);
// every clip a pack needs: the word, the word slowly, and word–sentence–word for each sentence
function rtClips(pack) {
  const out = [];
  for (const w of pack.words) {
    out.push({ kind: 'word', text: w.n }, { kind: 'slow', text: w.n });
    for (const s of w.s) out.push({ kind: 'say', text: rtClipText(w, s) });
  }
  return out.map(c => ({ ...c, key: rtClipKey(c.kind, c.text) }));
}
function rtClipUrl(kind, text, pack = rootPack()) {
  const v = typeof ROOT_VOICE !== 'undefined' && pack && ROOT_VOICE.packs && ROOT_VOICE.packs[pack.id];
  if (!v) return null;
  const key = rtClipKey(kind, text);
  return v.keys.includes(key) ? `${v.base}${key}.mp3` : null;
}
function rtSay(word, sentence, slow) {
  if (!word) return;
  const kind = slow ? 'slow' : sentence ? 'say' : 'word';
  const url = rtClipUrl(kind, kind === 'say' ? rtClipText(word, sentence) : word.n);
  const fallback = () => { if (typeof speak === 'function') speak(rtClipText(word, sentence), 'he-IL', slow ? 0.55 : 0.8); };
  if (typeof stopSpeech === 'function') stopSpeech();
  if (url && typeof AudioManager !== 'undefined' && AudioManager.speakClip) {
    AudioManager.speakClip(url).then(ok => { if (!ok) fallback(); }, fallback);
  } else fallback();
}
function rtSayCurrent(slow) {
  const q = rootState.questions[rootState.current];
  if (q && q.word) rtSay(q.word, q.s, slow);
}
function rtSayWord(w) { const word = rtWord(w); if (word) rtSay(word, word.s[0]); }

// ---------- weak words (per profile, this device) ----------
function rtWeakKey() { return `brainx-root-weak-${typeof currentUserId !== 'undefined' ? currentUserId : 'anon'}`; }
function rtWeak() { try { return JSON.parse(localStorage.getItem(rtWeakKey()) || '{}'); } catch (e) { return {}; } }
function rtMarkWeak(w, delta) {
  try {
    const all = rtWeak(), pack = rootPack();
    const m = all[pack.id] = all[pack.id] || {};
    m[w] = Math.max(0, (m[w] || 0) + delta);
    if (!m[w]) delete m[w];
    localStorage.setItem(rtWeakKey(), JSON.stringify(all));
  } catch (e) { /* storage is optional */ }
}
// n words: words the child got wrong before come first (up to half), the rest random
function rtPickWords(n, pack = rootPack()) {
  const weak = rtWeak()[pack.id] || {};
  const hard = rtShuffle(pack.words.filter(w => weak[w.w])).sort((a, b) => weak[b.w] - weak[a.w]).slice(0, Math.ceil(n / 2));
  const rest = rtShuffle(pack.words.filter(w => !hard.includes(w)));
  return rtShuffle([...hard, ...rest].slice(0, n));
}

// ---------- spelling traps ----------
// plausible misspellings of a word: silent א → ה / ע / dropped, ק → כ, ת → ט, dropped ו / י, ם → מ
function rtMisspell(w, pack = rootPack()) {
  const bank = new Set(pack.words.flatMap(x => [x.w, ...(x.alt || [])]));
  const out = [];
  const add = (x, tag) => { if (x && x.length > 1 && x !== w && !bank.has(x) && !out.some(o => o.x === x)) out.push({ x, tag }); };
  const at = (i, c) => w.slice(0, i) + c + w.slice(i + 1);
  [...w].forEach((ch, i) => {
    if (ch === 'א') { add(at(i, 'ה'), 'aleph'); add(at(i, 'ע'), 'aleph'); add(at(i, ''), 'aleph-drop'); }
    if (ch === 'ק') add(at(i, 'כ'), 'kuf');
    if (ch === 'ת') add(at(i, 'ט'), 'tav');
    if (ch === 'ו' && i > 0 && i < w.length - 1) add(at(i, ''), 'vav');
    if (ch === 'י') { add(at(i, ''), 'yod'); add(at(i, 'יי'), 'yod'); }
    if (ch === 'ם') add(at(i, 'מ'), 'final');
  });
  return out;
}
// three distractors, as many different kinds of mistake as possible
function rtDistractors(w, k = 3) {
  const all = rtShuffle(rtMisspell(w));
  const picked = [];
  for (const o of all) if (picked.length < k && !picked.some(p => p.tag === o.tag)) picked.push(o);
  for (const o of all) if (picked.length < k && !picked.includes(o)) picked.push(o);
  return picked.map(o => o.x);
}

// ---------- what went wrong (typed vs. correct) ----------
// edit-distance alignment → list of [typedChar|null, targetChar|null]
function rtAlign(a, b) {
  a = [...a]; b = [...b];
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const ops = [];
  let i = a.length, j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { ops.unshift([a[i - 1], b[j - 1]]); i--; j--; }
    else if (j > 0 && d[i][j] === d[i][j - 1] + 1) { ops.unshift([null, b[j - 1]]); j--; }
    else { ops.unshift([a[i - 1], null]); i--; }
  }
  return ops;
}
function rtTip(typed, target) {
  const t = rtPlain(typed);
  if (!t) return 'לא נכתבה מילה. הקשיבו שוב ונסו לכתוב לפי הצלילים, ואל תשכחו את אותיות השורש ק-ר-א.';
  const ops = rtAlign(t, target);
  const has = (x, y) => ops.some(([p, q]) => p === x && q === y);
  if (has('ה', 'א') || has('ע', 'א')) return 'בשורש ק.ר.א כותבים א׳ – לא ה׳ ולא ע׳! (קָרָה עם ה׳ = משהו התרחש, קָרַע עם ע׳ = תלש)';
  if (has(null, 'א')) return 'שכחתם את הא׳! לא שומעים אותה, אבל היא חלק מהשורש ק.ר.א ותמיד נכתבת.';
  if (has('כ', 'ק')) return 'השורש מתחיל בק׳ (קוף), לא בכ׳.';
  if (has('ט', 'ת')) return 'כאן כותבים ת׳ (תו), לא ט׳ – כמו בקוֹרֵאת ובקָרָאתִי.';
  if (has('מ', 'ם')) return 'בסוף מילה כותבים מ׳ סופית: ם.';
  if (has(null, 'ו')) return target.startsWith('קו') ? 'בהווה יש ו׳ אחרי הק׳: קוֹרֵא, קוֹרֵאת, קוֹרְאִים.' : 'חסרה ו׳ – שומעים "או/או" וכותבים ו׳.';
  if (has(null, 'י')) return 'חסרה י׳ – שומעים "אִי" וכותבים י׳: קְרִיאָה, הִקְרִיא, מַקְרִיאָה.';
  if (has('י', null)) return 'יש כאן י׳ מיותרת – בדקו לאט אות אחר אות.';
  if (has('ו', null)) return 'יש כאן ו׳ מיותרת – בדקו לאט אות אחר אות.';
  return 'השוו אות אחר אות למילה הנכונה. אותיות השורש ק-ר-א מסומנות בצבע.';
}
// typed word with the wrong / extra letters marked, and the missing ones shown as ▢
function rtDiffHtml(typed, target) {
  const t = rtPlain(typed);
  if (!t) return '<span class="rt-bad">—</span>';
  return rtAlign(t, target).map(([p, q]) =>
    p === q ? rtEsc(p) : p == null ? '<span class="rt-miss">▢</span>' : `<span class="rt-bad">${rtEsc(p)}</span>`).join('');
}

// ---------- question builders ----------
function rtSpellQ(word) {
  const s = rtPick(word.s);
  const options = rtShuffle([word.w, ...rtDistractors(word.w)]);
  return { type: 'choice', kind: 'spell', word, s, options, answer: options.indexOf(word.w), sayable: true,
    prompt: `<div class="rt-ask">איך כותבים נכון את המילה החסרה?</div><div class="rt-sentence">${rtBlank(s)}</div>`,
    label: s };
}
const RT_TRAP_LETTERS = { 'א': ['א', 'ה', 'ע'], 'ק': ['ק', 'כ'], 'ת': ['ת', 'ט'], 'ם': ['ם', 'מ'] };
function rtMissingQ(word) {
  const spots = [...word.w].map((c, i) => (RT_TRAP_LETTERS[c] ? i : -1)).filter(i => i >= 0);
  const p = rtPick(spots);
  const ch = word.w[p];
  const options = rtShuffle(RT_TRAP_LETTERS[ch]);
  const s = rtPick(word.s);
  const letters = [...word.w].map((c, i) => (i === p ? '<span class="rt-gap">?</span>' : `<span>${rtEsc(c)}</span>`)).join('');
  return { type: 'choice', kind: 'missing', word, s, pos: p, options, answer: options.indexOf(ch), sayable: true, letterOpts: true,
    prompt: `<div class="rt-ask">איזו אות חסרה?</div><div class="rt-sentence">${rtBlank(s)}</div><div class="rt-letters" dir="rtl">${letters}</div>`,
    label: `${word.w.slice(0, p)}?${word.w.slice(p + 1)}` };
}
function rtSoundQ(item, pack = rootPack()) {
  const options = rtShuffle(item.o);
  const why = item.o.map(o => `<b>${rtEsc(o)}</b> – ${rtEsc(pack.soundWhy[o] || '')}`).join('<br>');
  return { type: 'choice', kind: 'sound', s: item.s, options, answer: options.indexOf(item.a), whyHtml: why,
    prompt: `<div class="rt-ask">כל המילים נשמעות אותו דבר – איזו מתאימה למשפט?</div><div class="rt-sentence">${rtBlank(item.s)}</div>`,
    label: item.s };
}
function rtFamilyQ(pack = rootPack()) {
  const odd = Math.random() < 0.65;           // usually "who is NOT in the family?"
  const fam = rtShuffle(pack.words).slice(0, odd ? 3 : 1).map(w => ({ t: w.n, fam: true }));
  const others = rtShuffle(pack.intruders).slice(0, odd ? 1 : 3).map(x => ({ t: x.n, fam: false, root: x.root }));
  const all = rtShuffle([...fam, ...others]);
  const answer = all.findIndex(x => x.fam !== odd);
  const why = all.filter(x => !x.fam).map(x => `<b>${rtEsc(x.t)}</b> – מהשורש ${rtEsc(x.root)}`).join('<br>') +
    `<br>בכל מילה ממשפחת ${rtEsc(pack.root)} יש ק׳, ר׳ וא׳ – בסדר הזה.`;
  return { type: 'choice', kind: 'family', options: all.map(x => x.t), answer, whyHtml: why, bigOpts: true,
    prompt: `<div class="rt-ask rt-ask-big">${odd ? `מי <u>לא</u> שייך למשפחת ${rtEsc(pack.root)}?` : `מי <u>כן</u> שייך למשפחת ${rtEsc(pack.root)}?`}</div>`,
    label: odd ? `מי לא שייך למשפחת ${pack.root}?` : `מי כן שייך למשפחת ${pack.root}?` };
}
function rtRiddleQ(r, pack = rootPack()) {
  const word = rtWord(r.a, pack);
  const others = rtShuffle(pack.words.filter(w => w.w !== r.a && !(r.not || []).includes(w.w))).slice(0, 3).map(w => w.w);
  const options = rtShuffle([r.a, ...others]);
  return { type: 'choice', kind: 'riddle', word, options, answer: options.indexOf(r.a),
    prompt: `<div class="rt-riddle">🕵️ ${rtEsc(r.q)}</div>`, label: r.q };
}
function rtTypeQ(word) { return { type: 'type', word, s: rtPick(word.s), sayable: true }; }
function rtBuildQ(word) {
  const traps = [];
  for (const c of word.w) for (const t of (RT_TRAP_LETTERS[c] || []).filter(x => x !== c)) if (!traps.includes(t)) traps.push(t);
  const extra = rtShuffle(traps).slice(0, 2);
  while (extra.length < 2) extra.push(rtPick(['ה', 'ע', 'כ', 'ט', 'י', 'ו'].filter(x => !extra.includes(x))));
  return { type: 'build', word, s: rtPick(word.s), tiles: rtShuffle([...word.w, ...extra]).map(c => ({ c, used: false })), sayable: true };
}

function rtBuildRound(mode, focusWords) {
  const pack = rootPack();
  const n = ROOT_MODES[mode].n;
  const words = focusWords && focusWords.length ? rtShuffle(focusWords) : rtPickWords(n, pack);
  switch (mode) {
    case 'dictate': case 'test': return words.slice(0, n).map(rtTypeQ);
    case 'build': return words.slice(0, n).map(rtBuildQ);
    case 'spell': return words.slice(0, n).map(rtSpellQ);
    case 'missing': return words.slice(0, n).map(rtMissingQ);
    case 'sound': return rtShuffle(pack.sounds).slice(0, n).map(x => rtSoundQ(x, pack));
    case 'family': return Array.from({ length: n }, () => rtFamilyQ(pack));
    case 'riddle': return rtShuffle(pack.riddles).slice(0, n).map(x => rtRiddleQ(x, pack));
    case 'mix': {
      const ws = rtPickWords(5, pack);
      return rtShuffle([
        rtSpellQ(ws[0]), rtSpellQ(ws[1]), rtSpellQ(ws[2]), rtMissingQ(ws[3]), rtMissingQ(ws[4]),
        ...rtShuffle(pack.sounds).slice(0, 2).map(x => rtSoundQ(x, pack)),
        rtFamilyQ(pack), rtFamilyQ(pack), rtRiddleQ(rtPick(pack.riddles), pack),
      ]);
    }
    default: return [];
  }
}

// ---------------------------------------------------------------------
// hub
// ---------------------------------------------------------------------
function rtBest(mode, pack = rootPack()) {
  const rec = (typeof getHighScores === 'function' && typeof currentUserId !== 'undefined' && currentUserId) ? getHighScores()[`root-${pack.id}-${mode}`] : null;
  if (!rec || rec.score == null) return null;
  if (mode === 'speed') return Math.min(100, Math.round(rec.score / ((TIMED_TARGETS['root-speed'] || {})[3] || 12) * 100));
  return rec.score;
}
function rtReadiness(pack = rootPack()) {
  const weights = { test: 3, dictate: 2, build: 1, spell: 1, missing: 1, sound: 1, family: 1, riddle: 1, speed: 1, mix: 1 };
  let sum = 0, tot = 0;
  for (const [m, wgt] of Object.entries(weights)) { sum += (rtBest(m, pack) || 0) * wgt; tot += wgt; }
  return Math.round(sum / tot);
}

function renderRootHub() {
  const el = document.getElementById('rt-hub');
  if (!el) return;
  const pack = rootPack();
  if (!pack) { el.innerHTML = '<p class="er-empty">אין כרגע הכתבה לפי שורש לכיתה הזו.</p>'; return; }
  const ready = rtReadiness(pack);
  const count = rtCountdownText(pack);
  const card = m => {
    const meta = ROOT_MODES[m], best = rtBest(m, pack);
    return `<button class="feature-card rt-mode" data-tone="${meta.tone}" onclick="startRoot('${m}')">
        <div class="feature-icon">${meta.icon}</div>
        <div class="feature-name">${rtEsc(meta.title)}</div>
        <div class="feature-desc">${rtEsc(meta.desc)}</div>
        ${best != null ? `<div class="rt-best">🏅 ${best}%</div>` : ''}
      </button>`;
  };
  const weak = Object.keys(rtWeak()[pack.id] || {}).filter(w => rtWord(w, pack));
  el.innerHTML = `
    <div class="rt-hero">
      <div class="rt-hero-root" aria-label="השורש ${rtEsc(pack.root)}">${pack.letters.map(l => `<span>${l}</span>`).join('')}</div>
      <div class="rt-hero-title">${rtEsc(pack.title)}</div>
      <div class="rt-hero-sub">${rtEsc(pack.meaning)}</div>
      ${count ? `<div class="rt-count">${count}</div>` : ''}
      <div class="rt-ready"><div class="rt-ready-row"><span>מוכנות למבחן</span><b>${ready}%</b></div>
        <div class="rt-ready-track"><div class="rt-ready-fill" style="width:${ready}%"></div></div>
        <div class="rt-ready-hint">${ready >= 85 ? '🌟 אתם מוכנים! עוד מבחן דמה אחד לביטחון.' : ready >= 50 ? '💪 בדרך הנכונה – נסו את מבחן הדמה.' : 'מתחילים בלמידת המילים, ואז משחקים ומתרגלים.'}</div></div>
    </div>
    <button class="feature-card rt-wide" data-tone="green" onclick="navigate('root-learn', 'hebrew')">
      <div class="feature-icon">📚</div><div class="feature-name">לומדים את המילים</div>
      <div class="feature-desc">${pack.words.length} מילים מהמשפחה · כללי זהב · האזנה</div>
    </button>
    <h3 class="section-title">🎮 משחקים ותרגול</h3>
    <div class="feature-grid">${['dictate', 'build', 'spell', 'missing', 'sound', 'family', 'riddle', 'speed', 'mix'].map(card).join('')}</div>
    ${weak.length ? `<button class="btn-secondary rt-weak-btn" onclick="startRoot('dictate', true)">🎯 תרגול המילים הקשות לי (${weak.length})</button>` : ''}
    <h3 class="section-title">🏁 לקראת המבחן</h3>
    <div class="feature-grid">
      <div class="rt-wide-wrap">${card('test')}</div>
      <button class="feature-card rt-wide" data-tone="amber" onclick="navigate('root-paper', 'hebrew')">
        <div class="feature-icon">👨‍👩‍👧</div><div class="feature-name">הכתבה על דף עם הורה</div>
        <div class="feature-desc">ההורה מקריא, הילד כותב במחברת – ובודקים יחד</div>
      </button>
    </div>`;
}

function updateHomeRootCard() {
  const card = document.getElementById('home-root-card');
  if (!card) return;
  const pack = rootPack();
  const d = rtDaysLeft(pack);
  const show = !!pack && d != null && d >= 0;
  card.style.display = show ? '' : 'none';
  if (show) {
    const t = document.getElementById('home-root-title'), sub = document.getElementById('home-root-sub');
    if (t) t.textContent = `מבחן הכתבה: שורש ${pack.root}`;
    if (sub) sub.textContent = `${rtCountdownText(pack).replace('🗓️ ', '').replace('מבחן הכתבה ', '')} · מוכנות ${rtReadiness(pack)}% · 10 משחקים`;
  }
}

// ---------------------------------------------------------------------
// learn the family
// ---------------------------------------------------------------------
function renderRootLearn() {
  const el = document.getElementById('rt-learn');
  if (!el) return;
  const pack = rootPack();
  if (!pack) { el.innerHTML = '<p class="er-empty">אין כרגע הכתבה לפי שורש לכיתה הזו.</p>'; return; }
  const rules = pack.rules.map(r => `<li><span class="rt-rule-icon">${r.icon}</span><span>${rtEsc(r.text)}</span></li>`).join('');
  const groups = Object.entries(pack.cats).map(([cat, meta]) => {
    const ws = pack.words.filter(w => w.cat === cat);
    return `<div class="rt-branch">
        <div class="rt-branch-head">${meta.icon} ${rtEsc(meta.title)}</div>
        <div class="rt-branch-tip">💡 ${rtEsc(meta.tip)}</div>
        <div class="rt-cards">${ws.map(w => `
          <button class="rt-card" onclick="rtSayWord('${w.w}')" aria-label="השמע: ${rtEsc(w.w)}">
            <span class="rt-card-word">${rtMark(w.n, pack)}</span>
            <span class="rt-card-who">${rtEsc(w.who)}</span>
            <span class="rt-card-s">${rtFilled(w.s[0], w.w)}</span>
            <span class="rt-card-say">🔊</span>
          </button>`).join('')}</div>
      </div>`;
  }).join('');
  el.innerHTML = `
    <div class="rt-hero rt-hero-sm">
      <div class="rt-hero-root">${pack.letters.map(l => `<span>${l}</span>`).join('')}</div>
      <div class="rt-hero-sub">${rtEsc(pack.meaning)} אותיות השורש מסומנות בצבע. לוחצים על כרטיס כדי לשמוע.</div>
    </div>
    <div class="rt-rules"><div class="rt-rules-title">⭐ כללי זהב לשורש ${rtEsc(pack.root)}</div><ul>${rules}</ul></div>
    ${groups}
    <div class="rt-learn-actions">
      <button class="btn-primary" onclick="startRoot('build')">מוכנים? בונים מילים 🔤</button>
      <button class="btn-secondary" onclick="startRoot('dictate')">הכתבה מתורגלת 🎧</button>
    </div>`;
}

// ---------------------------------------------------------------------
// paper dictation with a parent
// ---------------------------------------------------------------------
let rootPaperWords = [];
function renderRootPaper(fresh) {
  const el = document.getElementById('rt-paper');
  if (!el) return;
  const pack = rootPack();
  if (!pack) { el.innerHTML = '<p class="er-empty">אין כרגע הכתבה לפי שורש לכיתה הזו.</p>'; return; }
  if (fresh || !rootPaperWords.length) rootPaperWords = rtPickWords(10, pack).map(w => ({ w, s: rtPick(w.s) }));
  el.innerHTML = `
    <div class="rt-paper-how">
      <b>איך עושים?</b> ההורה מקריא כל מילה כך: <b>מילה – משפט – מילה</b>. הילד כותב במחברת רק את המילה.
      בסוף משווים יחד לרשימה, ועל כל טעות כותבים את המילה הנכונה 3 פעמים.
    </div>
    <ol class="rt-paper-list">${rootPaperWords.map(({ w, s }) => `
      <li><span class="rt-paper-word">${rtMark(w.n, pack)}</span><span class="rt-paper-s">${rtFilled(s, w.n)}</span>
        <button class="rt-icon-btn" onclick="rtSay(rtWord('${w.w}'), ${JSON.stringify(s).replace(/"/g, '&quot;')})" aria-label="השמע">🔊</button></li>`).join('')}
    </ol>
    <div class="rt-learn-actions">
      <button class="btn-primary" onclick="renderRootPaper(true)">🔀 רשימה חדשה</button>
      <button class="btn-secondary" onclick="try { window.print(); } catch (e) {}">🖨️ הדפסה</button>
    </div>`;
}

// ---------------------------------------------------------------------
// play
// ---------------------------------------------------------------------
function startRoot(mode, weakOnly) {
  rootState.mode = ROOT_MODES[mode] ? mode : 'mix';
  rootState.focus = null;
  if (weakOnly === true) {
    const pack = rootPack();
    const weak = pack ? Object.keys(rtWeak()[pack.id] || {}).map(w => rtWord(w, pack)).filter(Boolean) : [];
    rootState.focus = weak.slice(0, ROOT_MODES[rootState.mode].n || 10);
  } else if (Array.isArray(weakOnly)) {
    rootState.focus = weakOnly;
  }
  if (currentScreen === 'root-play') beginRoot();
  else navigate('root-play', 'hebrew');
}

function beginRoot() {
  const pack = rootPack();
  const s = rootState;
  const set = (id, text) => { const e = document.getElementById(id); if (e) e.textContent = text; };
  ['rt-stage', 'rt-options', 'rt-review'].forEach(id => { const e = document.getElementById(id); if (e) e.innerHTML = ''; });
  document.getElementById('rt-review').classList.add('hidden');
  document.getElementById('rt-stage').classList.remove('hidden');
  document.getElementById('rt-feedback').classList.add('hidden');
  document.getElementById('rt-next').classList.add('hidden');
  if (!pack) { s.questions = []; set('rt-title', 'אין כרגע הכתבה לפי שורש לכיתה הזו'); set('rt-counter', 'אין כרגע הכתבה לפי שורש לכיתה הזו'); return; }
  if (!s.mode) s.mode = 'mix';
  const meta = ROOT_MODES[s.mode];
  set('rt-title', `${meta.icon} ${meta.title} · ${pack.root}`);
  const hdr = document.getElementById('header-title');
  if (hdr) hdr.textContent = meta.title;
  s.current = 0; s.score = 0; s.run = 0; s.answered = false; s.mistakes = []; s.tries = 0; s.built = [];
  if (s.mode === 'speed') return rtSpeedIntro();
  s.questions = rtBuildRound(s.mode, s.focus);
  renderRootQuestion();
}

function renderRootQuestion() {
  const s = rootState;
  if (s.current >= s.questions.length) return endRoot();
  const q = s.questions[s.current];
  s.answered = false; s.tries = 0; s.built = [];
  document.getElementById('rt-counter').textContent = `${s.mode === 'test' ? 'מילה' : 'שאלה'} ${s.current + 1} מתוך ${s.questions.length}`;
  document.getElementById('rt-progress-fill').style.width = `${(s.current / s.questions.length) * 100}%`;
  document.getElementById('rt-feedback').classList.add('hidden');
  const next = document.getElementById('rt-next');
  next.classList.add('hidden'); next.classList.remove('btn-timer-fill');
  const stage = document.getElementById('rt-stage');
  const opts = document.getElementById('rt-options');
  rtLayout(q.type === 'choice' ? 'choice' : 'input');
  const sayBtns = q.sayable ? `<div class="rt-say-row">
      <button class="rt-say" onclick="rtSayCurrent()" aria-label="השמע">🔊 השמע</button>
      <button class="rt-say" onclick="rtSayCurrent(true)" aria-label="השמע לאט">🐢 לאט</button>
      ${q.type !== 'choice' && (s.mode !== 'test' || !rtHasVoice()) ? '<button class="rt-say" onclick="rtPeek()" aria-label="הצצה במילה">👀 הצצה</button>' : ''}
    </div>` : '';
  const optCls = q.letterOpts ? ' rt-letter-opts' : q.options && q.options.length <= 3 ? ' rt-opts-3' : ' rt-opts-2';

  if (q.type === 'choice') {
    stage.innerHTML = q.prompt + sayBtns;
    opts.className = `quiz-options rt-grid${optCls}${q.bigOpts ? ' rt-big-opts' : ''}`;
    opts.innerHTML = q.options.map((o, i) => `<button class="quiz-option rt-opt" dir="rtl" onclick="rtChoose(${i})">${rtEsc(o)}</button>`).join('');
  } else if (q.type === 'type') {
    stage.innerHTML = `<div class="rt-sentence">${rtBlank(q.s)}</div>${sayBtns}
      <div id="rt-peek" class="rt-peek hidden"></div>
      <input id="rt-input" class="rt-input" dir="rtl" inputmode="none" autocomplete="off" autocorrect="off" spellcheck="false"
             aria-label="כתבו כאן את המילה" placeholder="כתבו כאן…" onkeydown="if (event.key === 'Enter') rtCheckTyped()">`;
    opts.className = 'rt-pad'; opts.innerHTML = rtKeyboard();
    T.after(() => rtSayCurrent(), 450);
  } else if (q.type === 'build') {
    stage.innerHTML = `<div class="rt-sentence">${rtBlank(q.s)}</div>${sayBtns}
      <div id="rt-peek" class="rt-peek hidden"></div>
      <div id="rt-built" class="rt-built" dir="rtl"></div>`;
    opts.className = 'rt-pad';
    opts.innerHTML = `<div class="rt-ask">יש 2 אותיות מלכודת! 🪤</div><div id="rt-tiles" class="rt-tiles" dir="rtl"></div>
      <button class="rt-undo" onclick="rtUntile()">↩️ מחק אות</button>`;
    rtRenderTiles();
    T.after(() => rtSayCurrent(), 450);
  }
}

// play-screen layout: 'input' (typing / tiles) puts feedback and Next between the word and the keys,
// so nothing the child needs is below the keyboard
function rtLayout(kind) {
  const box = document.querySelector('#screen-root-play .game-container');
  if (box && box.classList) { box.classList.toggle('rt-k-input', kind === 'input'); box.classList.toggle('rt-k-done', kind === 'done'); }
}

// --- on-screen Hebrew keyboard (alphabetical, with final letters) ---
const RT_KEYS = [['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז'], ['ח', 'ט', 'י', 'כ', 'ל', 'מ', 'נ'], ['ס', 'ע', 'פ', 'צ', 'ק', 'ר', 'ש', 'ת'], ['ך', 'ם', 'ן', 'ף', 'ץ']];
function rtKeyboard() {
  return `<div class="rt-kbd" dir="rtl">${RT_KEYS.map((row, r) => `<div class="rt-kbd-row">${row.map(k => `<button class="rt-key" onclick="rtKey('${k}')">${k}</button>`).join('')}${r === RT_KEYS.length - 1 ? '<button class="rt-key rt-key-del" onclick="rtKey(\'del\')" aria-label="מחק">⌫</button><button class="rt-key rt-key-ok" onclick="rtCheckTyped()" aria-label="בדיקה">בדיקה ✓</button>' : ''}</div>`).join('')}</div>`;
}
function rtKey(k) {
  const input = document.getElementById('rt-input');
  if (!input || rootState.answered) return;
  input.value = k === 'del' ? String(input.value).slice(0, -1) : String(input.value) + k;
  if (typeof playSound === 'function') playSound('tap');
}
function rtPeek() {
  const q = rootState.questions[rootState.current];
  const el = document.getElementById('rt-peek');
  if (!q || !q.word || !el) return;
  q.peeked = true;
  el.innerHTML = rtMark(q.word.n);
  el.classList.remove('hidden');
  T.after(() => { el.classList.add('hidden'); el.innerHTML = ''; }, 1600);
}

// --- choice answers ---
function rtChoose(i) {
  const s = rootState;
  const q = s.questions[s.current];
  if (s.answered || !q || q.type !== 'choice') return;
  s.answered = true;
  const buttons = document.querySelectorAll('#rt-options .quiz-option');
  buttons.forEach(b => b.classList.add('disabled'));
  if (buttons[q.answer]) buttons[q.answer].classList.add('correct');
  const ok = i === q.answer;
  const chosen = q.options[i];
  const attempt = q.kind === 'missing' ? q.word.w.slice(0, q.pos) + chosen + q.word.w.slice(q.pos + 1) : chosen;
  let why = q.whyHtml || '';
  if (!why && q.word) {
    why = `הכתיב הנכון: <b class="rt-big">${rtMark(q.word.w)}</b>` +
      (q.kind === 'riddle' ? ` <span class="rt-muted">(${rtEsc(q.word.who)})</span>` : `<br>💡 ${rtEsc(rtTip(attempt, q.word.w))}`);
  }
  if (ok) {
    rtGood();
    if (q.word && q.kind !== 'riddle') rtMarkWeak(q.word.w, -1);
  } else {
    rtBad();
    if (buttons[i]) buttons[i].classList.add('wrong');
    if (q.word && q.kind !== 'riddle') rtMarkWeak(q.word.w, +1);
    s.mistakes.push({ label: q.label, chosen, answer: q.options[q.answer], whyHtml: why });
  }
  rtFeedback(ok, ok ? (q.kind === 'sound' || q.kind === 'family' ? why : '') : why);
  if (q.kind === 'spell' && q.word) T.after(() => rtSay(q.word, null), 250);
  rtShowNext(ok ? 1400 : 4800);
}

// --- typed answers ---
function rtCheckTyped() {
  const s = rootState;
  const q = s.questions[s.current];
  if (s.answered || !q || q.type !== 'type') return;
  const input = document.getElementById('rt-input');
  const typed = input ? String(input.value || '') : '';
  const ok = rtAccepts(q.word, typed);
  q.typed = typed;
  if (s.mode === 'test') {                     // exam: no feedback until the end
    s.answered = true;
    if (ok) { s.score++; rtMarkWeak(q.word.w, -1); }
    else { rtMarkWeak(q.word.w, +1); s.mistakes.push({ word: q.word, typed, s: q.s }); }
    if (typeof playSound === 'function') playSound('tap');
    s.current++;
    return renderRootQuestion();
  }
  if (ok) {
    s.answered = true;
    if (s.tries === 0 && !q.peeked) { rtGood(); rtMarkWeak(q.word.w, -1); }
    else { if (typeof playSound === 'function') playSound('correct'); s.run = 0; }
    const alt = rtPlain(typed) !== q.word.w ? `<br><span class="rt-muted">גם נכון. בכתיב מלא כותבים: ${rtEsc(q.word.w)}</span>` : '';
    rtFeedback(true, `<b class="rt-big">${rtMark(q.word.n)}</b>${s.tries ? '<br>יפה, תיקנתם!' : ''}${q.peeked ? '<br><span class="rt-muted">(עם הצצה – בפעם הבאה בלי 😉)</span>' : ''}${alt}`);
    if (s.tries || q.peeked) s.mistakes.push({ word: q.word, typed: q.firstTyped || typed, s: q.s, fixed: true });
    return rtShowNext(1800);
  }
  s.tries++;
  rtBad();
  if (s.tries === 1) {                          // one more try, with a hint
    q.firstTyped = typed;
    rtMarkWeak(q.word.w, +1);
    rtFeedback(false, `כמעט! כתבתם: <span class="rt-typed">${rtDiffHtml(typed, q.word.w)}</span><br>💡 ${rtEsc(rtTip(typed, q.word.w))}<br>נסו שוב 👇`);
    return;
  }
  s.answered = true;
  s.mistakes.push({ word: q.word, typed: q.firstTyped || typed, s: q.s });
  rtFeedback(false, `כתבתם: <span class="rt-typed">${rtDiffHtml(typed, q.word.w)}</span> · הכתיב הנכון: <b class="rt-big">${rtMark(q.word.n)}</b><br>💡 ${rtEsc(rtTip(typed, q.word.w))}`);
  rtShowNext(5200);
}

// --- build with tiles ---
function rtRenderTiles() {
  const q = rootState.questions[rootState.current];
  if (!q || q.type !== 'build') return;
  const built = document.getElementById('rt-built'), tiles = document.getElementById('rt-tiles');
  if (built) built.innerHTML = q.word.w.split('').map((_, i) => {
    const t = rootState.built[i];
    return `<span class="rt-slot${t != null ? ' on' : ''}">${t != null ? rtEsc(q.tiles[t].c) : ''}</span>`;
  }).join('');
  if (tiles) tiles.innerHTML = q.tiles.map((t, i) => `<button class="rt-tile${t.used ? ' used' : ''}" ${t.used ? 'disabled' : ''} onclick="rtTile(${i})">${rtEsc(t.c)}</button>`).join('');
}
function rtTile(i) {
  const s = rootState;
  const q = s.questions[s.current];
  if (s.answered || !q || q.type !== 'build' || !q.tiles[i] || q.tiles[i].used) return;
  q.tiles[i].used = true;
  s.built.push(i);
  if (typeof playSound === 'function') playSound('tap');
  rtRenderTiles();
  if (s.built.length === q.word.w.length) rtCheckBuilt();
}
function rtUntile() {
  const s = rootState;
  const q = s.questions[s.current];
  if (s.answered || !q || q.type !== 'build' || !s.built.length) return;
  q.tiles[s.built.pop()].used = false;
  rtRenderTiles();
}
// test hook / keyboard-free path: place the letters of `word` in order
function rtBuildType(word) {
  const q = rootState.questions[rootState.current];
  if (!q || q.type !== 'build') return;
  for (const c of word) { const i = q.tiles.findIndex(t => !t.used && t.c === c); if (i >= 0) rtTile(i); }
}
function rtCheckBuilt() {
  const s = rootState;
  const q = s.questions[s.current];
  const made = s.built.map(i => q.tiles[i].c).join('');
  if (made === q.word.w) {
    s.answered = true;
    if (s.tries === 0) { rtGood(); rtMarkWeak(q.word.w, -1); } else { if (typeof playSound === 'function') playSound('correct'); s.run = 0; }
    rtFeedback(true, `<b class="rt-big">${rtMark(q.word.n)}</b> · ${rtEsc(q.word.who)}`);
    if (s.tries) s.mistakes.push({ word: q.word, typed: q.firstTyped, s: q.s, fixed: true });
    return rtShowNext(1600);
  }
  s.tries++;
  rtBad();
  if (s.tries === 1) {
    q.firstTyped = made;
    rtMarkWeak(q.word.w, +1);
    rtFeedback(false, `לא בדיוק: <span class="rt-typed">${rtDiffHtml(made, q.word.w)}</span><br>💡 ${rtEsc(rtTip(made, q.word.w))}<br>נסו שוב 👇`);
    T.after(() => { if (s.answered) return; q.tiles.forEach(t => { t.used = false; }); s.built = []; rtRenderTiles(); }, 900);
    return;
  }
  s.answered = true;
  s.mistakes.push({ word: q.word, typed: q.firstTyped || made, s: q.s });
  rtFeedback(false, `הכתיב הנכון: <b class="rt-big">${rtMark(q.word.n)}</b><br>💡 ${rtEsc(rtTip(made, q.word.w))}`);
  rtShowNext(4500);
}

// --- shared bits ---
function rtGood() {
  const s = rootState;
  s.score++; s.run++;
  if (typeof playSound === 'function') playSound(s.run % 5 === 0 ? 'streak' : 'correct');
  if (typeof showPointsPopup === 'function') showPointsPopup(10);
}
function rtBad() { rootState.run = 0; if (typeof playSound === 'function') playSound('wrong'); }
function rtFeedback(ok, html) {
  const fb = document.getElementById('rt-feedback');
  fb.className = `quiz-feedback ${ok ? 'correct' : 'wrong'}`;
  fb.dir = 'rtl';
  fb.innerHTML = (ok ? '✅ נכון! ' : '') + (html || '');
}
function rtShowNext(ms) {
  const s = rootState;
  const pad = document.querySelector('#rt-options.rt-pad');
  if (pad && pad.classList) pad.classList.add('rt-pad-done');
  const next = document.getElementById('rt-next');
  next.textContent = s.current === s.questions.length - 1 ? 'סיום ←' : 'הבא →';
  next.classList.remove('hidden');
  next.classList.add('btn-timer-fill');
  AutoAdvance.schedule(ms, nextRootQuestion, next);
}
function nextRootQuestion() {
  if (typeof stopSpeech === 'function') stopSpeech();
  rootState.current++;
  renderRootQuestion();
}

function endRoot() {
  const s = rootState;
  const pack = rootPack();
  if (s.mode === 'speed') return endRootSpeed();
  if (typeof stopSpeech === 'function') stopSpeech();
  const total = s.questions.length;
  const pct = total ? Math.round((s.score / total) * 100) : 0;
  document.getElementById('rt-progress-fill').style.width = '100%';
  ['rt-stage', 'rt-options'].forEach(id => { document.getElementById(id).innerHTML = ''; });
  document.getElementById('rt-stage').classList.add('hidden');
  document.getElementById('rt-feedback').classList.add('hidden');
  document.getElementById('rt-next').classList.add('hidden');
  rtLayout('done');
  document.getElementById('rt-options').className = 'quiz-options';
  const review = document.getElementById('rt-review');
  const typedMode = s.mode === 'dictate' || s.mode === 'test' || s.mode === 'build';
  const wrongWords = typedMode ? s.mistakes.map(m => m.word).filter((w, i, a) => w && a.indexOf(w) === i) : [];
  let items;
  if (s.mode === 'test') {
    // the whole test: every word, as the teacher would mark it
    items = s.questions.map((q, i) => {
      const ok = rtAccepts(q.word, q.typed || '');
      return `<div class="rt-test-row ${ok ? 'ok' : 'bad'}"><span class="rt-test-n">${i + 1}</span>
        <span class="rt-test-typed">${ok ? rtEsc(rtPlain(q.typed)) : rtDiffHtml(q.typed || '', q.word.w)}</span>
        <span class="rt-test-mark">${ok ? '✅' : '❌'}</span>
        ${ok ? '' : `<span class="rt-test-right">${rtMark(q.word.n)}</span><span class="rt-test-tip">💡 ${rtEsc(rtTip(q.typed || '', q.word.w))}</span>`}</div>`;
    }).join('');
  } else if (typedMode) {
    items = s.mistakes.map(m => `<div class="er-review-item">
        <div class="er-review-ans">${m.fixed ? '🔁' : '❌'} <span class="rt-typed">${rtDiffHtml(m.typed || '', m.word.w)}</span> &nbsp; ✅ <b class="rt-big">${rtMark(m.word.n)}</b></div>
        <div class="er-review-why">${rtFilled(m.s, m.word.w)}<br>💡 ${rtEsc(rtTip(m.typed || '', m.word.w))}</div></div>`).join('');
  } else {
    items = s.mistakes.map(m => `<div class="er-review-item">
        <div class="er-q">${rtEsc(m.label)}</div>
        <div class="er-review-ans">❌ <bdi>${rtEsc(m.chosen)}</bdi> &nbsp; ✅ <bdi>${rtEsc(m.answer)}</bdi></div>
        <div class="er-review-why">${m.whyHtml}</div></div>`).join('');
  }
  const head = s.mode === 'test'
    ? `<h3 class="er-review-title">📝 הציון במבחן הדמה: ${pct}</h3><div class="rt-test-sheet">${items}</div>`
    : `<h3 class="er-review-title">${s.mistakes.length ? `📋 לחזרה (${s.mistakes.length})` : '🎯 בלי טעויות – כל הכבוד!'}</h3>${items}`;
  review.classList.remove('hidden');
  review.innerHTML = head + `<div class="er-review-actions">
      ${wrongWords.length ? `<button class="btn-primary" onclick="startRoot('dictate', rootState.lastWrong)">🎯 תרגלו שוב את ${wrongWords.length === 1 ? 'המילה' : wrongWords.length + ' המילים'} שטעיתם</button>` : ''}
      <button class="${wrongWords.length ? 'btn-secondary' : 'btn-primary'}" onclick="startRoot('${s.mode}')">עוד סיבוב 🔄</button>
      <button class="btn-secondary" onclick="navigate('root-hub', 'hebrew')">לכל המשחקים של ${rtEsc(pack ? pack.root : '')}</button>
    </div>`;
  s.lastWrong = wrongWords;
  if (typeof currentUserId !== 'undefined' && currentUserId) { progress.gamesPlayed = (progress.gamesPlayed || 0) + 1; saveProgress(progress); }
  const meta = ROOT_MODES[s.mode];
  finishGame({ gameId: `root-${pack ? pack.id : 'x'}-${s.mode}`, title: `${meta.title} · ${pack ? pack.root : ''}`,
    correct: s.score, total, score: pct, scoreLabel: 'ציון', puzzle: s.mode === 'build',
    summary: s.mode === 'test' ? (pct === 100 ? 'מושלם – מוכנים ליום שישי! 🏆' : `${total - s.score} מילים לחזרה – פרטים ב״לפרטים״`)
      : s.mistakes.length ? `${s.mistakes.length} לחזרה – פרטים ב״לפרטים״` : 'בלי טעויות!',
    replay: () => startRoot(s.mode) });
}

// ---------------------------------------------------------------------
// ⚡ speed: is it spelled right? (45 seconds, the word is shown inside a sentence)
// ---------------------------------------------------------------------
function rtSpeedItem(pack = rootPack()) {
  const word = rtPick(pack.words);
  const s = rtPick(word.s);
  const right = Math.random() < 0.5;
  const shown = right ? word.w : (rtDistractors(word.w, 1)[0] || word.w);
  return { word, s, shown, right: shown === word.w };
}
function rtSpeedIntro() {
  const s = rootState;
  rtLayout('choice');
  s.active = false; s.timeLeft = 45; s.wrong = 0;
  document.getElementById('rt-counter').textContent = '45 שניות';
  document.getElementById('rt-progress-fill').style.width = '0%';
  document.getElementById('rt-stage').innerHTML = `<div class="rt-speed-intro">
      <div class="rt-ask rt-ask-big">⚡ בודק האיות</div>
      <p>בכל משפט מופיעה מילה מהמשפחה. כתובה נכון? לוחצים ✅. יש טעות? לוחצים ❌.<br>כל 3 תשובות נכונות ברצף = עוד 2 שניות!</p>
      <button class="btn-primary" onclick="rtSpeedStart()">▶ מתחילים</button></div>`;
  document.getElementById('rt-options').innerHTML = '';
}
function rtSpeedStart() {
  const s = rootState;
  if (s.active) return;
  s.active = true; s.timeLeft = 45; s.score = 0; s.wrong = 0; s.run = 0; s.mistakes = [];
  rtSpeedNext();
  s.timer = T.every(() => {
    s.timeLeft--;
    const c = document.getElementById('rt-counter');
    if (c) c.textContent = `⏱️ ${Math.max(0, s.timeLeft)} שניות · ✅ ${s.score}`;
    document.getElementById('rt-progress-fill').style.width = `${Math.max(0, 100 - (s.timeLeft / 45) * 100)}%`;
    AudioManager.tick(s.timeLeft);
    if (s.timeLeft <= 0) endRootSpeed();
  }, 1000);
}
function rtSpeedNext() {
  const s = rootState;
  s.item = rtSpeedItem();
  s.locked = false;
  document.getElementById('rt-counter').textContent = `⏱️ ${s.timeLeft} שניות · ✅ ${s.score}`;
  document.getElementById('rt-stage').innerHTML = `<div class="rt-sentence rt-speed-s"><span>${rtFilled(s.item.s, s.item.shown)}</span></div>`;
  const opts = document.getElementById('rt-options');
  opts.className = 'quiz-options rt-speed-opts';
  opts.innerHTML = `<button class="quiz-option rt-yes" onclick="rtSpeedAnswer(true)">✅ כתוב נכון</button>
    <button class="quiz-option rt-no" onclick="rtSpeedAnswer(false)">❌ יש טעות</button>`;
  document.getElementById('rt-feedback').classList.add('hidden');
}
function rtSpeedAnswer(saysRight) {
  const s = rootState;
  if (!s.active || s.locked || !s.item) return;
  s.locked = true;
  const ok = saysRight === s.item.right;
  if (ok) {
    s.score++; s.run++;
    playSound('correct');
    if (s.run % 3 === 0) {
      s.timeLeft += 2;
      T.after(() => playSound(s.run % 6 === 0 ? 'streak' : 'points'), 160);
      if (typeof showPointsPopup === 'function') showPointsPopup(2);
    }
  } else {
    s.wrong++; s.run = 0;
    playSound('wrong');
    s.mistakes.push({ label: s.item.s.replace('___', s.item.shown), chosen: saysRight ? 'כתוב נכון' : 'יש טעות', answer: s.item.word.w,
      whyHtml: `הכתיב הנכון: <b class="rt-big">${rtMark(s.item.word.w)}</b>` });
    rtFeedback(false, `הכתיב הנכון: <b class="rt-big">${rtMark(s.item.word.w)}</b>`);
  }
  T.after(() => { if (s.active) rtSpeedNext(); }, ok ? 350 : 1300);
}
function endRootSpeed() {
  const s = rootState;
  const pack = rootPack();
  if (s.timer) { T.clear(s.timer); s.timer = null; }
  s.active = false;
  document.getElementById('rt-stage').innerHTML = '';
  document.getElementById('rt-stage').classList.add('hidden');
  document.getElementById('rt-options').innerHTML = '';
  document.getElementById('rt-feedback').classList.add('hidden');
  const review = document.getElementById('rt-review');
  review.classList.remove('hidden');
  review.innerHTML = `<h3 class="er-review-title">⚡ ${s.score} תשובות נכונות${s.wrong ? ` · ${s.wrong} טעויות` : ''}</h3>` +
    s.mistakes.map(m => `<div class="er-review-item"><div class="er-q">${rtEsc(m.label)}</div><div class="er-review-why">${m.whyHtml}</div></div>`).join('') +
    `<div class="er-review-actions"><button class="btn-primary" onclick="startRoot('speed')">עוד סיבוב 🔄</button>
      <button class="btn-secondary" onclick="navigate('root-hub', 'hebrew')">לכל המשחקים של ${rtEsc(pack ? pack.root : '')}</button></div>`;
  if (typeof currentUserId !== 'undefined' && currentUserId) { progress.gamesPlayed = (progress.gamesPlayed || 0) + 1; saveProgress(progress); }
  const answered = s.score + s.wrong;
  const accuracy = answered ? s.score / answered : 0;
  finishGame({ gameId: `root-${pack ? pack.id : 'x'}-speed`, title: `בודק האיות · ${pack ? pack.root : ''}`,
    correct: s.score, total: answered, pct: Math.round(timedPct('root-speed', s.score) * (answered ? Math.max(0.5, accuracy) : 1)),
    score: s.score, scoreLabel: 'נכונות', summary: s.wrong ? `${s.wrong} טעויות – פרטים ב״לפרטים״` : 'בלי טעויות!',
    replay: () => startRoot('speed') });
}
