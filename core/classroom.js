/* BrainX class competition ("תחרות כיתתית").
 *
 * A teacher creates a class on their device → gets a 6-character code → students join with the code, type the
 * name the teacher will see, and play a 60-second math race (questions for the class's grade). Students can retry
 * while the class is open; the best score counts. Only the class creator (the device that created it, identified
 * by its anonymous Firebase uid) can see the members and scores. Students see only their own result.
 *
 * Firestore (rules: firestore.rules → classes):
 *   classes/{code}                 { ownerUid, name, grade, game, open, createdAt }
 *   classes/{code}/members/{uid}   { name, avatar, grade, best, last, attempts, correct, wrong, joinedAt, updatedAt }
 * Routes: class (hub + join), class-create, class-admin, class-race
 */
const ClassRoom = (() => {
  const CODE_CHARS = '0123456789'; // 6-digit numeric codes (1,000,000 combinations; uniqueness checked on create)
  const RACE_SECONDS = 60;
  // the teacher picks the subject; each is a 60-second race of questions for the class's grade
  const SUBJECTS = {
    math: { game: 'math-race-60', label: 'חשבון', icon: '🔢', title: 'מרוץ חשבון', unit: 'תרגילים' },
    hebrew: { game: 'hebrew-race-60', label: 'עברית', icon: '📖', title: 'מרוץ עברית', unit: 'שאלות' },
    english: { game: 'english-race-60', label: 'אנגלית', icon: '🔤', title: 'מרוץ אנגלית', unit: 'שאלות' },
  };
  const subjectOf = (game) => Object.keys(SUBJECTS).find((k) => SUBJECTS[k].game === game) || 'math';
  const subj = (c) => SUBJECTS[subjectOf(c && c.game)];
  function setHeader(t) { const h = document.getElementById('header-title'); if (h) h.textContent = t; }
  const OWNED_KEY = 'brainx-classes-owned';
  const esc = (s) => (typeof escapeText === 'function' ? escapeText(String(s ?? '')) :
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  let current = null;     // { code, name, grade, open }
  let race = null;        // running race state
  let pendingJoin = null; // class found by code, waiting for the student's name

  // ---------- local lists ----------
  function readList(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } }
  function writeList(key, list) { try { localStorage.setItem(key, JSON.stringify(list.slice(0, 30))); } catch {} }
  function joinedKey() { return 'brainx-classes-joined-' + (typeof currentUserId !== 'undefined' && currentUserId ? currentUserId : 'anon'); }
  function remember(key, entry) { writeList(key, [entry, ...readList(key).filter((x) => x.code !== entry.code)]); }

  // ---------- cloud ----------
  function cloudOn() { return !!(window.firebaseReady && window.firebaseDB && window.firebaseUid); }
  function waitCloud(ms = 15000) {
    if (cloudOn() || window.brainxCloudDisabled || window.brainxCloudError) return Promise.resolve(cloudOn());
    return new Promise((res) => {
      const t = setTimeout(() => res(cloudOn()), ms);
      window.addEventListener('firebaseReady', () => { clearTimeout(t); res(true); }, { once: true });
      window.addEventListener('firebaseError', () => { clearTimeout(t); res(false); }, { once: true });
    });
  }
  // friendly message when the cloud isn't available; technical details go to the console only
  function cloudProblem() {
    console.warn('BrainX cloud unavailable:', window.brainxCloudDisabled ? 'host ' + location.hostname : (window.brainxCloudError || 'timeout'));
    if (window.brainxCloudDisabled) return 'תחרויות כיתתיות זמינות באתר brainxiq.com 🙂';
    return 'לא הצלחנו להתחבר כרגע. בדקו שיש אינטרנט ונסו שוב בעוד רגע.';
  }

  const classRef = (code) => window.firebaseDoc(window.firebaseDB, 'classes', code);
  const memberRef = (code, uid) => window.firebaseDoc(window.firebaseDB, 'classes', code, 'members', uid);
  const membersCol = (code) => window.firebaseCollection(window.firebaseDB, 'classes', code, 'members');

  function newCode() {
    const a = new Uint32Array(6);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 1e9; });
    return [...a].map((n) => CODE_CHARS[n % CODE_CHARS.length]).join('');
  }
  function normCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); }

  // ---------- rendering helpers ----------
  function el(id) { return document.getElementById(id); }
  function offlineHtml() {
    return `<div class="class-card class-empty">🌐<p>תחרות כיתתית צריכה חיבור לאינטרנט.</p>
      <p class="muted">${esc(cloudProblem())}</p></div>`;
  }
  function gradeName(g) { return g === 6 ? 'כיתה ו׳' : 'כיתה ג׳'; }

  // ===================== hub (join + my classes) =====================
  async function showHub() {
    const box = el('class-hub');
    if (!box) return;
    pendingJoin = null;
    const joined = readList(joinedKey());
    const owned = readList(OWNED_KEY);
    box.innerHTML = `
      <div class="class-card">
        <div class="class-title">🏆 הצטרפות לתחרות</div>
        <p class="muted">הכנס את הקוד שקיבלת מהמורה</p>
        <input id="class-code-input" class="text-input class-code-input" maxlength="6" placeholder="123456"
               autocomplete="off" dir="ltr" inputmode="numeric" pattern="[0-9]*">
        <button class="btn-primary" onclick="ClassRoom.lookup()">המשך</button>
        <div id="class-join-msg" class="class-msg" role="status"></div>
      </div>
      <div id="class-join-step"></div>
      ${joined.length ? `<div class="class-card"><div class="class-subtitle">התחרויות שלי</div>
        ${joined.map((c) => `<button class="class-row" onclick="ClassRoom.lookup('${esc(c.code)}')">
          <span>${subj(c).icon} ${esc(c.name)}</span><span class="muted">${esc(gradeName(c.grade))} · ${esc(c.code)}</span></button>`).join('')}
      </div>` : ''}
      <div class="class-card">
        <div class="class-subtitle">👩‍🏫 למורים</div>
        <p class="muted">צרו כיתה, שתפו את הקוד, וראו את התוצאות של כל התלמידים.</p>
        <button class="btn-secondary" onclick="navigate('class-create')">➕ יצירת כיתה</button>
        ${owned.map((c) => `<button class="class-row" onclick="ClassRoom.openAdmin('${esc(c.code)}')">
          <span>${subj(c).icon} ${esc(c.name)}</span><span class="muted">${esc(gradeName(c.grade))} · ${esc(c.code)}</span></button>`).join('')}
      </div>`;
    const input = el('class-code-input');
    if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') lookup(); });
  }

  async function lookup(codeArg) {
    const msg = el('class-join-msg');
    const code = normCode(codeArg || (el('class-code-input') || {}).value);
    if (code.length !== 6) { if (msg) msg.textContent = 'הקוד צריך להיות 6 ספרות'; return; }
    if (msg) msg.textContent = 'מחפשים…';
    if (!(await waitCloud())) { if (msg) msg.textContent = cloudProblem(); return; }
    try {
      const snap = await window.firebaseGetDoc(classRef(code));
      if (!snap.exists()) { if (msg) msg.textContent = 'לא מצאנו כיתה עם הקוד הזה'; return; }
      const c = snap.data();
      if (!c.open) { if (msg) msg.textContent = 'התחרות בכיתה הזו סגורה כרגע'; return; }
      pendingJoin = { code, name: c.name, grade: c.grade, open: c.open, game: c.game };
      const mine = await window.firebaseGetDoc(memberRef(code, window.firebaseUid)).catch(() => null);
      const prevName = mine && mine.exists() ? mine.data().name : (typeof profile !== 'undefined' && profile ? profile.name : '');
      if (msg) msg.textContent = '';
      el('class-join-step').innerHTML = `
        <div class="class-card class-join">
          <div class="class-title">${esc(c.name)}</div>
          <p class="muted">${subj(c).icon} ${esc(subj(c).title)} · ${esc(gradeName(c.grade))} · 60 שניות</p>
          <label class="class-label" for="class-name-input">איך המורה יראה אותך?</label>
          <input id="class-name-input" class="text-input" maxlength="24" value="${esc(prevName)}" placeholder="שם פרטי ואות משפחה">
          <p class="muted small">השם והתוצאות נשלחים רק למי שיצר את הכיתה.</p>
          <button class="btn-primary" onclick="ClassRoom.join()">🚀 הצטרף והתחל</button>
          <div id="class-name-msg" class="class-msg" role="status"></div>
        </div>`;
      el('class-name-input').focus();
    } catch (e) {
      console.warn('class lookup', e);
      if (msg) msg.textContent = 'משהו השתבש, נסו שוב';
    }
  }

  async function join() {
    if (!pendingJoin) return;
    const name = ((el('class-name-input') || {}).value || '').trim().slice(0, 24);
    const msg = el('class-name-msg');
    if (name.length < 2) { if (msg) msg.textContent = 'כתבו שם (לפחות 2 אותיות)'; return; }
    try {
      await saveMember(pendingJoin.code, { name });
      current = pendingJoin;
      remember(joinedKey(), { code: current.code, name: current.name, grade: current.grade, game: current.game, at: Date.now() });
      navigate('class-race');
    } catch (e) {
      console.warn('class join', e);
      if (msg) msg.textContent = 'לא הצלחנו להצטרף (ייתכן שהתחרות נסגרה)';
    }
  }

  // write own member doc; keeps best/attempts/joinedAt
  async function saveMember(code, { name, result } = {}) {
    const ref = memberRef(code, window.firebaseUid);
    const snap = await window.firebaseGetDoc(ref);
    const old = snap.exists() ? snap.data() : null;
    const avatar = (typeof profile !== 'undefined' && profile && profile.avatar) || '😊';
    const doc = {
      name: name || (old && old.name) || 'תלמיד',
      avatar: String(avatar).slice(0, 16),
      grade: current ? current.grade : (pendingJoin ? pendingJoin.grade : 3),
      best: old ? old.best : 0,
      last: old ? old.last : 0,
      attempts: old ? old.attempts : 0,
      correct: old ? old.correct : 0,
      wrong: old ? old.wrong : 0,
      joinedAt: old ? old.joinedAt : window.firebaseServerTimestamp(),
      updatedAt: window.firebaseServerTimestamp(),
    };
    if (result) {
      doc.last = result.correct;
      doc.attempts = (old ? old.attempts : 0) + 1;
      if (result.correct >= doc.best) { doc.best = result.correct; doc.correct = result.correct; doc.wrong = result.wrong; }
    }
    await window.firebaseSetDoc(ref, doc);
    return doc;
  }

  // ===================== create (teacher) =====================
  function showCreate() {
    const box = el('class-create');
    if (!box) return;
    const g = typeof profile !== 'undefined' && profile ? normalizeGrade(profile.grade) : 3;
    box.innerHTML = `
      <div class="class-card">
        <div class="class-title">👩‍🏫 כיתה חדשה</div>
        <label class="class-label" for="class-new-name">שם הכיתה</label>
        <input id="class-new-name" class="text-input" maxlength="40" placeholder="למשל: ו׳2 – תחרות">
        <label class="class-label">מקצוע</label>
        <div class="grade-selector class-subject-sel" id="class-subject-sel">
          ${Object.entries(SUBJECTS).map(([k, v], i) => `<button class="grade-option ${i === 0 ? 'selected' : ''}" data-subject="${k}" onclick="ClassRoom.pickSubject(this)"><span class="grade-icon">${v.icon}</span><span class="grade-label">${v.label}</span></button>`).join('')}
        </div>
        <label class="class-label">כיתה</label>
        <div class="grade-selector" id="class-grade-sel">
          <button class="grade-option ${g === 3 ? 'selected' : ''}" data-grade="3" onclick="ClassRoom.pickGrade(this)"><span class="grade-icon">📙</span><span class="grade-label">כיתה ג׳</span></button>
          <button class="grade-option ${g === 6 ? 'selected' : ''}" data-grade="6" onclick="ClassRoom.pickGrade(this)"><span class="grade-icon">📕</span><span class="grade-label">כיתה ו׳</span></button>
        </div>
        <p class="muted small">מרוץ של 60 שניות בשאלות המתאימות לכיתה. הכיתה מנוהלת מהמכשיר הזה בלבד.</p>
        <button class="btn-primary" onclick="ClassRoom.create()">צור כיתה וקבל קוד</button>
        <div id="class-create-msg" class="class-msg" role="status"></div>
      </div>`;
  }
  function pickSubject(btn) {
    document.querySelectorAll('#class-subject-sel .grade-option').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
  }
  function pickGrade(btn) {
    document.querySelectorAll('#class-grade-sel .grade-option').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
  }

  async function create() {
    const msg = el('class-create-msg');
    const name = ((el('class-new-name') || {}).value || '').trim().slice(0, 40);
    const sel = document.querySelector('#class-grade-sel .grade-option.selected');
    const grade = sel ? Number(sel.dataset.grade) : 3;
    const ssel = document.querySelector('#class-subject-sel .grade-option.selected');
    const game = SUBJECTS[(ssel && ssel.dataset.subject) || 'math'].game;
    if (name.length < 2) { if (msg) msg.textContent = 'תנו לכיתה שם'; return; }
    if (msg) msg.textContent = 'יוצרים…';
    if (!(await waitCloud())) { if (msg) msg.textContent = cloudProblem(); return; }
    for (let attempt = 0; attempt < 10; attempt++) {  // retry on the rare collision with an existing class
      const code = newCode();
      try {
        const exists = await window.firebaseGetDoc(classRef(code));
        if (exists.exists()) continue;
        await window.firebaseSetDoc(classRef(code), {
          ownerUid: window.firebaseUid, name, grade, game, open: true, createdAt: window.firebaseServerTimestamp(),
        });
        remember(OWNED_KEY, { code, name, grade, game, at: Date.now() });
        current = { code, name, grade, game, open: true };
        navigate('class-admin');
        return;
      } catch (e) {
        console.warn('class create', e);
      }
    }
    if (msg) msg.textContent = 'לא הצלחנו ליצור כיתה, נסו שוב';
  }

  // ===================== admin (teacher dashboard) =====================
  function openAdmin(code) {
    const c = readList(OWNED_KEY).find((x) => x.code === code);
    current = c ? { ...c } : { code, name: code, grade: 3 };
    navigate('class-admin');
  }

  async function showAdmin() {
    const box = el('class-admin');
    if (!box) return;
    if (!current) { box.innerHTML = '<div class="class-card class-empty">בחרו כיתה מרשימת הכיתות שלכם.</div>'; return; }
    if (!(await waitCloud())) { box.innerHTML = offlineHtml(); return; }
    box.innerHTML = '<div class="class-card class-empty">טוען…</div>';
    await refreshAdmin();
    if (typeof T !== 'undefined' && T.every) T.every(refreshAdmin, 15000); // live-ish updates while on screen
  }

  async function refreshAdmin() {
    const box = el('class-admin');
    if (!box || !current) return;
    let c, members = [];
    try {
      const snap = await window.firebaseGetDoc(classRef(current.code));
      if (!snap.exists()) { box.innerHTML = '<div class="class-card class-empty">הכיתה נמחקה.</div>'; return; }
      c = snap.data();
      if (c.ownerUid !== window.firebaseUid) { box.innerHTML = '<div class="class-card class-empty">רק מי שיצר את הכיתה יכול לראות את התוצאות.</div>'; return; }
      current = { code: current.code, name: c.name, grade: c.grade, game: c.game, open: c.open };
      const ms = await window.firebaseGetDocs(membersCol(current.code));
      ms.forEach((d) => members.push(d.data()));
    } catch (e) {
      console.warn('class admin', e);
      box.innerHTML = '<div class="class-card class-empty">לא הצלחנו לטעון את הכיתה.</div>';
      return;
    }
    members.sort((a, b) => (b.best - a.best) || (a.attempts - b.attempts));
    const played = members.filter((m) => m.attempts > 0);
    const avg = played.length ? Math.round(played.reduce((s, m) => s + m.best, 0) / played.length) : 0;
    const medal = (i) => ['🥇', '🥈', '🥉'][i] || String(i + 1);
    box.innerHTML = `
      <div class="class-card class-code-card">
        <div class="class-subtitle">${subj(c).icon} ${esc(c.name)} · ${esc(subj(c).label)} · ${esc(gradeName(c.grade))}</div>
        <div class="class-code" dir="ltr">${esc(current.code)}</div>
        <p class="muted small">התלמידים נכנסים ל״תחרות כיתתית״ ומקלידים את הקוד</p>
        <div class="class-actions">
          <button class="btn-secondary" onclick="ClassRoom.share()">📤 שיתוף הקוד</button>
          <button class="btn-secondary" onclick="ClassRoom.toggleOpen()">${c.open ? '⏸️ סגירת התחרות' : '▶️ פתיחת התחרות'}</button>
        </div>
        <div class="class-status ${c.open ? 'is-open' : 'is-closed'}">${c.open ? '● התחרות פתוחה' : '● התחרות סגורה'}</div>
      </div>
      <div class="class-stats">
        <div><b>${members.length}</b><span>הצטרפו</span></div>
        <div><b>${played.length}</b><span>שיחקו</span></div>
        <div><b>${avg}</b><span>ממוצע שיאים</span></div>
      </div>
      <div class="class-card">
        <div class="class-subtitle">טבלת התוצאות <button class="class-refresh" onclick="ClassRoom.refresh()" aria-label="רענון">🔄</button></div>
        ${members.length ? `<table class="class-table"><thead><tr><th>#</th><th>תלמיד</th><th>שיא</th><th>אחרון</th><th>ניסיונות</th></tr></thead><tbody>
          ${members.map((m, i) => `<tr><td>${m.attempts ? medal(i) : '–'}</td><td><span class="class-av">${esc(m.avatar)}</span>${esc(m.name)}</td>
            <td><b>${m.best}</b></td><td>${m.last}</td><td>${m.attempts}</td></tr>`).join('')}
        </tbody></table>` : '<p class="muted">עדיין אין משתתפים. שתפו את הקוד עם הכיתה.</p>'}
      </div>
      <button class="btn-text class-delete" onclick="ClassRoom.remove()">🗑️ מחיקת הכיתה</button>`;
  }

  async function share() {
    if (!current) return;
    const text = `הצטרפו ל${subj(current).title} "${current.name}" ב-BrainX! קוד הכיתה: ${current.code}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); alertToast('הקוד הועתק'); }
    } catch { /* user cancelled */ }
  }
  function alertToast(t) { if (typeof showToast === 'function') showToast(t); else alert(t); }

  async function toggleOpen() {
    if (!current) return;
    try { await window.firebaseSetDoc(classRef(current.code), { open: !current.open }, { merge: true }); } catch (e) { console.warn(e); }
    refreshAdmin();
  }

  async function remove() {
    if (!current || !confirm(`למחוק את הכיתה "${current.name}" וכל התוצאות שלה?`)) return;
    try {
      const ms = await window.firebaseGetDocs(membersCol(current.code));
      for (const d of ms.docs) await window.firebaseDeleteDoc(d.ref);
      await window.firebaseDeleteDoc(classRef(current.code));
    } catch (e) { console.warn('class delete', e); }
    writeList(OWNED_KEY, readList(OWNED_KEY).filter((x) => x.code !== current.code));
    current = null;
    navigate('class');
  }

  // ===================== race (student) =====================
  function showRace() {
    const box = el('class-race');
    if (!box) return;
    stopRace();
    if (!current) { box.innerHTML = '<div class="class-card class-empty">הצטרפו לכיתה עם קוד כדי להתחיל.</div>'; return; }
    setHeader(subj(current).title);
    box.innerHTML = `
      <div class="class-card class-race-intro">
        <div class="class-title">${esc(current.name)}</div>
        <p>${subj(current).icon} ${esc(subj(current).title)}</p>
        <p>⏱️ יש לך <b>60 שניות</b>. ענו נכון על כמה שיותר ${esc(subj(current).unit)}!</p>
        <button class="btn-primary class-go" onclick="ClassRoom.start()">התחל!</button>
      </div>`;
  }

  function start() {
    const box = el('class-race');
    if (!box || !current) return;
    race = { left: RACE_SECONDS, correct: 0, wrong: 0, queue: [], q: null, locked: false, over: false };
    box.innerHTML = `
      <div class="class-race-top"><span class="class-timer" id="class-timer">⏱️ ${RACE_SECONDS}</span>
        <span class="class-score">✅ <b id="class-correct">0</b> · ❌ <b id="class-wrong">0</b></span></div>
      <div class="class-race-bar"><div id="class-race-fill" style="width:100%"></div></div>
      <div class="quiz-question class-question" id="class-q" dir="auto"></div>
      <div class="options-grid class-options" id="class-opts"></div>`;
    nextQuestion();
    race.timer = (typeof T !== 'undefined' ? T.every : setInterval)(() => {
      if (!race || race.over) return;
      race.left--;
      const t = el('class-timer'); if (t) t.textContent = `⏱️ ${race.left}`;
      if (typeof AudioManager !== 'undefined') AudioManager.tick(race.left);
      const f = el('class-race-fill'); if (f) f.style.width = (race.left / RACE_SECONDS * 100) + '%';
      if (race.left <= 0) finish();
    }, 1000);
  }

  // a shuffled batch for the class's subject + grade (Hebrew/English: the grade's quiz bank, answers shuffled)
  function questionBatch() {
    const key = subjectOf(current.game);
    if (key === 'math') return generateMathQuestions(current.grade, 20);
    const data = current.grade === 6 ? APP_DATA_GRADE6 : APP_DATA_GRADE3;
    const bank = ((data[key] || {}).quiz || []).filter((q) => q && Array.isArray(q.options) && q.options.length >= 2);
    if (!bank.length) return generateMathQuestions(current.grade, 20);
    const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return mix(bank.slice()).map((q) => {
      const order = mix(q.options.map((_, i) => i));
      return { question: q.question, options: order.map((i) => q.options[i]), correct: order.indexOf(q.correct) };
    });
  }

  function nextQuestion() {
    if (!race || race.over) return;
    if (!race.queue.length) race.queue = questionBatch();
    race.q = race.queue.shift();
    race.locked = false;
    el('class-q').textContent = race.q.question;
    el('class-opts').innerHTML = race.q.options.map((o, i) =>
      `<button class="quiz-option" onclick="ClassRoom.answer(${i}, this)" dir="auto">${esc(o)}</button>`).join('');
  }

  function answer(i, btn) {
    if (!race || race.locked || race.over) return;
    race.locked = true;
    const ok = i === race.q.correct;
    if (ok) race.correct++; else race.wrong++;
    btn.classList.add(ok ? 'correct' : 'wrong');
    if (!ok) { const r = el('class-opts').children[race.q.correct]; if (r) r.classList.add('correct'); }
    el('class-correct').textContent = race.correct;
    el('class-wrong').textContent = race.wrong;
    if (typeof playSound === 'function') playSound(ok ? 'correct' : 'wrong');
    setTimeout(nextQuestion, ok ? 220 : 650);
  }

  function stopRace() {
    if (race && race.timer) { try { (typeof T !== 'undefined' ? T.clear : clearInterval)(race.timer); } catch {} }
  }

  async function finish() {
    if (!race || race.over) return;
    race.over = true;
    stopRace();
    const result = { correct: race.correct, wrong: race.wrong };
    const box = el('class-race');
    box.innerHTML = `<div class="class-card class-result"><div class="class-big">🎉</div>
      <div class="class-title">ענית נכון על ${result.correct} ${esc(subj(current).unit)}!</div>
      <p class="muted">שגיאות: ${result.wrong}</p><p id="class-send" class="muted">שולחים את התוצאה למורה…</p></div>`;
    if (typeof playSound === 'function') playSound('win');
    let doc = null;
    try { doc = await saveMember(current.code, { result }); } catch (e) { console.warn('class result', e); }
    const send = el('class-send');
    if (send) send.textContent = doc ? '✔️ התוצאה נשלחה למורה' : '⚠️ לא הצלחנו לשלוח (ייתכן שהתחרות נסגרה)';
    box.querySelector('.class-result').insertAdjacentHTML('beforeend', `
      ${doc ? `<p>השיא שלך בכיתה: <b>${doc.best}</b></p>` : ''}
      <div class="class-actions">
        <button class="btn-primary" onclick="ClassRoom.start()">🔄 עוד סיבוב</button>
        <button class="btn-secondary" onclick="navigate('home')">🏠 לבית</button>
      </div>`);
    try {  // XP for the child's own profile, like any other game
      if (typeof awardRoundXp === 'function' && typeof progress !== 'undefined' && progress) {
        const total = result.correct + result.wrong;
        const r = awardRoundXp({ correct: result.correct, total, pct: total ? result.correct / total * 100 : 0, stars: 0 });
        progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
        saveProgress(progress);
        if (r.gained) box.querySelector('.class-result').insertAdjacentHTML('beforeend', `<p class="muted"><bdi dir="ltr">+${r.gained} XP</bdi></p>`);
      }
    } catch (e) { console.warn(e); }
  }

  return { showHub, lookup, join, showCreate, pickGrade, create, openAdmin, showAdmin, refresh: refreshAdmin,
           share, toggleOpen, remove, showRace, start, answer, stop: stopRace, pickSubject, _normCode: normCode, _newCode: newCode };
})();
