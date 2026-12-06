// ===== CORE / AUDIO STUDIO — admin screen for the AudioManager =====
// Reached only from the admin dashboard (navigate('admin-audio') checks the admin Google sign-in).
// Everything here changes THIS device only (localStorage 'brainx-audio-studio'). To ship a tuning
// to every child, press "Export" and paste the JSON into STUDIO_DEFAULTS in core/audio.js (a
// reviewed commit) — no admin action can reach other devices directly.

const AudioStudio = (() => {
  const ui = { query: '', cat: 'all' };

  function esc(s) { return typeof escapeText === 'function' ? escapeText(s) : String(s ?? ''); }
  function root() { return document.getElementById('audio-studio'); }

  function themeCards(studio) {
    return Object.entries(AudioManager.THEMES).map(([id, t]) => `
      <div class="as-theme ${id === studio.defaultTheme ? 'active' : ''}">
        <button class="as-theme-pick" data-act="theme" data-id="${id}" aria-pressed="${id === studio.defaultTheme}">
          <span class="as-theme-icon">${t.icon}</span><span class="as-theme-name">${esc(t.name)}</span>
          <span class="as-theme-desc">${esc(t.desc)}</span></button>
        <div class="as-theme-actions">
          <button class="as-mini" data-act="demo" data-id="${id}" title="השמע דוגמה">▶ צלילים</button>
          <button class="as-mini" data-act="music" data-id="${id}" title="השמע מוזיקה 12 שניות">🎵 מוזיקה</button>
        </div>
      </div>`).join('');
  }

  function eventRows(studio) {
    const ids = Object.keys(AudioManager.EVENTS);
    const q = ui.query.trim().toLowerCase();
    const rows = ids.filter(id => {
      const ev = AudioManager.EVENTS[id];
      if (ui.cat !== 'all' && ev.cat !== ui.cat) return false;
      return !q || id.toLowerCase().includes(q) || ev.label.toLowerCase().includes(q);
    });
    if (!rows.length) return '<p class="muted">אין צלילים שמתאימים לחיפוש.</p>';
    return rows.map(id => {
      const ev = AudioManager.EVENTS[id];
      const c = AudioManager.eventConfig(id);
      const vars = Array.from({ length: AudioManager.VARIATIONS }, (_, v) =>
        `<button class="as-mini" data-act="play" data-id="${id}" data-v="${v}" aria-label="השמע וריאציה ${v + 1}">▶${v + 1}</button>`).join('');
      const mapOpts = ['<option value="">(הצליל שלו)</option>',
        ...ids.filter(o => o !== id).map(o => `<option value="${o}" ${c.map === o ? 'selected' : ''}>${esc(AudioManager.EVENTS[o].label)}</option>`)].join('');
      return `<div class="as-row ${c.enabled ? '' : 'off'}">
        <div class="as-row-name"><b>${esc(ev.label)}</b><code dir="ltr">${id}</code>
          <span class="as-cat">${esc(AudioManager.CATEGORIES[ev.cat])}</span></div>
        <div class="as-row-play">${vars}</div>
        <label class="as-row-ctl">פעיל <input type="checkbox" class="switch" data-act="enable" data-id="${id}" ${c.enabled ? 'checked' : ''}></label>
        <label class="as-row-ctl">עוצמה <input type="range" min="0" max="150" step="5" value="${Math.round(c.volume * 100)}" data-act="volume" data-id="${id}" aria-label="עוצמת ${esc(ev.label)}"></label>
        <label class="as-row-ctl">צליל <select data-act="map" data-id="${id}" aria-label="איזה צליל ינוגן">${mapOpts}</select></label>
      </div>`;
    }).join('');
  }

  function render() {
    const el = root();
    if (!el) return;
    const st = AudioManager.getStudio();
    const lic = AudioManager.LICENSE;
    const cats = [['all', 'הכל'], ...Object.entries(AudioManager.CATEGORIES)];
    el.innerHTML = `
      <h2>🎚️ סטודיו סאונד</h2>
      <p class="as-note">השינויים כאן חלים על המכשיר הזה בלבד (כל הפרופילים בו). כדי להחיל על כל המשתמשים: ״ייצוא״ והדבקה ל-STUDIO_DEFAULTS בקובץ core/audio.js.</p>

      <h3 class="section-title">🎨 ערכת צלילים ברירת מחדל</h3>
      <div class="as-themes">${themeCards(st)}</div>

      <h3 class="section-title">🔊 עוצמות כלליות</h3>
      <div class="settings-group">
        <label class="setting-row"><span>אפקטים (כל הצלילים)</span>
          <input type="range" min="0" max="150" step="5" value="${Math.round((st.sfxLevel ?? 1) * 100)}" data-act="sfxLevel"></label>
        <label class="setting-row"><span>מוזיקת רקע</span>
          <input type="range" min="0" max="150" step="5" value="${Math.round((st.musicLevel ?? 1) * 100)}" data-act="musicLevel"></label>
        <div class="setting-row"><span>תצוגה מקדימה של מוזיקה</span>
          <span><button class="as-mini" data-act="music" data-id="">▶ נגן</button> <button class="as-mini" data-act="music-stop">⏹ עצור</button></span></div>
      </div>

      <h3 class="section-title">🎛️ אירועים וצלילים</h3>
      <div class="as-filters">
        <input type="search" class="as-search" placeholder="חיפוש צליל…" value="${esc(ui.query)}" data-act="search" aria-label="חיפוש צליל">
        <div class="as-chips">${cats.map(([id, name]) => `<button class="as-chip ${ui.cat === id ? 'active' : ''}" data-act="cat" data-id="${id}">${esc(name)}</button>`).join('')}</div>
      </div>
      <div class="as-events" id="as-events">${eventRows(st)}</div>

      <div class="as-actions">
        <button class="btn-secondary" data-act="reset">↩️ שחזור ברירות מחדל</button>
        <button class="btn-secondary" data-act="export">📤 ייצוא הגדרות</button>
      </div>
      <textarea id="as-export" class="as-export hidden" dir="ltr" readonly aria-label="הגדרות סטודיו בפורמט JSON"></textarea>

      <h3 class="section-title">📜 רישוי</h3>
      <div class="as-license">
        <p>${esc(lic.engine)}</p><p>${esc(lic.assets)}</p>
        <p>ספריות מאושרות (לא כלולות באפליקציה): ${lic.approvedLibraries.map(l => `${esc(l.name)} — ${esc(l.licence)}`).join(' · ')}</p>
      </div>
      <button class="btn-secondary" onclick="navigate('admin-dashboard')" style="margin-top:16px;width:100%">🔙 חזרה</button>`;
  }

  function refreshRows() {
    const box = document.getElementById('as-events');
    if (box) box.innerHTML = eventRows(AudioManager.getStudio());
  }

  function demo(theme) {
    AudioManager.preview('correct', 0, theme);
    setTimeout(() => AudioManager.preview('star', 0, theme), 380);
    setTimeout(() => AudioManager.preview('win', 0, theme), 760);
  }

  function onClick(e) {
    const b = e.target.closest && e.target.closest('[data-act]');
    if (!b || !root() || !root().contains(b)) return;
    const { act, id } = b.dataset;
    if (act === 'theme') { AudioManager.setStudio({ defaultTheme: id }); render(); demo(id); }
    else if (act === 'demo') demo(id);
    else if (act === 'music') AudioManager.previewMusic(id || undefined, 12);
    else if (act === 'music-stop') AudioManager.stopMusic();
    else if (act === 'play') AudioManager.preview(id, Number(b.dataset.v));
    else if (act === 'cat') { ui.cat = id; render(); }
    else if (act === 'reset') {
      if (!confirm('לשחזר את כל הגדרות הסטודיו לברירת המחדל?')) return;
      AudioManager.resetStudio(); render();
    } else if (act === 'export') {
      const json = AudioManager.exportStudio();
      const ta = document.getElementById('as-export');
      ta.value = json; ta.classList.remove('hidden'); ta.select();
      try { navigator.clipboard && navigator.clipboard.writeText(json); } catch (err) { /* copy manually */ }
    }
  }

  function onChange(e) {
    const t = e.target;
    if (!t.dataset || !root() || !root().contains(t)) return;
    const { act, id } = t.dataset;
    if (act === 'enable') { AudioManager.setEvent(id, { enabled: t.checked }); t.closest('.as-row').classList.toggle('off', !t.checked); }
    else if (act === 'volume') { AudioManager.setEvent(id, { volume: t.value / 100 }); AudioManager.preview(id); }
    else if (act === 'map') { AudioManager.setEvent(id, { map: t.value || null }); AudioManager.preview(id); }
    else if (act === 'sfxLevel') { AudioManager.setStudio({ sfxLevel: t.value / 100 }); AudioManager.preview('correct'); }
    else if (act === 'musicLevel') AudioManager.setStudio({ musicLevel: t.value / 100 });
  }

  function onInput(e) {
    if (e.target.dataset && e.target.dataset.act === 'search') { ui.query = e.target.value; refreshRows(); }
  }

  let bound = false;
  function bind() {
    if (bound || typeof document === 'undefined') return;
    bound = true;
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
  }

  return { render() { bind(); render(); } };
})();

function renderAudioStudio() { AudioStudio.render(); }
