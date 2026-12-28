// ===== APP.JS — Peret School Application Logic (Full Featured) =====

// ===== STATE =====
let currentScreen = 'home';
let currentSubject = null;
let screenHistory = [];
let quizState = {};
let balloonPopState = {};
let hangmanState = {};
let memoryState = {};
let raceState = {};
let dictationState = {};
let dailyChallengeState = {};
let currentUserId = null;

// ===== SOUND EFFECTS =====
// playSound(), Feedback and the AudioContext live in core/feedback.js.

// Points popup
function showPointsPopup(points, x, y) {
  const popup = document.createElement('div');
  popup.className = 'points-popup';
  popup.textContent = `+${points}`;
  popup.dir = 'ltr';  // keep the plus sign on the left in the Hebrew (RTL) page
  popup.style.left = (x || window.innerWidth / 2) + 'px';
  popup.style.top = (y || window.innerHeight / 2) + 'px';
  document.body.appendChild(popup);
  setTimeout(() => popup.classList.add('animate'), 10);
  setTimeout(() => popup.remove(), 1000);
}

// High Scores
function getHighScores() {
  const saved = localStorage.getItem('brainx-highscores-' + currentUserId);
  return saved ? JSON.parse(saved) : {};
}

function saveHighScore(gameId, score, extraData = {}) {
  const scores = getHighScores();
  const prev = scores[gameId]?.score || 0;
  const isRecord = score > prev;
  
  if (isRecord) {
    scores[gameId] = { score, date: new Date().toISOString(), ...extraData };
    localStorage.setItem('brainx-highscores-' + currentUserId, JSON.stringify(scores));
    showRecordBanner();
    playSound('record');
  }
  
  // Check and update global record (async, fire-and-forget)
  checkAndSaveGlobalRecord(gameId, score);
  
  return isRecord;
}

function showRecordBanner() {
  const banner = document.createElement('div');
  banner.className = 'record-banner';
  banner.innerHTML = '🏆 שיא חדש! 🏆';
  document.body.appendChild(banner);
  setTimeout(() => banner.classList.add('show'), 10);
  setTimeout(() => {
    banner.classList.remove('show');
    setTimeout(() => banner.remove(), 500);
  }, 2500);
}

// ===== GLOBAL RECORDS (Firebase Firestore) =====
let globalRecordsCache = {};

// Records are per grade: records/{gameId}_g3 and records/{gameId}_g6.
// Records saved before grades were separated (records/{gameId}) were set by the older
// grade, so grade 6 falls back to them until a grade-6 record is saved.
function recordDocId(gameId) {
  return BrainXCloud.recordDocId(gameId, normalizeGrade(profile?.grade));
}

async function loadGlobalRecord(gameId, forceRefresh = false) {
  const docId = recordDocId(gameId);
  if (!forceRefresh && globalRecordsCache[docId]) return globalRecordsCache[docId];
  if (!window.firebaseReady || !window.firebaseDB) return null;
  try {
    let docSnap = await window.firebaseGetDoc(window.firebaseDoc(window.firebaseDB, 'records', docId));
    if (!docSnap.exists() && normalizeGrade(profile?.grade) === 6) {
      docSnap = await window.firebaseGetDoc(window.firebaseDoc(window.firebaseDB, 'records', gameId));
    }
    if (docSnap.exists()) {
      globalRecordsCache[docId] = docSnap.data();
      return docSnap.data();
    }
  } catch (e) { console.error('Load global record error:', e); }
  return null;
}

async function checkAndSaveGlobalRecord(gameId, score) {
  if (!window.firebaseReady || !window.firebaseDB || !window.firebaseUid) return false;
  if (!currentUserId) return false;
  const user = ensurePublicTag(getUserById(currentUserId));
  if (!user) return false;
  try {
    // Always fetch fresh from Firestore to avoid stale cache
    const current = await loadGlobalRecord(gameId, true);
    if (current && current.score >= score) return false;

    const grade = normalizeGrade(profile?.grade);
    const docId = BrainXCloud.recordDocId(gameId, grade);
    // privacy: only the generated nickname + avatar are public — never the child's name
    const recordData = BrainXCloud.buildRecordDoc({
      score, tag: user.publicTag, avatar: user.avatar, uid: window.firebaseUid, grade,
      serverTimestamp: window.firebaseServerTimestamp,
    });
    await window.firebaseSetDoc(window.firebaseDoc(window.firebaseDB, 'records', docId), recordData);
    globalRecordsCache[docId] = { ...recordData, date: new Date() };
    showGlobalRecordBanner(profile?.name || user.publicTag);   // shown only on this device
    return true;
  } catch (e) { console.error('Save global record error:', e); }
  return false;
}

function showGlobalRecordBanner(name) {
  const banner = document.createElement('div');
  banner.className = 'global-record-banner';
  banner.textContent = `🌟🏆 ${name} שבר/ה את השיא! 🏆🌟`;
  document.body.appendChild(banner);
  setTimeout(() => banner.classList.add('show'), 10);
  setTimeout(() => {
    banner.classList.remove('show');
    setTimeout(() => banner.remove(), 500);
  }, 3500);
}

async function displayGameRecord(gameId, screenId) {
  const screen = document.getElementById(screenId);
  if (!screen) return;
  const container = screen.querySelector('.game-container') || screen.querySelector('.quiz-container') || screen.querySelector('.balloon-game') || screen;
  let recordBar = container.querySelector('.game-record-bar');
  if (!recordBar) {
    recordBar = document.createElement('div');
    recordBar.className = 'game-record-bar';
    container.insertBefore(recordBar, container.firstChild);
  }
  recordBar.innerHTML = '<span class="record-loading">🏆 טוען שיא...</span>';
  // Always fetch fresh from Firestore
  const record = await loadGlobalRecord(gameId, true);
  if (record) {
    recordBar.innerHTML = `<span class="record-trophy">🏆</span>
      <span class="record-holder">${escapeText(record.avatar || record.userAvatar || '😎')} ${escapeText(BrainXCloud.displayName(record))}</span>
      <span class="record-divider">|</span>
      <span class="record-score">שיא: ${escapeText(record.score)}</span>`;
  } else {
    recordBar.innerHTML = `<span class="record-trophy">🏆</span>
      <span class="record-holder">אין שיא עדיין — תהיה הראשון!</span>`;
  }
}

// Mapping screen names to game record IDs
function getGameRecordId(screenName) {
  const map = {
    'quiz': 'quiz-' + currentSubject,
    'balloon-pop': 'balloon-' + currentSubject,
    'game-hangman': 'hangman-' + currentSubject,
    'game-memory': 'memory-' + currentSubject,
    'game-race': currentSubject + 'race',
    'game-scramble': 'scramble-' + currentSubject,
    'game-speed-math': 'speed-math',
    'game-fill-blank': 'fill-blank-' + currentSubject,
    'game-true-false': 'true-false-' + currentSubject,
    'game-match-drag': 'match-drag-' + currentSubject,
    'game-spelling': 'spelling-' + currentSubject,
  };
  return map[screenName] || null;
}

// Stars rating
function getStarsRating(percent) {
  if (percent >= 90) return 3;
  if (percent >= 70) return 2;
  if (percent >= 50) return 1;
  return 0;
}

function renderStars(count, max = 3) {
  return '⭐'.repeat(count) + '☆'.repeat(max - count);
}

// ===== MULTI-USER MANAGEMENT =====
function generateUserId() {
  return 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// Only grades 3 and 6 are supported. Legacy grades map to the nearest one:
// 2 -> 3, 5 -> 6 (grade 6 content was built from grade 5). Unknown -> 3.
const SUPPORTED_GRADES = [3, 6];
const GRADE_NAMES = { 3: "כיתה ג׳", 6: "כיתה ו׳" };
function normalizeGrade(grade) {
  const g = parseInt(grade, 10);
  if (g === 6 || g === 5) return 6;
  return 3;
}

function getAllUsers() {
  try {
    const data = localStorage.getItem('brainx-users');
    const users = data ? JSON.parse(data) : [];
    // Migrate users saved with a legacy grade (2/5) and persist the fix
    let changed = false;
    users.forEach(u => {
      const g = normalizeGrade(u.grade);
      if (u.grade !== g) { u.grade = g; changed = true; }
    });
    if (changed) saveAllUsers(users);
    return users;
  } catch { return []; }
}

function saveAllUsers(users) {
  try { localStorage.setItem('brainx-users', JSON.stringify(users)); } catch {}
}

function getCurrentUserId() {
  try {
    return localStorage.getItem('brainx-currentUser');
  } catch { return null; }
}

function setCurrentUserId(userId) {
  try { localStorage.setItem('brainx-currentUser', userId); } catch {}
  currentUserId = userId;
}

function getUserById(userId) {
  const users = getAllUsers();
  return users.find(u => u.id === userId) || null;
}

function createUser(name, avatar, grade) {
  const users = getAllUsers();
  const newUser = {
    id: generateUserId(),
    name: name || 'תלמיד',
    avatar: avatar || '😎',
    grade: normalizeGrade(grade),
    createdAt: Date.now()
  };
  users.push(newUser);
  saveAllUsers(users);
  return newUser;
}

function updateUser(userId, updates) {
  const users = getAllUsers();
  const index = users.findIndex(u => u.id === userId);
  if (index !== -1) {
    users[index] = { ...users[index], ...updates };
    saveAllUsers(users);
    return users[index];
  }
  return null;
}

function deleteUser(userId) {
  deleteProfileFromCloud(userId);
  let users = getAllUsers();
  users = users.filter(u => u.id !== userId);
  saveAllUsers(users);
  // Clean up user-specific data
  try {
    localStorage.removeItem('brainx-progress-' + userId);
    localStorage.removeItem('brainx-settings-' + userId);
  } catch {}
  // If deleted user is current user, clear current user
  if (getCurrentUserId() === userId) {
    localStorage.removeItem('brainx-currentUser');
    currentUserId = null;
  }
}

function showUserSelectScreen() {
  const screen = document.getElementById('user-select-screen');
  const userList = document.getElementById('user-list');
  const users = getAllUsers();
  
  if (users.length === 0) {
    userList.innerHTML = '<div class="no-users-message">אין משתמשים עדיין. צור משתמש חדש!</div>';
  } else {
    userList.innerHTML = users.map(user => {
      const userProgress = loadProgressForUser(user.id);
      const gradeText = GRADE_NAMES[normalizeGrade(user.grade)];
      return `
        <div class="user-item" role="button" tabindex="0" onclick="selectUser('${user.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();selectUser('${user.id}')}">
          <div class="user-item-avatar">${user.avatar}</div>
          <div class="user-item-info">
            <div class="user-item-name">${escapeText(user.name)}</div>
            <div class="user-item-stats">⭐ ${userProgress.stars} כוכבים | 🔥 ${userProgress.streak} ימים</div>
            <span class="user-item-grade">${gradeText}</span>
          </div>
          <button class="user-item-delete" onclick="event.stopPropagation(); confirmDeleteUser('${user.id}')" title="מחק משתמש">🗑️</button>
        </div>
      `;
    }).join('');
  }
  
  screen.classList.remove('hidden');
}

function hideUserSelectScreen() {
  document.getElementById('user-select-screen').classList.add('hidden');
}

function selectUser(userId) {
  setCurrentUserId(userId);
  const user = getUserById(userId);
  if (user) {
    profile = { name: user.name, avatar: user.avatar, grade: normalizeGrade(user.grade) };
    progress = loadProgress();
    settings = loadSettings();
    applyTheme(settings.theme);
    applySoundSettings(settings);
    updateStreak();
    updateUIWithProfile();
    updateHomeProgress();
    updateHomeBadges();
    updateHomeGrade6DictationCard();
    if (typeof updateHomeRootCard === 'function') updateHomeRootCard();
    hideUserSelectScreen();
  }
}

function showNewUserForm() {
  hideUserSelectScreen();
  showProfileSetup(true); // true = new user mode
}

function showUserSwitch() {
  showUserSelectScreen();
}

function confirmDeleteUser(userId) {
  const userName = getUserById(userId)?.name || '';
  if (confirm(`האם למחוק את המשתמש "${userName}"? כל ההתקדמות תימחק!`)) {
    deleteUser(userId);
    showUserSelectScreen(); // Refresh the list
  }
}

// ===== STORAGE =====
function getDefaultProgress() {
  return {
    stars: 0,
    streak: 0,
    lastActiveDate: null,
    gamesPlayed: 0,
    balloonGames: 0,
    memoryGames: 0,
    hangmanWins: 0,
    mathRaces: 0,
    dictationsCompleted: 0,
    unlockedAchievements: [],
    dailyChallengeDate: null,
    dailyChallengeScore: null,
    xp: 0,
    schema: 2,
    lastXpDate: null,
    lastPlayed: null,
    hebrew: { quizBest: 0, quizAttempts: 0, flashcardsCompleted: 0, lessonsRead: [] },
    english: { quizBest: 0, quizAttempts: 0, flashcardsCompleted: 0, lessonsRead: [] },
    math: { quizBest: 0, quizAttempts: 0, flashcardsCompleted: 0, lessonsRead: [] }
  };
}

// Load progress for a specific user (for user list display)
function loadProgressForUser(userId) {
  try {
    const data = localStorage.getItem('brainx-progress-' + userId);
    if (data) {
      // migrate before merging with defaults (defaults already carry the new schema number)
      const p = migrateProgressSchema(JSON.parse(data));
      const def = getDefaultProgress();
      return { ...def, ...p,
        hebrew: { ...def.hebrew, ...p.hebrew },
        english: { ...def.english, ...p.english },
        math: { ...def.math, ...p.math }
      };
    }
    return getDefaultProgress();
  } catch {
    return getDefaultProgress();
  }
}

function loadProgress() {
  if (!currentUserId) return getDefaultProgress();
  return loadProgressForUser(currentUserId);
}

function saveProgress(p) {
  if (!currentUserId) return;
  try { localStorage.setItem('brainx-progress-' + currentUserId, JSON.stringify(p)); } catch {}
}

function loadProfile() {
  if (!currentUserId) return null;
  const user = getUserById(currentUserId);
  return user ? { name: user.name, avatar: user.avatar, grade: normalizeGrade(user.grade) } : null;
}

function saveProfileData(prof) {
  if (!currentUserId) return;
  // Update user in users array - include grade too
  updateUser(currentUserId, { name: prof.name, avatar: prof.avatar, grade: prof.grade });
}

// Get content data based on user's grade
function getData() {
  return normalizeGrade(profile?.grade) === 6 ? APP_DATA_GRADE6 : APP_DATA_GRADE3;
}

// ===== IMPORTED CONTENT (content-imports.js, generated by tools/import-content.mjs) =====
// Only "published" items are merged into the grade data; drafts are visible only in
// the admin review screen. Merged items flow into every game that reads those arrays.
function getContentImports() {
  return (typeof CONTENT_IMPORTS !== 'undefined' && Array.isArray(CONTENT_IMPORTS)) ? CONTENT_IMPORTS : [];
}

function applyPublishedImports() {
  const grades = { 3: APP_DATA_GRADE3, 6: APP_DATA_GRADE6 };
  getContentImports().forEach(item => {
    if (item.status !== 'published') return;
    const data = grades[item.grade];
    if (!data) return;
    // target is a dotted path inside the grade data, e.g. "math.quiz" or "mathWordProblems"
    const parts = String(item.target || `${item.subject}.quiz`).split('.');
    let arr = data;
    for (const part of parts) arr = arr ? arr[part] : undefined;
    if (!Array.isArray(arr)) return;
    if (arr.some(q => q.importId === item.id)) return;
    arr.push({ question: item.question, options: item.options.slice(), correct: item.correct,
               explanation: item.explanation, importId: item.id });
  });
}
applyPublishedImports();

// Pick text direction from the content itself: Hebrew-majority text is RTL,
// Latin-majority text (English) is LTR, text with no letters (pure math) uses the fallback.
function textDir(text, fallback = 'rtl') {
  const he = (String(text).match(/[\u0590-\u05FF]/g) || []).length;
  const la = (String(text).match(/[A-Za-z]/g) || []).length;
  if (!he && !la) return fallback;
  return he >= la ? 'rtl' : 'ltr';
}

const DEFAULT_SETTINGS = { theme: 'default', sound: true, volume: 0.7, haptics: true, soundTheme: 'auto', music: false, musicVolume: 0.35 };

function loadSettingsForUser(userId) {
  try {
    const data = localStorage.getItem('brainx-settings-' + userId);
    return { ...DEFAULT_SETTINGS, ...(data ? JSON.parse(data) : {}) };
  } catch { return { ...DEFAULT_SETTINGS }; }
}

// Push sound/haptics settings to the feedback engine and refresh the header toggle.
function applySoundSettings(s) {
  Feedback.configure({ sound: s.sound !== false, volume: s.volume ?? 0.7, haptics: s.haptics !== false,
    theme: s.soundTheme || 'auto', music: !!s.music, musicVolume: s.musicVolume ?? 0.35 });
  const btn = document.getElementById('btn-sound');
  if (btn) {
    btn.textContent = s.sound !== false ? '🔊' : '🔇';
    btn.title = s.sound !== false ? 'השתק צלילים' : 'הפעל צלילים';
    btn.setAttribute('aria-pressed', String(s.sound === false));
  }
  const soundToggle = document.getElementById('setting-sound');
  if (soundToggle) soundToggle.checked = s.sound !== false;
  const hapticsToggle = document.getElementById('setting-haptics');
  if (hapticsToggle) hapticsToggle.checked = s.haptics !== false;
  const volume = document.getElementById('setting-volume');
  if (volume) volume.value = Math.round((s.volume ?? 0.7) * 100);
  const music = document.getElementById('setting-music');
  if (music) music.checked = !!s.music;
  const musicVol = document.getElementById('setting-music-volume');
  if (musicVol) musicVol.value = Math.round((s.musicVolume ?? 0.35) * 100);
  renderSoundThemes();
}

// Sound-theme picker in Settings: tap a theme to hear it and select it.
function renderSoundThemes() {
  const el = document.getElementById('sound-theme-grid');
  if (!el || typeof AudioManager === 'undefined') return;
  const selected = settings.soundTheme || 'auto';
  const themes = AudioManager.THEMES;
  const opts = [['auto', { icon: '🎛️', name: 'ברירת מחדל', desc: themes[AudioManager.getStudio().defaultTheme]?.name || '' }],
    ...Object.entries(themes)];
  el.innerHTML = opts.map(([id, t]) => `
    <button class="sound-theme-card ${id === selected ? 'active' : ''}" aria-pressed="${id === selected}"
      onclick="selectSoundTheme('${id}')"><span class="stc-icon">${t.icon}</span>
      <span class="stc-name">${t.name}</span><span class="stc-desc">${t.desc}</span></button>`).join('');
}

function selectSoundTheme(id) {
  updateSoundSetting('soundTheme', id, { silent: true });
  AudioManager.preview('correct', 0);
  T.after(() => AudioManager.preview('win', 0), 450);
}

function updateSoundSetting(key, value, opts = {}) {
  settings = { ...settings, [key]: value };
  saveSettings(settings);
  applySoundSettings(settings);
  if (!opts.silent && (key === 'sound' || key === 'volume') && settings.sound) playSound('correct');
}

function toggleSound() {
  updateSoundSetting('sound', !(settings.sound !== false));
}

function loadSettings() {
  if (!currentUserId) return { ...DEFAULT_SETTINGS };
  return loadSettingsForUser(currentUserId);
}

function saveSettings(s) {
  if (!currentUserId) return;
  try { localStorage.setItem('brainx-settings-' + currentUserId, JSON.stringify(s)); } catch {}
}

// Initialize with default values, will be updated when user is selected
let progress = getDefaultProgress();
let profile = null;
let settings = { theme: 'default' };

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', () => {
  // Initialize browser history state
  history.replaceState({ screen: 'home' }, '', location.pathname);
  
  // Check for existing user session
  const savedUserId = getCurrentUserId();
  const users = getAllUsers();
  
  setTimeout(() => {
    const splash = document.getElementById('splash-screen');
    splash.classList.add('fade-out');
    setTimeout(() => {
      splash.style.display = 'none';
      document.getElementById('app').classList.remove('hidden');
      
      // User flow: check if there's a remembered user
      if (savedUserId && getUserById(savedUserId)) {
        // User exists and was logged in - restore session
        selectUser(savedUserId);
      } else if (users.length > 0) {
        // There are users but none remembered - show user select
        showUserSelectScreen();
      } else {
        // No users at all - show profile setup for new user
        showProfileSetup(true);
      }
    }, 500);
  }, 2000);

  const tips = APP_DATA.tips;
  const dailyTipEl = document.getElementById('daily-tip');
  if (dailyTipEl) dailyTipEl.textContent = tips[Math.floor(Math.random() * tips.length)];

  // The Android app bundles its files; the offline service worker is for the website only.
  if ('serviceWorker' in navigator && !BrainXCloud.isNativeApp()) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  AutoUpdate.init();
});

// ===== AUTO UPDATE (website only) =====
// A tab or installed home-screen app can stay open for days and keep running the old code in memory.
// When the app is opened/resumed (and at most every 10 minutes), compare the running APP_VERSION with
// version.js on the server. If it is newer, reload — right away on the home screen, otherwise the next
// time the child goes back home, so a game in progress is never interrupted.
var AutoUpdate = (() => {  // var: safe to test with typeof before this line runs
  const CHECK_EVERY_MS = 10 * 60 * 1000;
  let lastCheck = 0;
  let pending = false;

  // only on the home screen: never during a game, and never while a Google sign-in pop-up is open
  // (opening the pop-up hides this page on phones)
  function safeToReload() {
    return currentScreen === 'home';
  }

  function reloadIfSafe() {
    if (!pending || !safeToReload()) return;
    // never loop: reload at most once per server version per tab session
    try {
      if (sessionStorage.getItem('brainx-reloaded-for') === pending) return;
      sessionStorage.setItem('brainx-reloaded-for', pending);
    } catch (e) {}
    location.reload();
  }

  function check() {
    if (Date.now() - lastCheck < CHECK_EVERY_MS || !navigator.onLine) return;
    lastCheck = Date.now();
    fetch('/version.js', { cache: 'no-store' })
      .then(r => (r.ok ? r.text() : ''))
      .then(text => {
        const m = text.match(/APP_VERSION\s*=\s*'(\d+)'/);
        if (!m || Number(m[1]) <= Number(APP_VERSION)) return;
        pending = m[1];
        if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
        reloadIfSafe();
      })
      .catch(() => {});
  }

  function init() {
    if (BrainXCloud.isNativeApp() || !/^https?:/.test(location.protocol)) return;
    check();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check(); else reloadIfSafe();
    });
  }

  return { init, onHome() { reloadIfSafe(); check(); } };
})();

// ===== STREAK TRACKING =====
function updateStreak() {
  const today = new Date().toDateString();
  if (!progress.lastActiveDate) {
    progress.streak = 1;
    progress.lastActiveDate = today;
    saveProgress(progress);
    return;
  }
  if (progress.lastActiveDate === today) return;

  const last = new Date(progress.lastActiveDate);
  const now = new Date();
  const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));

  if (diffDays === 1) {
    progress.streak = (progress.streak || 0) + 1;
    T.after(() => playSound('streak'), 2600); // after the results-card jingles
  } else if (diffDays > 1) {
    progress.streak = 1;
  }
  progress.lastActiveDate = today;
  saveProgress(progress);
}

// ===== PROFILE SYSTEM =====
let isCreatingNewUser = false;
let selectedGrade = 3;

function showProfileSetup(newUser = false) {
  isCreatingNewUser = newUser;
  selectedGrade = 3; // Default to grade 3 (supported grades: 3, 6)
  const modal = document.getElementById('profile-setup');
  modal.classList.remove('hidden');
  
  // Update modal header and grade selector visibility based on mode
  const header = modal.querySelector('.modal-header');
  const gradeSelector = document.getElementById('grade-selector');
  
  if (newUser) {
    header.textContent = '👋 ברוכים הבאים!';
    if (gradeSelector) gradeSelector.style.display = 'flex';
  } else {
    header.textContent = '✏️ עריכת פרופיל';
    if (gradeSelector) gradeSelector.style.display = 'none';
  }
  
  // Reset grade selector
  document.querySelectorAll('.grade-option').forEach(g => {
    g.classList.toggle('selected', parseInt(g.dataset.grade) === selectedGrade);
  });

  const grid = document.getElementById('avatar-grid');
  // Avatars unlock with levels (a new user starts at level 1)
  const level = newUser ? 1 : currentLevel();
  grid.innerHTML = APP_DATA.avatars.map((a, i) => {
    const open = newUser ? (AVATAR_UNLOCKS[a] || 1) <= 1 : isAvatarUnlocked(a, level);
    return open
      ? `<button class="avatar-option ${i === 0 ? 'selected' : ''}" onclick="selectAvatar(this, '${a}')" data-avatar="${a}">${a}</button>`
      : `<button class="avatar-option locked" disabled aria-label="נפתח ברמה ${AVATAR_UNLOCKS[a]}" title="נפתח ברמה ${AVATAR_UNLOCKS[a]}"><span class="avatar-locked-emoji">${a}</span><span class="lock-badge">🔒${AVATAR_UNLOCKS[a]}</span></button>`;
  }).join('');
}

let selectedAvatar = '😎';

function selectGrade(el, grade) {
  document.querySelectorAll('.grade-option').forEach(g => g.classList.remove('selected'));
  el.classList.add('selected');
  selectedGrade = normalizeGrade(grade);
}

function selectAvatar(el, avatar) {
  document.querySelectorAll('.avatar-option').forEach(a => a.classList.remove('selected'));
  el.classList.add('selected');
  selectedAvatar = avatar;
}

function saveProfile() {
  const input = document.getElementById('profile-name-input');
  const nameError = document.getElementById('profile-name-error');
  const name = input.value.trim();
  if (!name) {
    // a name (or nickname) is required — it stays on this device only
    if (nameError) nameError.classList.remove('hidden');
    playSound('wrong');
    input.style.animation = 'none';
    void input.offsetWidth;                       // restart the shake
    input.style.animation = 'shake 0.4s';
    input.focus();
    return;
  }
  if (nameError) nameError.classList.add('hidden');

  if (isCreatingNewUser) {
    // Create new user with grade
    const newUser = createUser(name, selectedAvatar, selectedGrade);
    selectUser(newUser.id);
  } else {
    // Update existing user - include grade
    profile = { name, avatar: selectedAvatar, grade: normalizeGrade(profile?.grade) };
    saveProfileData(profile);
    updateUIWithProfile();
  }
  
  document.getElementById('profile-setup').classList.add('hidden');
  document.getElementById('profile-name-input').value = '';
  isCreatingNewUser = false;
}

function editProfile() {
  document.getElementById('profile-name-input').value = profile ? profile.name : '';
  if (profile) selectedAvatar = profile.avatar;
  showProfileSetup(false);
  setTimeout(() => {
    document.querySelectorAll('.avatar-option').forEach(a => {
      a.classList.toggle('selected', a.dataset.avatar === selectedAvatar);
    });
  }, 50);
}

function updateUIWithProfile() {
  if (!profile) return;
  const gradeName = GRADE_NAMES[normalizeGrade(profile.grade)];
  document.getElementById('home-avatar').textContent = profile.avatar;
  document.getElementById('home-greeting').textContent = `שלום ${profile.name}!`;
  document.getElementById('streak-count').textContent = progress.streak || 0;
  const navIcon = document.getElementById('nav-profile-icon');
  if (navIcon) navIcon.textContent = profile.avatar;
  
  // Show grade indicator
  let gradeIndicator = document.getElementById('grade-indicator');
  if (!gradeIndicator) {
    gradeIndicator = document.createElement('div');
    gradeIndicator.id = 'grade-indicator';
    gradeIndicator.className = 'grade-indicator';
    const greeting = document.getElementById('home-greeting');
    greeting.parentNode.insertBefore(gradeIndicator, greeting.nextSibling);
  }
  gradeIndicator.textContent = gradeName;
}

// ===== THEME SYSTEM =====
function applyTheme(themeId) {
  document.body.className = document.body.className.replace(/theme-\S+/g, '').trim();
  const theme = APP_DATA.themes.find(t => t.id === themeId);
  if (theme && theme.class) {
    document.body.classList.add(theme.class);
  }
  // the browser/status bar matches the (white or dark) header, not the accent colour
  const meta = document.getElementById('meta-theme');
  if (meta) meta.content = themeId === 'dark' ? '#171B22' : '#FFFFFF';
  settings.theme = themeId;
  saveSettings(settings);
}

function renderThemeGrid() {
  const grid = document.getElementById('theme-grid');
  if (!grid) return;
  const level = currentLevel();
  grid.innerHTML = APP_DATA.themes.map(t => isThemeUnlocked(t.id, level) ? `
    <button class="theme-option ${settings.theme === t.id ? 'selected' : ''}"
            onclick="applyTheme('${t.id}'); renderThemeGrid();"
            style="background: ${t.color}; color: white;">
      ${t.name}${settings.theme === t.id ? ' ✓' : ''}
    </button>` : `
    <button class="theme-option locked" disabled style="background: ${t.color}; color: white;" title="נפתח ברמה ${THEME_UNLOCKS[t.id]}">
      🔒 ${t.name} · רמה ${THEME_UNLOCKS[t.id]}
    </button>`).join('');
}

// ===== TEXT-TO-SPEECH (for dictation) =====
// Android app: the WebView has no speechSynthesis, so speech goes through the native
// text-to-speech plugin (@capacitor-community/text-to-speech). Website: Web Speech API.
function nativeTts() {
  return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TextToSpeech) || null;
}

function stopSpeech() {
  if (typeof AudioManager !== 'undefined' && AudioManager.stopSpeech) AudioManager.stopSpeech();
  const tts = nativeTts();
  if (tts) { tts.stop().catch(() => {}); return; }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function speak(text, lang, rate = 0.9) {
  const tts = nativeTts();
  if (tts) {
    tts.stop().catch(() => {})
      .finally(() => tts.speak({ text: String(text), lang: lang || 'en-US', rate, pitch: 1.0, volume: 1.0, category: 'playback' })
        .catch(e => console.warn('TTS error:', e)));
    return;
  }
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang || 'en-US';
  utter.rate = rate;
  
  // Try to find a matching voice for the language (some systems label Hebrew "iw")
  const voices = window.speechSynthesis.getVoices();
  const langCode = (lang || 'en-US').substring(0, 2);
  const codes = langCode === 'he' ? ['he', 'iw'] : [langCode];
  const matchingVoice = voices.find(v => v.lang === (lang || 'en-US'))
    || voices.find(v => codes.some(c => v.lang.toLowerCase().startsWith(c)));
  if (matchingVoice) {
    utter.voice = matchingVoice;
  }
  
  window.speechSynthesis.speak(utter);
}

// Preload voices (needed for some browsers)
if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// ===== NAVIGATION =====
let isNavigatingBack = false;

function goHome() {
  navigate('home');
}

// Stop everything that belongs to the screen being left (timers, game clocks, speech).
function stopScreenActivity() {
  T.clearAll();
  if (typeof AudioManager !== 'undefined' && AudioManager.stopSpeech) AudioManager.stopSpeech();
  if (typeof closeResultsCard === 'function') closeResultsCard();
  if (typeof raceState !== 'undefined' && raceState) { raceState.timer = null; raceState.active = false; }
  if (typeof speedMathState !== 'undefined' && speedMathState) { speedMathState.timer = null; speedMathState.active = false; }
  if (typeof lightningState !== 'undefined' && lightningState) { lightningState.active = false; }
}

// Game screens that are not in GAME_REGISTRY (exams, daily challenge, dictation…) — for the start sound.
const EXTRA_GAME_ROUTES = new Set(['game-match-drag', 'daily-challenge', 'dictation-typing', 'dictation-session', 'word-match',
  'big-exam-grammar', 'big-exam-reading', 'big-exam-writing', 'big-exam-vocab',
  'math-big-natural', 'math-big-fractions', 'math-big-decimals', 'math-big-geometry',
  'et-time', 'et-pronouns', 'et-grammar', 'et-prepositions', 'et-reading']);

function navigate(screen, subject, skipHistory = false) {
  stopScreenActivity();
  const screenChanged = currentScreen !== screen || (subject !== undefined && subject !== currentSubject);
  if (screenChanged) {
    screenHistory.push({ screen: currentScreen, subject: currentSubject });
  }

  currentScreen = screen;
  if (subject !== undefined) currentSubject = subject;
  if (screen === 'home' && typeof AutoUpdate !== 'undefined') AutoUpdate.onHome();

  // Update browser history for back button support (re-opening the same screen, e.g.
  // "play again", must not add an extra history entry)
  if (!skipHistory && !isNavigatingBack && (screenChanged || screen === 'home')) {
    const state = { screen, subject: currentSubject };
    if (screen === 'home') {
      history.replaceState(state, '', location.pathname);
    } else {
      history.pushState(state, '', location.pathname + '#' + screen);
    }
  }

  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));

  const headerTitle = document.getElementById('header-title');
  const btnBack = document.getElementById('btn-back');
  const headerBrain = document.querySelector('.header-brain');

  if (screen === 'home') {
    btnBack.classList.add('hidden');
    if (headerBrain) headerBrain.style.display = '';
    screenHistory = [];
  } else {
    btnBack.classList.remove('hidden');
    if (headerBrain) headerBrain.style.display = 'none';
  }

  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  switch (screen) {
    case 'home':
      document.getElementById('screen-home').classList.add('active');
      headerTitle.textContent = 'BrainX';
      document.getElementById('nav-home').classList.add('active');
      updateHomeProgress();
      updateHomeBadges();
      updateHomeGrade6DictationCard();
      updateHomeScienceCard();
      if (typeof updateHomeRootCard === 'function') updateHomeRootCard();
      updateUIWithProfile();
      updateHomeHub();
      break;

    case 'game-patterns':
      document.getElementById('screen-game-patterns').classList.add('active');
      headerTitle.textContent = 'מה חסר?';
      displayGameRecord('patterns', 'screen-game-patterns');
      startPatterns();
      break;

    case 'game-sentence':
      document.getElementById('screen-game-sentence').classList.add('active');
      headerTitle.textContent = 'סדר את המשפט';
      displayGameRecord('sentence-' + currentSubject, 'screen-game-sentence');
      startSentence();
      break;

    case 'game-lightning':
      document.getElementById('screen-game-lightning').classList.add('active');
      headerTitle.textContent = 'מהיר ומדויק';
      displayGameRecord('lightning', 'screen-game-lightning');
      initLightning();
      break;

    case 'all-games':
      document.getElementById('screen-all-games').classList.add('active');
      headerTitle.textContent = 'כל המשחקים';
      document.getElementById('nav-games').classList.add('active');
      renderAllGames();
      break;

    case 'trophies':
      document.getElementById('screen-trophies').classList.add('active');
      headerTitle.textContent = 'הישגים ורמות';
      document.getElementById('nav-trophies').classList.add('active');
      renderTrophies();
      break;

    case 'subject':
      document.getElementById('screen-subject').classList.add('active');
      headerTitle.textContent = getData()[currentSubject].name;
      { const navEl = document.getElementById(`nav-${currentSubject}`);
        if (navEl) navEl.classList.add('active'); }
      updateSubjectFeatures();
      break;

    case 'lessons':
      document.getElementById('screen-lessons').classList.add('active');
      headerTitle.textContent = 'שיעורים';
      renderLessons();
      break;

    case 'lesson-detail':
      document.getElementById('screen-lesson-detail').classList.add('active');
      headerTitle.textContent = 'שיעור';
      break;

    case 'quiz':
      document.getElementById('screen-quiz').classList.add('active');
      headerTitle.textContent = 'חידון';
      displayGameRecord(getGameRecordId('quiz'), 'screen-quiz');
      startQuiz();
      break;

    case 'balloon-pop':
      document.getElementById('screen-balloon-pop').classList.add('active');
      headerTitle.textContent = 'פיצוץ בלונים';
      displayGameRecord(getGameRecordId('balloon-pop'), 'screen-balloon-pop');
      startBalloonPop();
      break;

    case 'games':
      document.getElementById('screen-games').classList.add('active');
      headerTitle.textContent = 'משחקים';
      // Update race button for current subject
      updateRaceButton();
      // Hide Word Scramble in Math and English
      const scrambleBtn = document.getElementById('game-scramble-btn');
      if (scrambleBtn) scrambleBtn.style.display = (currentSubject === 'math' || currentSubject === 'english') ? 'none' : '';
      // Hide Speed Math in non-math subjects
      const speedMathBtn = document.getElementById('game-speed-math-btn');
      if (speedMathBtn) speedMathBtn.style.display = currentSubject === 'math' ? '' : 'none';
      const hangmanBtn = document.getElementById('game-hangman-btn');
      if (hangmanBtn) hangmanBtn.style.display = currentSubject === 'math' ? 'none' : '';
      // Games are shown only when the current grade has content for them
      // (grade 3 has no spelling list, word problems, or fill-blank sources for English/Math).
      const gd = getData();
      const has = arr => Array.isArray(arr) && arr.length > 0;
      // Spelling Bee: English only
      const spellingBtn = document.getElementById('game-spelling-btn');
      if (spellingBtn) spellingBtn.style.display = (currentSubject === 'english' && hasSpellingWords(gd)) ? '' : 'none';
      // Word Problems: math only
      const wpBtn = document.getElementById('game-word-problems-btn');
      if (wpBtn) wpBtn.style.display = (currentSubject === 'math' && has(gd.mathWordProblems)) ? '' : 'none';
      // Fill in the blank: needs a source for the current subject
      const fillBtn = document.getElementById('game-fill-blank-btn');
      if (fillBtn) fillBtn.style.display = has(getFillBlankSource(currentSubject)) ? '' : 'none';
      // New games
      const patBtn = document.getElementById('game-patterns-btn');
      if (patBtn) patBtn.style.display = currentSubject === 'math' ? '' : 'none';
      const sentBtn = document.getElementById('game-sentence-btn');
      if (sentBtn) sentBtn.style.display = currentSubject !== 'math' && sentenceSource(currentSubject).length >= 4 ? '' : 'none';
      break;

    case 'game-hangman':
      document.getElementById('screen-game-hangman').classList.add('active');
      headerTitle.textContent = 'תלייה';
      displayGameRecord(getGameRecordId('game-hangman'), 'screen-game-hangman');
      startHangman();
      break;

    case 'game-memory':
      document.getElementById('screen-game-memory').classList.add('active');
      headerTitle.textContent = 'זיכרון';
      displayGameRecord(getGameRecordId('game-memory'), 'screen-game-memory');
      startMemory();
      break;

    case 'game-race':
      document.getElementById('screen-game-race').classList.add('active');
      headerTitle.textContent = getRaceTitle();
      displayGameRecord(getGameRecordId('game-race'), 'screen-game-race');
      initRace();
      break;

    case 'game-scramble':
      document.getElementById('screen-game-scramble').classList.add('active');
      headerTitle.textContent = 'ערבוב מילים';
      displayGameRecord(getGameRecordId('game-scramble'), 'screen-game-scramble');
      startScramble();
      break;

    case 'game-speed-math':
      document.getElementById('screen-game-speed-math').classList.add('active');
      headerTitle.textContent = 'מתמטיקה מהירה';
      displayGameRecord(getGameRecordId('game-speed-math'), 'screen-game-speed-math');
      initSpeedMath();
      break;

    case 'game-fill-blank':
      document.getElementById('screen-game-fill-blank').classList.add('active');
      headerTitle.textContent = 'השלם את החסר';
      displayGameRecord(getGameRecordId('game-fill-blank'), 'screen-game-fill-blank');
      startFillBlank();
      break;

    case 'game-true-false':
      document.getElementById('screen-game-true-false').classList.add('active');
      headerTitle.textContent = 'נכון או לא';
      displayGameRecord(getGameRecordId('game-true-false'), 'screen-game-true-false');
      startTrueFalse();
      break;

    case 'game-word-problems':
      document.getElementById('screen-game-word-problems').classList.add('active');
      headerTitle.textContent = 'בעיות חשבון';
      displayGameRecord('word-problems-math', 'screen-game-word-problems');
      startWordProblems();
      break;

    case 'reading-comp':
      document.getElementById('screen-reading-comp').classList.add('active');
      headerTitle.textContent = 'הבנת הנקרא';
      renderReadingCompPassages();
      break;

    case 'reading-passage':
      document.getElementById('screen-reading-passage').classList.add('active');
      headerTitle.textContent = 'הבנת הנקרא';
      break;

    case 'game-match-drag':
      document.getElementById('screen-game-match-drag').classList.add('active');
      headerTitle.textContent = 'התאמה';
      displayGameRecord(getGameRecordId('game-match-drag'), 'screen-game-match-drag');
      startMatchDrag();
      break;

    case 'game-spelling':
      document.getElementById('screen-game-spelling').classList.add('active');
      headerTitle.textContent = 'איות';
      displayGameRecord(getGameRecordId('game-spelling'), 'screen-game-spelling');
      startSpelling();
      break;

    case 'class':
      document.getElementById('screen-class').classList.add('active');
      headerTitle.textContent = 'תחרות כיתתית';
      ClassRoom.showHub();
      break;

    case 'class-create':
      document.getElementById('screen-class-create').classList.add('active');
      headerTitle.textContent = 'כיתה חדשה';
      ClassRoom.showCreate();
      break;

    case 'class-admin':
      document.getElementById('screen-class-admin').classList.add('active');
      headerTitle.textContent = 'ניהול כיתה';
      ClassRoom.showAdmin();
      break;

    case 'class-race':
      document.getElementById('screen-class-race').classList.add('active');
      headerTitle.textContent = 'מרוץ חשבון';
      ClassRoom.showRace();
      break;

    case 'daily-challenge':
      document.getElementById('screen-daily-challenge').classList.add('active');
      headerTitle.textContent = 'אתגר יומי';
      startDailyChallenge();
      break;

    case 'dictation':
      document.getElementById('screen-dictation').classList.add('active');
      headerTitle.textContent = 'הכתבה באנגלית';
      // General dictation is only available for grade 6
      const btnGeneralDictation = document.getElementById('btn-general-dictation');
      if (btnGeneralDictation) {
        btnGeneralDictation.style.display = normalizeGrade(profile?.grade) === 6 ? '' : 'none';
      }
      // Grade 6 dictation section only visible for grade 6
      const btnGrade6Dictation = document.getElementById('btn-grade6-dictation');
      if (btnGrade6Dictation) {
        btnGrade6Dictation.style.display = normalizeGrade(profile?.grade) === 6 ? '' : 'none';
      }
      break;

    case 'dictation-general':
      document.getElementById('screen-dictation-general').classList.add('active');
      headerTitle.textContent = 'הכתבה כללי';
      showDictationMenu();
      break;

    case 'dictation-typing':
      document.getElementById('screen-dictation-typing').classList.add('active');
      headerTitle.textContent = 'הכתבה';
      startDictation();
      break;

    // Shows the dictation screen for a session that was already prepared
    // (test-prep / general dictation) — does not start a new one.
    case 'dictation-session':
      document.getElementById('screen-dictation-typing').classList.add('active');
      headerTitle.textContent = 'הכתבה';
      break;

    // Word match round already prepared by startGeneralWordMatch()
    case 'word-match-session':
      document.getElementById('screen-word-match').classList.add('active');
      headerTitle.textContent = 'חבר מילים';
      break;

    // Grade 6 word match: state prepared by startGrade6WordMatch()
    case 'grade6-word-match':
      document.getElementById('screen-word-match').classList.add('active');
      headerTitle.textContent = 'הכתבה לכיתה ו׳ - התאמה';
      break;

    case 'grade6-dictation':
      document.getElementById('screen-grade6-dictation').classList.add('active');
      headerTitle.textContent = 'הכתבה לכיתה ו׳';
      break;

    case 'grade6-dict-write':
      document.getElementById('screen-grade6-dict-write').classList.add('active');
      headerTitle.textContent = 'הכתבה - שמיעה';
      startGrade6DictWrite();
      break;

    case 'grade6-dict-complete':
      document.getElementById('screen-grade6-dict-complete').classList.add('active');
      headerTitle.textContent = 'השלם את המילה';
      startGrade6DictComplete();
      break;

    case 'word-match':
      document.getElementById('screen-word-match').classList.add('active');
      headerTitle.textContent = 'חבר מילים';
      startWordMatch();
      break;

    case 'big-exam':
      document.getElementById('screen-big-exam').classList.add('active');
      headerTitle.textContent = 'הכנה למבחן הגדול';
      break;

    case 'big-exam-grammar':
      document.getElementById('screen-big-exam-grammar').classList.add('active');
      headerTitle.textContent = 'Grammar';
      startBigExamGrammar();
      break;

    case 'big-exam-reading':
      document.getElementById('screen-big-exam-reading').classList.add('active');
      headerTitle.textContent = 'Reading';
      startBigExamReading();
      break;

    case 'big-exam-writing':
      document.getElementById('screen-big-exam-writing').classList.add('active');
      headerTitle.textContent = 'Writing';
      startBigExamWriting();
      break;

    case 'big-exam-vocab':
      document.getElementById('screen-big-exam-vocab').classList.add('active');
      headerTitle.textContent = 'Vocabulary';
      startBigExamVocab();
      break;

    case 'math-big-exam':
      document.getElementById('screen-math-big-exam').classList.add('active');
      headerTitle.textContent = 'הכנה למבחן הגדול - מתמטיקה';
      break;

    case 'math-big-natural':
      document.getElementById('screen-math-big-natural').classList.add('active');
      headerTitle.textContent = 'מספרים טבעיים';
      startMathBigNatural();
      break;

    case 'math-big-fractions':
      document.getElementById('screen-math-big-fractions').classList.add('active');
      headerTitle.textContent = 'שברים פשוטים';
      startMathBigFractions();
      break;

    case 'math-big-decimals':
      document.getElementById('screen-math-big-decimals').classList.add('active');
      headerTitle.textContent = 'מספרים עשרוניים';
      startMathBigDecimals();
      break;

    case 'math-big-geometry':
      document.getElementById('screen-math-big-geometry').classList.add('active');
      headerTitle.textContent = 'גאומטריה';
      startMathBigGeometry();
      break;

    case 'exam-review':
      document.getElementById('screen-exam-review').classList.add('active');
      headerTitle.textContent = 'חזרה למבחן';
      renderExamReviewMenu();
      break;

    case 'root-hub':
      document.getElementById('screen-root-hub').classList.add('active');
      headerTitle.textContent = 'הכתבה לפי שורש';
      renderRootHub();
      break;

    case 'root-learn':
      document.getElementById('screen-root-learn').classList.add('active');
      headerTitle.textContent = 'לומדים את המילים';
      renderRootLearn();
      break;

    case 'root-paper':
      document.getElementById('screen-root-paper').classList.add('active');
      headerTitle.textContent = 'הכתבה על דף';
      renderRootPaper(true);
      break;

    case 'root-play':
      document.getElementById('screen-root-play').classList.add('active');
      headerTitle.textContent = 'הכתבה לפי שורש';
      beginRoot();
      break;

    case 'exam-review-play':
      document.getElementById('screen-exam-review-play').classList.add('active');
      headerTitle.textContent = 'חזרה למבחן';
      beginExamReview();
      break;

    case 'geometry-quiz':
      document.getElementById('screen-geometry-quiz').classList.add('active');
      headerTitle.textContent = 'גאומטריה';
      startGeometryQuiz();
      break;

    case 'multiplication-quiz':
      document.getElementById('screen-multiplication-quiz').classList.add('active');
      headerTitle.textContent = 'לוח הכפל';
      startMultiplicationQuiz();
      break;

    case 'et-all-tests':
      document.getElementById('screen-et-all-tests').classList.add('active');
      headerTitle.textContent = 'English Tests';
      { const sub = document.getElementById('et-all-tests-subtitle');
        if (sub) sub.textContent = 'Grade 6  |  Choose a test to practise'; }
      break;

    case 'english-test-0626':
    case 'english-test-1':
      etCurrentTestId = 1; etMenuRoute = 'english-test-0626';
      document.getElementById('screen-english-test-0626').classList.add('active');
      headerTitle.textContent = 'English Test – June 2026';
      updateETMenu();
      break;

    case 'english-test-2':
      etCurrentTestId = 2; etMenuRoute = 'english-test-2';
      document.getElementById('screen-english-test-0626').classList.add('active');
      headerTitle.textContent = 'English Test – July 2026';
      updateETMenu();
      break;

    case 'english-test-3':
      etCurrentTestId = 3; etMenuRoute = 'english-test-3';
      document.getElementById('screen-english-test-0626').classList.add('active');
      headerTitle.textContent = 'English Test – August 2026';
      updateETMenu();
      break;

    case 'english-test-4':
      etCurrentTestId = 4; etMenuRoute = 'english-test-4';
      document.getElementById('screen-english-test-0626').classList.add('active');
      headerTitle.textContent = 'English Test – September 2026';
      updateETMenu();
      break;

    case 'english-test-5':
      etCurrentTestId = 5; etMenuRoute = 'english-test-5';
      document.getElementById('screen-english-test-0626').classList.add('active');
      headerTitle.textContent = 'English Test – October 2026';
      updateETMenu();
      break;

    case 'english-test-6':
      etCurrentTestId = 6; etMenuRoute = 'english-test-6';
      document.getElementById('screen-english-test-0626').classList.add('active');
      headerTitle.textContent = 'English Test – November 2026';
      updateETMenu();
      break;

    case 'et-time':
      document.getElementById('screen-et-time').classList.add('active');
      headerTitle.textContent = 'Part A – Telling Time';
      startETPart('time');
      break;

    case 'et-pronouns':
      document.getElementById('screen-et-pronouns').classList.add('active');
      headerTitle.textContent = 'Part B – Possessive Pronouns';
      startETPart('pronouns');
      break;

    case 'et-grammar':
      document.getElementById('screen-et-grammar').classList.add('active');
      headerTitle.textContent = 'Part C – Grammar & Writing';
      startETPart('grammar');
      break;

    case 'et-prepositions':
      document.getElementById('screen-et-prepositions').classList.add('active');
      headerTitle.textContent = 'Part D – Prepositions';
      startETPart('prepositions');
      break;

    case 'et-reading':
      document.getElementById('screen-et-reading').classList.add('active');
      headerTitle.textContent = 'Part E – Reading';
      startETReading();
      break;

    case 'achievements':
      document.getElementById('screen-achievements').classList.add('active');
      headerTitle.textContent = 'הישגים';
      renderAchievements();
      break;

    case 'profile':
      document.getElementById('screen-profile').classList.add('active');
      headerTitle.textContent = 'הפרופיל שלי';
      document.getElementById('nav-profile').classList.add('active');
      renderProfileScreen();
      break;

    case 'progress':
      document.getElementById('screen-progress').classList.add('active');
      headerTitle.textContent = 'ההתקדמות שלי';
      renderProgress();
      break;

    case 'settings':
      document.getElementById('screen-settings').classList.add('active');
      headerTitle.textContent = 'הגדרות';
      renderSettings();
      break;

    case 'admin-login':
      document.getElementById('screen-admin-login').classList.add('active');
      headerTitle.textContent = 'כניסת מנהל';
      break;

    case 'admin-dashboard':
      document.getElementById('screen-admin-dashboard').classList.add('active');
      headerTitle.textContent = 'לוח ניהול';
      break;

    case 'admin-analytics':
      document.getElementById('screen-admin-analytics').classList.add('active');
      headerTitle.textContent = 'דשבורד משתמשים';
      loadAnalytics();
      break;

    case 'admin-dictation':
      document.getElementById('screen-admin-dictation').classList.add('active');
      headerTitle.textContent = 'ניהול הכתבות';
      loadWeekWords();
      break;

    case 'admin-grade6-dictation':
      document.getElementById('screen-admin-grade6-dictation').classList.add('active');
      headerTitle.textContent = 'ניהול הכתבה לכיתה ו׳';
      loadGrade6DictationWords();
      break;

    case 'admin-lessons':
      document.getElementById('screen-admin-lessons').classList.add('active');
      headerTitle.textContent = 'ניהול שיעורים';
      break;

    case 'admin-quiz':
      document.getElementById('screen-admin-quiz').classList.add('active');
      headerTitle.textContent = 'ניהול חידונים';
      renderAdminImportReview();
      break;

    case 'admin-audio':
      // admin only: Studio settings change this device's sounds for every profile
      if (!(window.brainxAdmin && window.brainxAdmin.isSignedIn())) { navigate('admin-login'); return; }
      document.getElementById('screen-admin-audio').classList.add('active');
      headerTitle.textContent = 'סטודיו סאונד';
      renderAudioStudio();
      break;
  }

  document.getElementById('main-content').scrollTop = 0;

  // every game gets the same "game start" sound (AudioManager): GAME_REGISTRY + game routes outside it
  if (screenChanged && ((typeof findGame === 'function' && findGame(screen)) || EXTRA_GAME_ROUTES.has(screen))) {
    T.after(() => playSound('gameStart'), 120);
  }
  if (typeof findGame === 'function' && findGame(screen)) rememberLastGame(screen, currentSubject);
}

function goBack() {
  stopSpeech();
  if (raceState.timer) { clearInterval(raceState.timer); raceState.timer = null; }

  // Use browser history for back navigation
  if (screenHistory.length > 0) {
    isNavigatingBack = true;
    history.back();
  } else {
    navigate('home');
  }
}

// Handle browser back button
window.addEventListener('popstate', (event) => {
  stopSpeech();
  if (raceState.timer) { clearInterval(raceState.timer); raceState.timer = null; }
  
  if (screenHistory.length > 0) {
    const prev = screenHistory.pop();
    currentScreen = prev.screen;
    currentSubject = prev.subject || currentSubject;
    const tempHistory = [...screenHistory];
    navigate(prev.screen, prev.subject || currentSubject, true);
    screenHistory = tempHistory;
  } else if (currentScreen !== 'home') {
    navigate('home', undefined, true);
  }
  // At Home there is nothing to go back to: let the browser/OS handle it (exits the app).
  isNavigatingBack = false;
});

// ===== SUBJECT FEATURES =====
function updateSubjectFeatures() {
  const grid = document.getElementById('subject-features');
  let html = `
    <button class="feature-card lessons-card" onclick="navigate('lessons')">
      <div class="feature-icon">📝</div>
      <div class="feature-name">שיעורים</div>
      <div class="feature-desc">חומר לימוד</div>
    </button>
    <button class="feature-card quiz-card" onclick="navigate('quiz')">
      <div class="feature-icon">❓</div>
      <div class="feature-name">חידון</div>
      <div class="feature-desc">בחן את עצמך</div>
    </button>
    <button class="feature-card games-card" onclick="navigate('games')">
      <div class="feature-icon">🎮</div>
      <div class="feature-name">משחקים</div>
      <div class="feature-desc">למד בכיף!</div>
    </button>`;

  if (currentSubject === 'math') {
    const grade = normalizeGrade(profile?.grade);
    if (grade === 6) {
      html += `
      <button class="feature-card" onclick="navigate('geometry-quiz')" data-tone="green">
        <div class="feature-icon">📐</div>
        <div class="feature-name">גאומטריה</div>
        <div class="feature-desc">צורות, זוויות ומרובעים</div>
      </button>`;
      html += `
      <button class="feature-card big-exam-card" style="grid-column: 1 / -1; padding: 32px 16px" onclick="navigate('math-big-exam')" data-tone="amber">
        <div class="feature-icon" style="font-size:2.5rem">🏆</div>
        <div class="feature-name" style="font-size:1.3rem; font-weight:800">הכנה למבחן הגדול - מתמטיקה</div>
        <div class="feature-desc" style="font-size:0.95rem">מספרים, שברים, עשרוניים וגאומטריה</div>
      </button>`;
    }
    if (grade === 3) {
      html += `
      <button class="feature-card" onclick="navigate('multiplication-quiz')" data-tone="amber">
        <div class="feature-icon">✖️</div>
        <div class="feature-name">לוח הכפל וחילוק</div>
        <div class="feature-desc">תרגול לוח הכפל 1-12 וחילוק</div>
      </button>`;
    }
  }

  if (currentSubject === 'hebrew' && typeof rootPack === 'function' && rootPack()) {
    const pack = rootPack();
    html += `
    <button class="feature-card rt-feature" style="grid-column: 1 / -1" onclick="navigate('root-hub', 'hebrew')" data-tone="green">
      <div class="feature-icon">🌱</div>
      <div class="feature-name">הכתבה: שורש ${pack.root}</div>
      <div class="feature-desc">${pack.words.length} מילים · 10 משחקים · מבחן דמה</div>
    </button>`;
  }

  if (typeof examReviewExams === 'function' && examReviewExams(currentSubject).length > 0) {
    const n = examReviewExams(currentSubject).length;
    html += `
    <button class="feature-card er-feature" style="grid-column: 1 / -1" onclick="navigate('exam-review')" data-tone="rose">
      <div class="feature-icon">📝</div>
      <div class="feature-name">חזרה למבחן</div>
      <div class="feature-desc">${n} מבחנים לדוגמה · לפי חלקים או מבחן מלא</div>
    </button>`;
  }

  if (currentSubject === 'hebrew' && (getData().readingComprehension || []).length > 0) {
    html += `
    <button class="feature-card" onclick="navigate('reading-comp')" data-tone="green">
      <div class="feature-icon">📖</div>
      <div class="feature-name">הבנת הנקרא</div>
      <div class="feature-desc">קרא וענה על שאלות</div>
    </button>`;
  }

  if (currentSubject === 'english') {
    html += `
    <button class="feature-card" onclick="navigate('dictation')" data-tone="orange">
      <div class="feature-icon">📝</div>
      <div class="feature-name">הכתבה באנגלית</div>
      <div class="feature-desc">${normalizeGrade(profile?.grade) === 6 ? 'הכנה למבחן והכתבה כללי' : 'הכנה למבחן'}</div>
    </button>`;

    const grade = normalizeGrade(profile?.grade);
    if (grade === 6) {
      html += `
      <button class="feature-card" onclick="navigate('grade6-dictation')" data-tone="purple">
        <div class="feature-icon">🎓</div>
        <div class="feature-name">הכתבה לכיתה ו׳</div>
        <div class="feature-desc">מילות השבוע - שמיעה, השלמה והתאמה</div>
      </button>`;
    }
    if (grade === 6) {
      html += `
      <button class="feature-card" style="grid-column: 1 / -1; padding: 28px 16px" onclick="navigate('et-all-tests')" data-tone="blue">
        <div class="feature-icon" style="font-size:2.5rem">📋</div>
        <div class="feature-name" style="font-size:1.2rem; font-weight:800; color:#0d47a1">English Tests – 2026</div>
        <div class="feature-desc" style="font-size:0.88rem; color:#1565c0">6 Tests &bull; ⏰ Time &bull; 🔤 Pronouns &bull; ✏️ Grammar &bull; 📍 Prepositions &bull; 📖 Reading</div>
      </button>`;
      html += `
      <button class="feature-card big-exam-card" style="grid-column: 1 / -1; padding: 32px 16px" onclick="navigate('big-exam')" data-tone="amber">
        <div class="feature-icon" style="font-size:2.5rem">🏆</div>
        <div class="feature-name" style="font-size:1.3rem; font-weight:800">הכנה למבחן הגדול</div>
        <div class="feature-desc" style="font-size:0.95rem">התכונן למבחן באנגלית</div>
      </button>`;
    }
  }

  grid.innerHTML = html;
}

// ===== HOME PROGRESS =====
function updateHomeProgress() {
  ['hebrew', 'english', 'math'].forEach(subj => {
    const el = document.getElementById(`progress-${subj}`);
    if (!el) return;
    const p = progress[subj];
    const totalLessons = getData()[subj].lessons.length;
    const readLessons = p.lessonsRead.length;
    if (readLessons > 0 || p.quizAttempts > 0) {
      el.textContent = `⭐ ${p.quizBest}% | 📝 ${readLessons}/${totalLessons}`;
    } else {
      el.textContent = '✨ התחל ללמוד!';
    }
  });
}

function updateHomeBadges() {
  const row = document.getElementById('home-badges');
  if (!row) return;
  const unlocked = progress.unlockedAchievements || [];
  if (unlocked.length === 0) {
    row.innerHTML = '<span style="color:#999;font-size:14px;">עדיין אין הישגים — המשך ללמוד!</span>';
    return;
  }
  const badges = APP_DATA.achievements.filter(a => unlocked.includes(a.id));
  row.innerHTML = badges.slice(0, 8).map(a => `<span class="badge-mini" title="${a.name}">${a.icon}</span>`).join('');
  if (badges.length > 8) row.innerHTML += `<span class="badge-mini" dir="ltr">+${badges.length - 8}</span>`;
}

function updateHomeGrade6DictationCard() {
  const card = document.getElementById('home-grade6-dictation-card');
  if (!card) return;
  card.style.display = normalizeGrade(profile?.grade) === 6 ? '' : 'none';
}

// Grade 6 "מדעים — חזרה למבחן": a standalone home-screen entry (like the dictation card above) rather
// than a full subject tab — science isn't one of the app's three subjects (ALL_SUBJECTS), it only has
// exam-review content. Shown only while that content exists, so removing it later hides the card too.
function updateHomeScienceCard() {
  const card = document.getElementById('home-science-card');
  if (!card) return;
  const show = normalizeGrade(profile?.grade) === 6 && typeof examReviewExams === 'function' && examReviewExams('science').length > 0;
  card.style.display = show ? '' : 'none';
}

// ===== LESSONS =====
function renderLessons() {
  const container = document.getElementById('lessons-list');
  const lessons = getData()[currentSubject].lessons;
  const readList = progress[currentSubject].lessonsRead;

  container.innerHTML = lessons.map((lesson, i) => {
    const isRead = readList.includes(lesson.id);
    return `
      <button class="lesson-item" onclick="openLesson(${i})">
        <div class="lesson-num" style="${isRead ? 'background:#48bb78' : ''}">${isRead ? '✓' : i + 1}</div>
        <div>
          <div class="lesson-title">${lesson.title}</div>
          <div class="lesson-preview">${lesson.preview}</div>
        </div>
      </button>`;
  }).join('');
}

function openLesson(index) {
  const lesson = getData()[currentSubject].lessons[index];
  document.getElementById('lesson-content').innerHTML = lesson.content;

  if (!progress[currentSubject].lessonsRead.includes(lesson.id)) {
    progress[currentSubject].lessonsRead.push(lesson.id);
    progress.stars += 2;
    saveProgress(progress);
    checkAchievements();
  }

  navigate('lesson-detail');
}

// ===== QUIZ =====
function generateMathQuestions(grade, count = 10) {
  const questions = [];
  
  if (grade === 3) {
    // Grade 3: addition/subtraction up to 100 plus multiplication.
    const maxNum = 100;
    for (let i = 0; i < count; i++) {
      const type = Math.floor(Math.random() * 5);
      let q;
      
      if (type === 0) {
        // Addition
        const a = Math.floor(Math.random() * (maxNum / 2)) + 1;
        const b = Math.floor(Math.random() * (maxNum - a)) + 1;
        const answer = a + b;
        const options = generateOptions(answer, 1, maxNum);
        q = { question: `${a} + ${b} = ?`, options, correct: options.indexOf(answer.toString()) };
      } else if (type === 1) {
        // Subtraction
        const a = Math.floor(Math.random() * (maxNum - 10)) + 10;
        const b = Math.floor(Math.random() * a) + 1;
        const answer = a - b;
        const options = generateOptions(answer, 0, maxNum);
        q = { question: `${a} - ${b} = ?`, options, correct: options.indexOf(answer.toString()) };
      } else if (type === 4) {
        // Grade 3 only: multiplication tables 1-12
        const a = Math.floor(Math.random() * 12) + 1;
        const b = Math.floor(Math.random() * 12) + 1;
        const answer = a * b;
        const options = generateOptions(answer, 1, 144);
        q = { question: `${a} × ${b} = ?`, options, correct: options.indexOf(answer.toString()) };
      } else if (type === 2) {
        // Shape corners
        const shapes = [
          { name: 'עיגול', corners: 0 },
          { name: 'משולש', corners: 3 },
          { name: 'ריבוע', corners: 4 },
          { name: 'מלבן', corners: 4 }
        ];
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        const options = generateOptions(shape.corners, 0, 6);
        q = { question: `כמה פינות יש ל${shape.name}?`, options, correct: options.indexOf(shape.corners.toString()) };
      } else {
        // Counting by 2s, 5s, 10s
        const skip = [2, 5, 10][Math.floor(Math.random() * 3)];
        const start = skip * Math.floor(Math.random() * 5);
        const answer = start + skip;
        const options = generateOptions(answer, 0, 50);
        q = { question: `מה המספר הבא? ${start}, ${answer}, ...`, options, correct: options.indexOf((answer + skip).toString()) };
        q.question = `מה המספר הבא אחרי ${start} כשסופרים ב-${skip}?`;
        const nextAnswer = start + skip;
        q.options = generateOptions(nextAnswer, 0, 60);
        q.correct = q.options.indexOf(nextAnswer.toString());
      }
      questions.push(q);
    }
  } else {
    // Grade 6: Multiplication, division, fractions, percentages
    for (let i = 0; i < count; i++) {
      const type = Math.floor(Math.random() * 6);
      let q;
      
      if (type === 0) {
        // Multiplication
        const a = Math.floor(Math.random() * 9) + 2;
        const b = Math.floor(Math.random() * 9) + 2;
        const answer = a * b;
        const options = generateOptions(answer, 10, 100);
        q = { question: `${a} × ${b} = ?`, options, correct: options.indexOf(answer.toString()) };
      } else if (type === 1) {
        // Division
        const b = Math.floor(Math.random() * 9) + 2;
        const answer = Math.floor(Math.random() * 10) + 2;
        const a = b * answer;
        const options = generateOptions(answer, 1, 20);
        q = { question: `${a} ÷ ${b} = ?`, options, correct: options.indexOf(answer.toString()) };
      } else if (type === 2) {
        // Fractions to decimals
        const fracs = [
          { frac: '½', dec: '0.5' }, { frac: '¼', dec: '0.25' }, { frac: '¾', dec: '0.75' },
          { frac: '⅓', dec: '0.33' }, { frac: '⅔', dec: '0.67' }, { frac: '⅕', dec: '0.2' }
        ];
        const f = fracs[Math.floor(Math.random() * fracs.length)];
        const options = fracs.map(x => x.dec).sort(() => Math.random() - 0.5).slice(0, 4);
        if (!options.includes(f.dec)) options[0] = f.dec;
        options.sort(() => Math.random() - 0.5);
        q = { question: `מה הערך העשרוני של ${f.frac}?`, options, correct: options.indexOf(f.dec) };
      } else if (type === 3) {
        // Percentages
        const percs = [
          { perc: '50%', val: '½' }, { perc: '25%', val: '¼' }, { perc: '75%', val: '¾' },
          { perc: '10%', val: '0.1' }, { perc: '20%', val: '⅕' }
        ];
        const p = percs[Math.floor(Math.random() * percs.length)];
        const options = [p.val, '⅓', '⅔', '0.5'].sort(() => Math.random() - 0.5);
        q = { question: `מה השבר המתאים ל-${p.perc}?`, options, correct: options.indexOf(p.val) };
      } else if (type === 4) {
        // Area of square/rectangle
        const side = Math.floor(Math.random() * 8) + 3;
        const answer = side * side;
        const options = generateOptions(answer, 10, 100);
        q = { question: `מה שטח ריבוע עם צלע ${side}?`, options, correct: options.indexOf(answer.toString()) };
      } else {
        // Perimeter
        const side = Math.floor(Math.random() * 8) + 3;
        const answer = side * 4;
        const options = generateOptions(answer, 10, 60);
        q = { question: `מה היקף ריבוע עם צלע ${side}?`, options, correct: options.indexOf(answer.toString()) };
      }
      questions.push(q);
    }
  }
  
  return questions;
}

function generateOptions(correct, min, max) {
  const options = [correct.toString()];
  while (options.length < 4) {
    let opt = Math.floor(Math.random() * (max - min + 1)) + min;
    if (!options.includes(opt.toString()) && opt !== correct) {
      options.push(opt.toString());
    }
  }
  // Shuffle options
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

function startQuiz() {
  let questions;
  
  if (currentSubject === 'math') {
    // Mix the curriculum question bank (built-in + published imports: word problems, geometry,
    // fractions…) with a few freshly generated arithmetic drills, so every quiz is different.
    const bank = [...(getData().math.quiz || [])].filter(q => q && Array.isArray(q.options) && q.options.length >= 2);
    shuffle(bank);
    const fromBank = bank.slice(0, 7);
    questions = [...fromBank, ...generateMathQuestions(normalizeGrade(profile?.grade), 10 - fromBank.length)];
    shuffle(questions);
  } else {
    // Use predefined questions for Hebrew/English
    questions = [...getData()[currentSubject].quiz];
    shuffle(questions);
  }

  quizState = { questions, current: 0, score: 0, answered: false };

  document.getElementById('quiz-container').classList.remove('hidden');
  document.getElementById('quiz-results').classList.add('hidden');
  renderQuestion();
}

function renderQuestion() {
  const q = quizState.questions[quizState.current];
  const total = quizState.questions.length;
  const current = quizState.current + 1;

  document.getElementById('quiz-progress-fill').style.width = `${(current / total) * 100}%`;
  document.getElementById('quiz-counter').textContent = `שאלה ${current} מתוך ${total}`;
  
  const questionEl = document.getElementById('quiz-question');
  questionEl.textContent = q.question;
  // Direction follows the text: Hebrew word problems RTL, English and pure math LTR
  questionEl.dir = textDir(q.question, currentSubject === 'math' ? 'ltr' : 'rtl');

  document.getElementById('quiz-options').innerHTML = q.options.map((opt, i) =>
    `<button class="quiz-option" dir="auto" onclick="selectAnswer(${i})">${opt}</button>`
  ).join('');

  document.getElementById('quiz-feedback').classList.add('hidden');
  const quizNextBtn = document.getElementById('quiz-next');
  quizNextBtn.classList.add('hidden');
  quizNextBtn.classList.remove('btn-timer-fill');
  quizState.answered = false;
}

function selectAnswer(index) {
  if (quizState.answered) return;
  quizState.answered = true;

  const q = quizState.questions[quizState.current];
  const options = document.querySelectorAll('.quiz-option');

  options.forEach(o => o.classList.add('disabled'));
  options[q.correct].classList.add('correct');

  if (index === q.correct) {
    quizState.score++;
    playSound('correct');
    showPointsPopup(10);
  } else {
    options[index].classList.add('wrong');
    playSound('wrong');
  }

  // Explanation (imported content) — shown after a wrong answer
  const fb = document.getElementById('quiz-feedback');
  const showExplanation = index !== q.correct && q.explanation;
  if (fb && showExplanation) {
    fb.className = 'quiz-feedback wrong';
    fb.dir = textDir(q.explanation);
    fb.textContent = '💡 ' + q.explanation;
  }

  const nextBtn = document.getElementById('quiz-next');
  nextBtn.classList.remove('hidden');
  nextBtn.classList.add('btn-timer-fill');
  AutoAdvance.schedule(showExplanation ? 4500 : 2000, nextQuestion, nextBtn);

  if (quizState.current === quizState.questions.length - 1) {
    nextBtn.textContent = 'סיום ←';
  } else {
    nextBtn.textContent = 'הבא →';
  }
}

function nextQuestion() {
  quizState.current++;
  if (quizState.current >= quizState.questions.length) {
    showQuizResults();
  } else {
    renderQuestion();
  }
}

function showQuizResults() {
  document.getElementById('quiz-container').classList.add('hidden');
  document.getElementById('quiz-results').classList.remove('hidden');

  const score = quizState.score;
  const total = quizState.questions.length;
  const percent = Math.round((score / total) * 100);
  const stars = getStarsRating(percent);

  progress[currentSubject].quizAttempts++;
  if (percent > progress[currentSubject].quizBest) {
    progress[currentSubject].quizBest = percent;
  }
  saveProgress(progress);

  let emoji, title;
  if (percent >= 90) { emoji = '🏆'; title = 'מדהים! מצוין!'; }
  else if (percent >= 70) { emoji = '🌟'; title = 'כל הכבוד! ממש טוב!'; }
  else if (percent >= 50) { emoji = '👍'; title = 'לא רע! המשך להתאמן!'; }
  else { emoji = '💪'; title = 'נסה שוב, אתה יכול!'; }

  document.getElementById('results-emoji').textContent = emoji;
  document.getElementById('results-title').textContent = title;
  document.getElementById('results-score').textContent = `${percent}%`;
  document.getElementById('results-details').innerHTML = `ענית נכון על ${score} מתוך ${total} שאלות<br>${renderStars(starsFor(percent))}`;

  finishGame({ gameId: 'quiz-' + currentSubject, title: 'חידון', correct: score, total,
               score: percent, scoreLabel: 'אחוז הצלחה', replay: startQuiz });
}

function restartQuiz() { startQuiz(); }

// ===== BALLOON POP GAME =====
const BALLOON_COLORS = [
  'linear-gradient(135deg, #ff6b6b, #ee5a5a)',
  'linear-gradient(135deg, #4ecdc4, #44a8a0)',
  'linear-gradient(135deg, #ffe66d, #ffd93d)',
  'linear-gradient(135deg, #95e1d3, #7bc8bb)',
  'linear-gradient(135deg, #ff8fab, #ff6b8a)',
  'linear-gradient(135deg, #a8e6cf, #8dd8b8)',
  'linear-gradient(135deg, #dda0dd, #cc8fcc)',
  'linear-gradient(135deg, #87ceeb, #6bb8d6)'
];

function getBalloonFlashcards() {
  // Check for AI-generated content first
  if (window._aiTempFlashcards) {
    return window._aiTempFlashcards;
  }
  return getData()[currentSubject]?.flashcards || [];
}

function startBalloonPop() {
  const cards = [...getBalloonFlashcards()];
  shuffle(cards);
  const totalQuestions = Math.min(10, cards.length);
  
  balloonPopState = {
    questions: cards.slice(0, totalQuestions),
    current: 0,
    score: 0,
    lives: 3,
    isProcessing: false,
    balloonInterval: null,
    allCards: cards
  };

  document.querySelector('.balloon-game').classList.remove('hidden');
  document.getElementById('balloon-done').classList.add('hidden');
  document.getElementById('balloon-total').textContent = totalQuestions;
  
  renderBalloonQuestion();
}

function renderBalloonQuestion() {
  const s = balloonPopState;
  const arena = document.getElementById('balloon-arena');
  arena.innerHTML = '';
  
  if (s.balloonInterval) {
    clearInterval(s.balloonInterval);
  }
  
  const question = s.questions[s.current];
  document.getElementById('balloon-question').textContent = question.front;
  document.getElementById('balloon-current').textContent = s.current + 1;
  document.getElementById('balloon-score').textContent = s.score;
  document.getElementById('balloon-lives').textContent = '❤️'.repeat(s.lives) + '🖤'.repeat(3 - s.lives);
  
  // Create answer options (correct + 3 wrong)
  const allCards = s.allCards || getBalloonFlashcards();
  const wrongAnswers = allCards
    .filter(c => c.back !== question.back)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map(c => c.back);
  
  const answers = [question.back, ...wrongAnswers];
  shuffle(answers);
  
  s.isProcessing = false;
  
  // Spawn balloons with delay
  let delay = 0;
  answers.forEach((answer, index) => {
    setTimeout(() => {
      if (balloonPopState.current === s.current) {
        spawnBalloon(answer, answer === question.back, index);
      }
    }, delay);
    delay += 500;
  });
}

function spawnBalloon(text, isCorrect, index) {
  const arena = document.getElementById('balloon-arena');
  const balloon = document.createElement('div');
  balloon.className = 'balloon';
  balloon.dataset.correct = isCorrect;
  
  // Random horizontal position
  const leftPos = 10 + (index * 22);
  balloon.style.left = leftPos + '%';
  
  // Random animation duration (4-7 seconds)
  const duration = 4 + Math.random() * 3;
  balloon.style.animationDuration = duration + 's';
  
  const color = BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
  
  balloon.innerHTML = `
    <div class="balloon-body" style="background: ${color}">${text}</div>
    <div class="balloon-string"></div>
  `;
  
  balloon.onclick = () => popBalloon(balloon, isCorrect);
  
  arena.appendChild(balloon);
  
  // Remove balloon when animation ends (missed)
  balloon.addEventListener('animationend', () => {
    if (balloon.parentNode && isCorrect && !balloonPopState.isProcessing) {
      // Missed the correct balloon!
      balloonPopState.lives--;
      updateLives();
      if (balloonPopState.lives <= 0) {
        endBalloonPop();
      } else {
        nextBalloonQuestion();
      }
    }
  });
}

function popBalloon(balloon, isCorrect) {
  if (balloonPopState.isProcessing) return;
  balloonPopState.isProcessing = true;
  
  balloon.classList.add('popped');
  balloon.classList.add(isCorrect ? 'correct' : 'wrong');
  
  if (isCorrect) {
    balloonPopState.score += 10;
    document.getElementById('balloon-score').textContent = balloonPopState.score;
    playSound('correct');
    showPointsPopup(10);
    
    // Pop all remaining balloons
    document.querySelectorAll('.balloon:not(.popped)').forEach(b => {
      b.classList.add('popped');
    });
    
    setTimeout(() => {
      nextBalloonQuestion();
    }, 500);
  } else {
    balloonPopState.lives--;
    updateLives();
    playSound('wrong');
    
    setTimeout(() => {
      if (balloonPopState.lives <= 0) {
        endBalloonPop();
      } else {
        balloonPopState.isProcessing = false;
      }
    }, 300);
  }
}

function updateLives() {
  const lives = balloonPopState.lives;
  document.getElementById('balloon-lives').textContent = '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(3 - Math.max(0, lives));
}

function nextBalloonQuestion() {
  balloonPopState.current++;
  
  if (balloonPopState.current >= balloonPopState.questions.length) {
    endBalloonPop();
  } else {
    renderBalloonQuestion();
  }
}

function endBalloonPop() {
  document.querySelector('.balloon-game').classList.add('hidden');
  document.getElementById('balloon-done').classList.remove('hidden');
  
  // Clear AI temp flashcards
  window._aiTempFlashcards = null;
  
  const s = balloonPopState;
  const correct = Math.floor(s.score / 10);
  const total = s.questions.length;
  
  // Only update progress for regular subjects
  if (progress[currentSubject]) progress[currentSubject].flashcardsCompleted++;
  progress.balloonGames = (progress.balloonGames || 0) + 1;
  saveProgress(progress);
  
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const stars = starsFor(percent);
  
  const title = s.lives > 0 ? '🎉 כל הכבוד!' : '💪 נסה שוב!';
  document.getElementById('balloon-result-title').textContent = title;
  
  document.getElementById('balloon-summary').innerHTML = `
    🎯 ניקוד: ${s.score} נקודות<br>
    ${renderStars(stars)}<br>
    ✅ תשובות נכונות: ${correct} מתוך ${total}
  `;

  finishGame({ gameId: 'balloon-' + currentSubject, title: 'פיצוץ בלונים', correct, total,
               score: s.score, scoreLabel: 'נקודות', replay: startBalloonPop });
}

function restartBalloonPop() { startBalloonPop(); }

// ===== HANGMAN GAME =====
function startHangman() {
  const words = getData().hangman[currentSubject];
  const choice = words[Math.floor(Math.random() * words.length)];
  const isHebrew = currentSubject !== 'english';

  hangmanState = {
    word: choice.word,
    hint: choice.hint,
    guessed: [],
    lives: 6,
    won: false,
    lost: false,
    isHebrew
  };

  document.getElementById('hangman-result').classList.add('hidden');
  renderHangman();
}

function renderHangman() {
  const s = hangmanState;

  // Display word
  const wordDisplay = s.word.split('').map(letter => {
    if (letter === ' ') return '  ';
    return s.guessed.includes(letter.toUpperCase()) || s.guessed.includes(letter) ? letter : '_';
  }).join(' ');

  const wordEl = document.getElementById('hangman-word');
  wordEl.textContent = wordDisplay;
  wordEl.style.direction = s.isHebrew ? 'rtl' : 'ltr';
  document.getElementById('hangman-hint').textContent = '💡 רמז: ' + s.hint;
  document.getElementById('hangman-lives').innerHTML = '❤️'.repeat(s.lives) + '🖤'.repeat(6 - s.lives);

  // Hangman figure (simple ASCII)
  const figures = ['', '😵', '😵\n |', '😵\n/|', '😵\n/|\\', '😵\n/|\\\n/', '😵\n/|\\\n/ \\'];
  const wrongCount = 6 - s.lives;
  document.getElementById('hangman-display').textContent = wrongCount > 0 ? figures[wrongCount] : '😊';

  // Keyboard
  let letters;
  if (s.isHebrew) {
    letters = 'אבגדהוזחטיכלמנסעפצקרשת'.split('');
  } else {
    letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  }

  document.getElementById('hangman-keyboard').innerHTML = letters.map(l => {
    const used = s.guessed.includes(l);
    const inWord = s.word.toUpperCase().includes(l) || s.word.includes(l);
    let cls = 'hangman-key';
    if (used) cls += inWord ? ' correct' : ' wrong';
    return `<button class="${cls}" ${used ? 'disabled' : ''} onclick="guessLetter('${l}')">${l}</button>`;
  }).join('');

  // Check win
  const revealed = s.word.split('').every(letter =>
    letter === ' ' || s.guessed.includes(letter.toUpperCase()) || s.guessed.includes(letter)
  );

  const result = document.getElementById('hangman-result');
  if (revealed && !s.won) {
    s.won = true;
    const mistakes = 6 - s.lives;
    const stars = Math.max(1, 3 - Math.floor(mistakes / 2));
    result.classList.remove('hidden');
    result.innerHTML = `<div class="compact-result">
      <span class="result-emoji">${stars === 3 ? '🏆' : '🎉'}</span>
      <div class="result-text"><strong>ניצחת!</strong> ${s.word}</div>
      <div class="result-stars">${renderStars(stars)}</div>
      <div class="result-btns">
        <button class="btn-sm btn-primary" onclick="startHangman()">🔄 שוב</button>
        <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
      </div>
    </div>`;
    progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
    progress.hangmanWins = (progress.hangmanWins || 0) + 1;
    saveProgress(progress);
    finishGame({ gameId: 'hangman-' + currentSubject, title: 'תלייה', stars,
                 pct: Math.round((s.lives / 6) * 100), summary: `המילה: ${s.word}`,
                 score: s.lives, scoreLabel: 'חיים שנשארו', replay: startHangman });
  } else if (s.lives <= 0 && !s.lost) {
    s.lost = true;
    result.classList.remove('hidden');
    result.innerHTML = `<div class="compact-result">
      <span class="result-emoji">😢</span>
      <div class="result-text">המילה: <strong>${s.word}</strong></div>
      <div class="result-btns">
        <button class="btn-sm btn-primary" onclick="startHangman()">🔄 שוב</button>
        <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
      </div>
    </div>`;
    progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
    saveProgress(progress);
    playSound('wrong');
    finishGame({ title: 'תלייה', stars: 0, pct: 0, summary: `המילה הייתה: ${s.word}`, replay: startHangman });
  }
}

function guessLetter(letter) {
  if (hangmanState.won || hangmanState.lost) return;
  if (hangmanState.guessed.includes(letter)) return;

  hangmanState.guessed.push(letter);
  const inWord = hangmanState.word.toUpperCase().includes(letter) || hangmanState.word.includes(letter);
  if (inWord) {
    playSound('correct');
  } else {
    hangmanState.lives--;
    playSound('wrong');
  }
  renderHangman();
}

// ===== MEMORY GAME =====
function startMemory() {
  const allPairs = [...(getData().memory[currentSubject] || [])];
  // A different random set of up to 10 pairs (20 cards) each round
  const pairs = shuffle(allPairs).slice(0, 10);
  let cards = [];
  pairs.forEach(([a, b], i) => {
    cards.push({ id: i * 2, pairId: i, text: a, flipped: false, matched: false });
    cards.push({ id: i * 2 + 1, pairId: i, text: b, flipped: false, matched: false });
  });
  shuffle(cards);

  memoryState = {
    cards,
    flippedCards: [],
    moves: 0,
    matchedPairs: 0,
    totalPairs: pairs.length,
    locked: false
  };

  document.getElementById('memory-moves').textContent = '0';
  document.getElementById('memory-pairs').textContent = '0';
  document.getElementById('memory-total').textContent = pairs.length;
  document.getElementById('memory-result').classList.add('hidden');
  
  // Set hint based on subject and grade
  const hintEl = document.getElementById('memory-hint');
  const grade = normalizeGrade(profile?.grade);
  if (currentSubject === 'hebrew') {
    hintEl.textContent = '💡 חפש זוגות: יחיד ↔ רבים';
  } else if (currentSubject === 'english') {
    if (grade === 3) {
      hintEl.textContent = '💡 חפש זוגות: מילה ↔ תרגום';
    } else {
      hintEl.textContent = '💡 חפש זוגות: עבר ↔ הווה';
    }
  } else if (currentSubject === 'math') {
    if (grade === 3) {
      hintEl.textContent = '💡 חפש זוגות: תרגיל ↔ תוצאה';
    } else {
      hintEl.textContent = '💡 חפש זוגות: שבר ↔ עשרוני';
    }
  }
  
  renderMemoryGrid();
}

function renderMemoryGrid() {
  const grid = document.getElementById('memory-grid');
  grid.innerHTML = memoryState.cards.map((card, i) => {
    let cls = 'memory-card';
    if (card.flipped || card.matched) cls += ' flipped';
    if (card.matched) cls += ' matched';
    return `<button class="${cls}" onclick="flipMemoryCard(${i})" ${card.matched ? 'disabled' : ''}>
      <span class="memory-card-front">❓</span>
      <span class="memory-card-back">${card.text}</span>
    </button>`;
  }).join('');
}

function flipMemoryCard(index) {
  if (memoryState.locked) return;
  const card = memoryState.cards[index];
  if (card.flipped || card.matched) return;

  card.flipped = true;
  memoryState.flippedCards.push(index);
  renderMemoryGrid();

  if (memoryState.flippedCards.length === 2) {
    memoryState.locked = true;
    memoryState.moves++;
    document.getElementById('memory-moves').textContent = memoryState.moves;

    const [i1, i2] = memoryState.flippedCards;
    const c1 = memoryState.cards[i1];
    const c2 = memoryState.cards[i2];

    if (c1.pairId === c2.pairId) {
      c1.matched = true;
      c2.matched = true;
      memoryState.matchedPairs++;
      document.getElementById('memory-pairs').textContent = memoryState.matchedPairs;
      memoryState.flippedCards = [];
      memoryState.locked = false;
      playSound('correct');
      showPointsPopup(10);
      renderMemoryGrid();

      if (memoryState.matchedPairs === memoryState.totalPairs) {
        T.after(() => {
          const stars = starsFor(memoryState.moves ? (memoryState.totalPairs / memoryState.moves) * 100 : 100);
          const result = document.getElementById('memory-result');
          result.classList.remove('hidden');
          result.innerHTML = `<div class="compact-result">
            <span class="result-emoji">🎉</span>
            <div class="result-text"><strong>מצאת את כל הזוגות!</strong><br>${memoryState.moves} מהלכים</div>
            <div class="result-stars">${renderStars(stars)}</div>
            <div class="result-btns">
              <button class="btn-sm btn-primary" onclick="startMemory()">🔄 שוב</button>
              <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
            </div>
          </div>`;
          progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
          progress.memoryGames = (progress.memoryGames || 0) + 1;
          saveProgress(progress);
          finishGame({ gameId: 'memory-' + currentSubject, title: 'זיכרון',
                       pct: memoryState.moves ? (memoryState.totalPairs / memoryState.moves) * 100 : 100,
                       summary: `מצאת ${memoryState.totalPairs} זוגות ב-${memoryState.moves} מהלכים`,
                       score: 100 - memoryState.moves, scoreLabel: 'ניקוד', replay: startMemory });
        }, 500);
      }
    } else {
      playSound('wrong');
      setTimeout(() => {
        c1.flipped = false;
        c2.flipped = false;
        memoryState.flippedCards = [];
        memoryState.locked = false;
        renderMemoryGrid();
      }, 800);
    }
  }
}

// ===== KNOWLEDGE RACE GAME (Universal for all subjects) =====
function getRaceTitle() {
  const titles = {
    hebrew: 'מרוץ עברית',
    english: 'מרוץ אנגלית', 
    math: 'מרוץ חשבון'
  };
  return titles[currentSubject] || 'מרוץ ידע';
}

function updateRaceButton() {
  const btn = document.getElementById('game-race-btn');
  const iconEl = document.getElementById('game-race-icon');
  const nameEl = document.getElementById('game-race-name');
  
  if (!btn) return;
  
  const config = {
    hebrew: { icon: '📖', name: 'מרוץ עברית', bg: 'linear-gradient(135deg,#fff8e1,#ffecb3)' },
    english: { icon: '🔤', name: 'מרוץ אנגלית', bg: 'linear-gradient(135deg,#e8f5e9,#c8e6c9)' },
    math: { icon: '🔢', name: 'מרוץ חשבון', bg: 'linear-gradient(135deg,#e3f2fd,#bbdefb)' }
  };
  
  const cfg = config[currentSubject] || config.math;
  iconEl.textContent = cfg.icon;
  nameEl.textContent = cfg.name;
  btn.style.background = cfg.bg;
}

function initRace() {
  if (raceState.timer) { clearInterval(raceState.timer); raceState.timer = null; }
  raceState = { score: 0, timeLeft: 30, timer: null, active: false, questions: [], currentQ: null };
  
  // Prepare questions based on subject
  prepareRaceQuestions();
  
  document.getElementById('race-score').textContent = '0';
  document.getElementById('race-timer').textContent = '30';
  document.getElementById('race-question').textContent = 'לחץ "התחל" כדי להתחיל!';
  document.getElementById('race-question').style.direction = 'rtl';
  document.getElementById('race-options').innerHTML = '';
  document.getElementById('race-result').classList.add('hidden');
  document.getElementById('race-start').classList.remove('hidden');
}

function prepareRaceQuestions() {
  if (currentSubject === 'math') {
    // Math questions are generated on the fly
    raceState.questions = [];
    return;
  }
  
  // For Hebrew and English, use quiz questions
  const quizData = getData()[currentSubject].quiz;
  raceState.questions = shuffle([...quizData]);
}

function startRace() {
  if (raceState.timer) clearInterval(raceState.timer);
  raceState.score = 0;
  raceState.timeLeft = 30;
  raceState.active = true;
  raceState.questionIndex = 0;
  
  document.getElementById('race-start').classList.add('hidden');
  document.getElementById('race-result').classList.add('hidden');
  document.getElementById('race-score').textContent = '0';

  generateRaceQuestion();

  raceState.timer = T.every(() => {
    raceState.timeLeft--;
    document.getElementById('race-timer').textContent = raceState.timeLeft;
    AudioManager.tick(raceState.timeLeft);
    if (raceState.timeLeft <= 0) {
      clearInterval(raceState.timer);
      raceState.timer = null;
      raceState.active = false;
      endRace();
    }
  }, 1000);
}

function generateRaceQuestion() {
  if (currentSubject === 'math') {
    generateMathRaceQuestion();
  } else {
    generateSubjectRaceQuestion();
  }
}

function generateMathRaceQuestion() {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a, b, answer;

  switch (op) {
    case '+':
      a = Math.floor(Math.random() * 100) + 10;
      b = Math.floor(Math.random() * 100) + 10;
      answer = a + b;
      break;
    case '-':
      a = Math.floor(Math.random() * 100) + 50;
      b = Math.floor(Math.random() * 50) + 1;
      answer = a - b;
      break;
    case '×':
      a = Math.floor(Math.random() * 12) + 2;
      b = Math.floor(Math.random() * 12) + 2;
      answer = a * b;
      break;
  }

  document.getElementById('race-question').textContent = `${a} ${op} ${b} = ?`;

  let options = [answer];
  while (options.length < 4) {
    const wrong = answer + (Math.floor(Math.random() * 21) - 10);
    if (wrong !== answer && !options.includes(wrong) && wrong >= 0) {
      options.push(wrong);
    }
  }
  shuffle(options);

  raceState.currentQ = { correct: answer, isMath: true };

  document.getElementById('race-options').innerHTML = options.map((opt, idx) =>
    `<button class="quiz-option" onclick="raceAnswer(${idx})" data-value="${opt}">${opt}</button>`
  ).join('');
}

function generateSubjectRaceQuestion() {
  // Get next question or reshuffle if exhausted
  if (raceState.questionIndex >= raceState.questions.length) {
    raceState.questions = shuffle([...getData()[currentSubject].quiz]);
    raceState.questionIndex = 0;
  }
  
  const q = raceState.questions[raceState.questionIndex++];
  
  document.getElementById('race-question').textContent = q.question;
  
  raceState.currentQ = { correct: q.correct, isMath: false };

  document.getElementById('race-options').innerHTML = q.options.map((opt, idx) =>
    `<button class="quiz-option" onclick="raceAnswer(${idx})" data-value="${idx}">${opt}</button>`
  ).join('');
}

function raceAnswer(selectedIdx) {
  if (!raceState.active) return;

  const options = document.querySelectorAll('#race-options .quiz-option');
  const correctIdx = raceState.currentQ.correct;
  const isMath = raceState.currentQ.isMath;
  
  let isCorrect;
  if (isMath) {
    const selectedValue = parseInt(options[selectedIdx].dataset.value);
    isCorrect = selectedValue === raceState.currentQ.correct;
  } else {
    isCorrect = selectedIdx === correctIdx;
  }
  
  if (isCorrect) {
    raceState.score++;
    document.getElementById('race-score').textContent = raceState.score;
    options.forEach((btn, idx) => {
      btn.disabled = true;
      if (isMath) {
        if (parseInt(btn.dataset.value) === raceState.currentQ.correct) btn.classList.add('correct');
      } else {
        if (idx === correctIdx) btn.classList.add('correct');
      }
    });
    playSound('correct');
    showPointsPopup(10);
    setTimeout(() => {
      generateRaceQuestion();
    }, 300);
  } else {
    options.forEach((btn, idx) => {
      btn.disabled = true;
      if (isMath) {
        if (parseInt(btn.dataset.value) === raceState.currentQ.correct) btn.classList.add('correct');
        else if (idx === selectedIdx) btn.classList.add('wrong');
      } else {
        if (idx === correctIdx) btn.classList.add('correct');
        else if (idx === selectedIdx) btn.classList.add('wrong');
      }
    });
    playSound('wrong');
    setTimeout(() => {
      generateRaceQuestion();
    }, 1500);
  }
}

function endRace() {
  const result = document.getElementById('race-result');
  result.classList.remove('hidden');
  document.getElementById('race-options').innerHTML = '';

  const racePct = timedPct('race', raceState.score);
  const starsRating = starsFor(racePct);
  const raceKey = currentSubject + 'race';
  
  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">${raceState.score >= 10 ? '🏆' : raceState.score >= 5 ? '🌟' : '💪'}</span>
    <div class="result-text"><strong>${raceState.score} תשובות נכונות!</strong></div>
    <div class="result-stars">${renderStars(starsRating)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="startRace()">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
    </div>
  </div>`;

  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  if (currentSubject === 'math') {
    progress.mathRaces = (progress.mathRaces || 0) + 1;
  }
  saveProgress(progress);
  finishGame({ gameId: raceKey, title: 'מרוץ ידע', pct: racePct,
               summary: `${raceState.score} תשובות נכונות ב-30 שניות`,
               score: raceState.score, scoreLabel: 'תשובות נכונות', replay: startRace });
}

// ===== WORD SCRAMBLE GAME =====
let scrambleState = { words: [], current: 0, score: 0, answer: '', originalWord: '' };

function startScramble() {
  const data = getData();
  let words = [];
  
  if (currentSubject === 'english') {
    words = data.hangman.english.map(w => ({ word: w.word, hint: w.hint }));
  } else if (currentSubject === 'hebrew') {
    words = data.hangman.hebrew.map(w => ({ word: w.word, hint: w.hint }));
  } else {
    words = data.hangman.math.map(w => ({ word: w.word, hint: w.hint }));
  }
  
  shuffle(words);
  scrambleState = { words: words.slice(0, 10), current: 0, score: 0, answer: '' };
  document.getElementById('scramble-result').classList.add('hidden');
  renderScramble();
}

function renderScramble() {
  const s = scrambleState;
  if (s.current >= s.words.length) {
    endScramble();
    return;
  }
  
  const wordObj = s.words[s.current];
  s.originalWord = wordObj.word;
  const letters = wordObj.word.split('');
  shuffle(letters);
  
  document.getElementById('scramble-current').textContent = s.current + 1;
  document.getElementById('scramble-total').textContent = s.words.length;
  document.getElementById('scramble-score').textContent = s.score;
  document.getElementById('scramble-hint').textContent = '💡 ' + wordObj.hint;
  
  document.getElementById('scramble-letters').innerHTML = letters.map((l, i) => 
    `<button class="scramble-letter" onclick="addScrambleLetter(this, '${l}')">${l}</button>`
  ).join('');
  
  document.getElementById('scramble-answer').innerHTML = '';
  s.answer = '';
}

function addScrambleLetter(btn, letter) {
  btn.classList.add('used');
  btn.disabled = true;
  scrambleState.answer += letter;
  
  const answerEl = document.getElementById('scramble-answer');
  answerEl.innerHTML += `<span class="scramble-answer-letter">${letter}</span>`;
}

function clearScrambleAnswer() {
  scrambleState.answer = '';
  document.getElementById('scramble-answer').innerHTML = '';
  document.querySelectorAll('.scramble-letter').forEach(btn => {
    btn.classList.remove('used');
    btn.disabled = false;
  });
}

function checkScrambleAnswer() {
  const s = scrambleState;
  const correct = s.answer.toUpperCase() === s.originalWord.toUpperCase();
  
  if (correct) {
    s.score += 10;
    playSound('correct');
    showPointsPopup(10);
  } else {
    playSound('wrong');
  }
  
  s.current++;
  setTimeout(renderScramble, 500);
}

function endScramble() {
  const s = scrambleState;
  const stars = starsFor(s.words.length ? s.score / s.words.length * 10 : 0);
  const result = document.getElementById('scramble-result');
  result.classList.remove('hidden');
  
  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">${s.score >= 80 ? '🏆' : s.score >= 50 ? '🌟' : '💪'}</span>
    <div class="result-text"><strong>ניקוד: ${s.score}</strong></div>
    <div class="result-stars">${renderStars(stars)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="startScramble()">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
    </div>
  </div>`;
  
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'scramble-' + currentSubject, title: 'ערבוב מילים', correct: Math.round(s.score / 10), total: s.words.length, score: s.score, scoreLabel: 'נקודות', replay: startScramble });
}

// ===== MATH SPEED CHALLENGE GAME =====
let speedMathState = { timer: null, timeLeft: 60, correct: 0, wrong: 0, currentProblem: null, active: false };

function initSpeedMath() {
  if (speedMathState.timer) clearInterval(speedMathState.timer);
  speedMathState = { timer: null, timeLeft: 60, correct: 0, wrong: 0, currentProblem: null, active: false };
  document.getElementById('speed-math-timer').textContent = '60';
  document.getElementById('speed-math-correct').textContent = '0';
  document.getElementById('speed-math-wrong').textContent = '0';
  document.getElementById('speed-math-problem').textContent = 'לחץ "התחל" כדי להתחיל!';
  document.getElementById('speed-math-problem').style.direction = 'rtl';
  document.getElementById('speed-math-input').value = '';
  document.getElementById('speed-math-input').style.display = 'none';
  document.getElementById('speed-math-submit').style.display = 'none';
  document.getElementById('speed-math-start').style.display = 'block';
  document.getElementById('speed-math-result').classList.add('hidden');
}

function startSpeedMath() {
  speedMathState.active = true;
  speedMathState.timeLeft = 60;
  document.getElementById('speed-math-start').style.display = 'none';
  document.getElementById('speed-math-input').style.display = 'block';
  document.getElementById('speed-math-submit').style.display = 'block';
  
  generateSpeedMathProblem();
  
  speedMathState.timer = T.every(() => {
    speedMathState.timeLeft--;
    document.getElementById('speed-math-timer').textContent = speedMathState.timeLeft;
    AudioManager.tick(speedMathState.timeLeft);
    if (speedMathState.timeLeft <= 0) endSpeedMath();
  }, 1000);
  
  document.getElementById('speed-math-input').focus();
}

function generateSpeedMathProblem() {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a, b, answer;
  
  if (op === '+') {
    a = Math.floor(Math.random() * 50) + 10;
    b = Math.floor(Math.random() * 50) + 10;
    answer = a + b;
  } else if (op === '-') {
    a = Math.floor(Math.random() * 50) + 30;
    b = Math.floor(Math.random() * 30) + 1;
    answer = a - b;
  } else {
    a = Math.floor(Math.random() * 12) + 1;
    b = Math.floor(Math.random() * 12) + 1;
    answer = a * b;
  }
  
  speedMathState.currentProblem = { a, b, op, answer };
  const problemEl = document.getElementById('speed-math-problem');
  problemEl.textContent = `${a} ${op} ${b} = ?`;
  problemEl.style.direction = 'ltr';
  document.getElementById('speed-math-input').value = '';
  document.getElementById('speed-math-input').focus();
}

function checkSpeedMathAnswer() {
  if (!speedMathState.active) return;
  
  const input = parseInt(document.getElementById('speed-math-input').value);
  if (input === speedMathState.currentProblem.answer) {
    speedMathState.correct++;
    document.getElementById('speed-math-correct').textContent = speedMathState.correct;
    playSound('correct');
    showPointsPopup(5);
  } else {
    speedMathState.wrong++;
    document.getElementById('speed-math-wrong').textContent = speedMathState.wrong;
    playSound('wrong');
  }
  generateSpeedMathProblem();
}

// Handle Enter key for speed math
document.addEventListener('keypress', e => {
  if (e.key === 'Enter' && speedMathState.active) checkSpeedMathAnswer();
});

function endSpeedMath() {
  clearInterval(speedMathState.timer);
  speedMathState.active = false;
  
  const s = speedMathState;
  const score = s.correct * 10;
  const stars = starsFor(timedPct('speed-math', s.correct));
  const result = document.getElementById('speed-math-result');
  result.classList.remove('hidden');
  
  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">${s.correct >= 10 ? '🏆' : s.correct >= 5 ? '⚡' : '💪'}</span>
    <div class="result-text"><strong>${s.correct} נכונות, ${s.wrong} שגיאות</strong></div>
    <div class="result-stars">${renderStars(stars)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="initSpeedMath(); startSpeedMath();">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
    </div>
  </div>`;
  
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'speed-math', title: 'מתמטיקה מהירה', pct: timedPct('speed-math', s.correct), summary: `${s.correct} נכונות, ${s.wrong} שגיאות ב-60 שניות`, score: s.correct, scoreLabel: 'תשובות נכונות', replay: () => { initSpeedMath(); startSpeedMath(); } });
}

// ===== FILL IN THE BLANK GAME =====
let fillBlankState = { questions: [], current: 0, score: 0 };

function startFillBlank() {
  const questions = shuffle([...getFillBlankSource(currentSubject)]);
  shuffle(questions);
  fillBlankState = { questions: questions.slice(0, 10), current: 0, score: 0 };
  document.getElementById('fill-blank-result').classList.add('hidden');
  renderFillBlank();
}

function renderFillBlank() {
  const s = fillBlankState;
  if (s.current >= s.questions.length) {
    endFillBlank();
    return;
  }
  
  const q = s.questions[s.current];
  document.getElementById('fill-blank-current').textContent = s.current + 1;
  document.getElementById('fill-blank-total').textContent = s.questions.length;
  document.getElementById('fill-blank-score').textContent = s.score;
  const sentenceEl = document.getElementById('fill-blank-sentence');
  sentenceEl.textContent = q.sentence;
  sentenceEl.style.direction = currentSubject === 'math' ? 'ltr' : 'rtl';
  
  document.getElementById('fill-blank-options').innerHTML = q.options.map((opt, i) => 
    `<button class="fill-blank-option" style="${currentSubject === 'math' ? 'direction:ltr' : ''}" onclick="selectFillBlank(${i})">${opt}</button>`
  ).join('');
}

function selectFillBlank(index) {
  const s = fillBlankState;
  const correct = index === s.questions[s.current].answer;
  
  document.querySelectorAll('.fill-blank-option').forEach((btn, i) => {
    btn.disabled = true;
    if (i === s.questions[s.current].answer) btn.classList.add('correct');
    else if (i === index) btn.classList.add('wrong');
  });
  
  if (correct) {
    s.score += 10;
    playSound('correct');
    showPointsPopup(10);
  } else {
    playSound('wrong');
  }
  
  s.current++;
  setTimeout(renderFillBlank, 1000);
}

function endFillBlank() {
  const s = fillBlankState;
  const stars = starsFor(s.questions.length ? s.score / s.questions.length * 10 : 0);
  const result = document.getElementById('fill-blank-result');
  result.classList.remove('hidden');
  
  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">${s.score >= 80 ? '🏆' : s.score >= 50 ? '🌟' : '💪'}</span>
    <div class="result-text"><strong>ניקוד: ${s.score}</strong></div>
    <div class="result-stars">${renderStars(stars)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="startFillBlank()">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
    </div>
  </div>`;
  
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'fill-blank-' + currentSubject, title: 'השלם את החסר', correct: Math.round(s.score / 10), total: s.questions.length, score: s.score, scoreLabel: 'נקודות', replay: startFillBlank });
}

// ===== TRUE OR FALSE GAME =====
let trueFalseState = { questions: [], current: 0, score: 0 };

function startTrueFalse() {
  let questions = [];
  
  if (normalizeGrade(profile?.grade) === 3) {
    // the curated statements below are grade-6 level; grade 3 uses its own quiz content
    questions = generateTrueFalseFromQuiz(currentSubject);
  } else if (currentSubject === 'math') {
    questions = generateMathTrueFalse();
  } else if (currentSubject === 'english') {
    questions = generateEnglishTrueFalse();
  } else {
    questions = generateHebrewTrueFalse();
  }
  
  shuffle(questions);
  trueFalseState = { questions: questions.slice(0, 10), current: 0, score: 0 };
  document.getElementById('true-false-result').classList.add('hidden');
  renderTrueFalse();
}

function generateMathTrueFalse() {
  return [
    { statement: '½ = 0.5', isTrue: true },
    { statement: '¼ = 0.4', isTrue: false },
    { statement: '¾ = 0.75', isTrue: true },
    { statement: 'סכום הזוויות במשולש = 180°', isTrue: true },
    { statement: 'סכום הזוויות במרובע = 180°', isTrue: false },
    { statement: 'שטח ריבוע = צלע × 4', isTrue: false },
    { statement: 'היקף ריבוע = צלע × 4', isTrue: true },
    { statement: '⅓ + ⅓ = ⅔', isTrue: true },
    { statement: '0.5 > 0.45', isTrue: true },
    { statement: 'שטח משולש = בסיס × גובה', isTrue: false },
    { statement: '10% = 0.1', isTrue: true },
    { statement: '50% = ½', isTrue: true },
    { statement: 'מעוין הוא ריבוע', isTrue: false },
    { statement: 'ריבוע הוא מלבן', isTrue: true },
    { statement: 'קווים מקבילים נפגשים', isTrue: false }
  ];
}

function generateEnglishTrueFalse() {
  return [
    { statement: 'The past of "go" is "went"', isTrue: true },
    { statement: 'The past of "eat" is "eated"', isTrue: false },
    { statement: '"She play" is correct', isTrue: false },
    { statement: '"They are playing" is Present Progressive', isTrue: true },
    { statement: '"Doesn\'t" is used with "I"', isTrue: false },
    { statement: '"Library" means ספרייה', isTrue: true },
    { statement: '"Yesterday" means מחר', isTrue: false },
    { statement: 'The past of "see" is "saw"', isTrue: true },
    { statement: '"An apple" is correct', isTrue: true },
    { statement: '"A umbrella" is correct', isTrue: false },
    { statement: 'The past of "have" is "had"', isTrue: true },
    { statement: '"He is cook" is correct', isTrue: false },
    { statement: '"Do" is used with "I, you, we, they"', isTrue: true },
    { statement: 'The past of "write" is "wrote"', isTrue: true },
    { statement: '"Beautiful" means מכוער', isTrue: false }
  ];
}

function generateHebrewTrueFalse() {
  return [
    { statement: 'שם עצם מתאר פעולה', isTrue: false },
    { statement: 'פועל מתאר פעולה או מצב', isTrue: true },
    { statement: 'הרבים של "ילד" הוא "ילדות"', isTrue: false },
    { statement: 'הרבים של "ילדה" הוא "ילדות"', isTrue: true },
    { statement: 'שורש בעברית הוא 3 אותיות', isTrue: true },
    { statement: '"אהבה" הוא שם עצם מופשט', isTrue: true },
    { statement: '"ירושלים" הוא שם עצם כללי', isTrue: false },
    { statement: 'שם תואר מתאר שם עצם', isTrue: true },
    { statement: 'זמן עבר מתאר פעולה שתקרה', isTrue: false },
    { statement: 'השורש של "כותב" הוא כ.ת.ב', isTrue: true },
    { statement: 'נקבה של "גדול" היא "גדולה"', isTrue: true },
    { statement: '"הוא" הוא גוף ראשון', isTrue: false },
    { statement: '"אני" הוא גוף ראשון', isTrue: true },
    { statement: 'מילת קישור מחברת בין משפטים', isTrue: true },
    { statement: 'פסיק בא בסוף משפט', isTrue: false }
  ];
}

function renderTrueFalse() {
  const s = trueFalseState;
  if (s.current >= s.questions.length) {
    endTrueFalse();
    return;
  }
  
  const q = s.questions[s.current];
  document.getElementById('true-false-current').textContent = s.current + 1;
  document.getElementById('true-false-total').textContent = s.questions.length;
  document.getElementById('true-false-score').textContent = s.score;
  document.getElementById('true-false-statement').textContent = q.statement;
  
  document.querySelectorAll('.btn-true, .btn-false').forEach(btn => {
    btn.disabled = false;
    btn.classList.remove('correct', 'wrong');
  });
}

function answerTrueFalse(answer) {
  const s = trueFalseState;
  const correct = answer === s.questions[s.current].isTrue;
  
  document.querySelectorAll('.btn-true, .btn-false').forEach(btn => btn.disabled = true);
  
  if (correct) {
    s.score += 10;
    playSound('correct');
    showPointsPopup(10);
    document.querySelector(answer ? '.btn-true' : '.btn-false').classList.add('correct');
  } else {
    playSound('wrong');
    document.querySelector(answer ? '.btn-true' : '.btn-false').classList.add('wrong');
    document.querySelector(s.questions[s.current].isTrue ? '.btn-true' : '.btn-false').classList.add('correct');
  }
  
  s.current++;
  setTimeout(renderTrueFalse, 1000);
}

function endTrueFalse() {
  const s = trueFalseState;
  const stars = starsFor(s.questions.length ? s.score / s.questions.length * 10 : 0);
  const result = document.getElementById('true-false-result');
  result.classList.remove('hidden');
  
  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">${s.score >= 80 ? '🏆' : s.score >= 50 ? '✅' : '💪'}</span>
    <div class="result-text"><strong>ניקוד: ${s.score}</strong></div>
    <div class="result-stars">${renderStars(stars)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="startTrueFalse()">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
    </div>
  </div>`;
  
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'true-false-' + currentSubject, title: 'נכון או לא', correct: Math.round(s.score / 10), total: s.questions.length, score: s.score, scoreLabel: 'נקודות', replay: startTrueFalse });
}

// ===== MATCH DRAG GAME =====
let matchDragState = { pairs: [], matched: 0, selected: null };

function startMatchDrag() {
  const data = getData();
  let pairs = [];
  
  if (currentSubject === 'english') {
    pairs = (data.wordMatch || []).slice(0, 5).map(p => ({ left: p.hebrew, right: p.english }));
  } else if (currentSubject === 'math') {
    pairs = data.memory.math.slice(0, 5).map(p => ({ left: p[0], right: p[1] }));
  } else {
    pairs = data.memory.hebrew.slice(0, 5).map(p => ({ left: p[0], right: p[1] }));
  }
  
  matchDragState = { pairs, matched: 0, selected: null };
  document.getElementById('match-drag-result').classList.add('hidden');
  renderMatchDrag();
}

function renderMatchDrag() {
  const s = matchDragState;
  document.getElementById('match-drag-matched').textContent = s.matched;
  document.getElementById('match-drag-total').textContent = s.pairs.length;
  
  const leftItems = s.pairs.map((p, i) => ({ text: p.left, index: i, matched: p.matched }));
  const rightItems = s.pairs.map((p, i) => ({ text: p.right, index: i, matched: p.matched }));
  shuffle(rightItems);
  
  document.getElementById('match-drag-left').innerHTML = leftItems.map(item => 
    `<button class="match-item ${item.matched ? 'matched' : ''} ${s.selected?.side === 'left' && s.selected?.index === item.index ? 'selected' : ''}" 
      onclick="selectMatchItem('left', ${item.index})" ${item.matched ? 'disabled' : ''}>${item.text}</button>`
  ).join('');
  
  document.getElementById('match-drag-right').innerHTML = rightItems.map(item => 
    `<button class="match-item ${item.matched ? 'matched' : ''} ${s.selected?.side === 'right' && s.selected?.index === item.index ? 'selected' : ''}" 
      onclick="selectMatchItem('right', ${item.index})" ${item.matched ? 'disabled' : ''}>${item.text}</button>`
  ).join('');
}

function selectMatchItem(side, index) {
  const s = matchDragState;
  
  if (!s.selected) {
    s.selected = { side, index };
    renderMatchDrag();
    return;
  }
  
  if (s.selected.side === side) {
    s.selected = { side, index };
    renderMatchDrag();
    return;
  }
  
  // Check if match
  const leftIndex = side === 'left' ? index : s.selected.index;
  const rightIndex = side === 'right' ? index : s.selected.index;
  
  if (leftIndex === rightIndex) {
    s.pairs[leftIndex].matched = true;
    s.matched++;
    playSound('correct');
    showPointsPopup(20);
  } else {
    playSound('wrong');
  }
  
  s.selected = null;
  renderMatchDrag();
  
  if (s.matched === s.pairs.length) {
    setTimeout(endMatchDrag, 500);
  }
}

function endMatchDrag() {
  const s = matchDragState;
  const stars = 3;
  const result = document.getElementById('match-drag-result');
  result.classList.remove('hidden');
  
  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">🏆</span>
    <div class="result-text"><strong>מצאת את כל הזוגות!</strong></div>
    <div class="result-stars">${renderStars(stars)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="startMatchDrag()">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
    </div>
  </div>`;
  
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'match-drag-' + currentSubject, title: 'התאמה', correct: s.pairs.length, total: s.pairs.length,
               score: s.pairs.length * 20, scoreLabel: 'נקודות', replay: startMatchDrag });
}

// ===== SPELLING BEE GAME =====
let spellingState = { words: [], current: 0, score: 0, currentWord: '' };

function startSpelling() {
  const data = getData();
  let words = [];
  
  if (currentSubject === 'english') {
    words = shuffle(spellingWords(data).slice()).slice(0, 20).map(w => ({ word: w.word, hint: w.hebrewHint }));
  } else {
    // For non-English, use Hebrew flashcard words
    words = (data.hebrew?.flashcards || []).slice(0, 10).map(f => ({ word: f.back, hint: f.front }));
  }
  
  shuffle(words);
  spellingState = { words: words.slice(0, 10), current: 0, score: 0, currentWord: '' };
  document.getElementById('spelling-result').classList.add('hidden');
  document.getElementById('spelling-input').value = '';
  renderSpelling();
}

function renderSpelling() {
  const s = spellingState;
  if (s.current >= s.words.length) {
    endSpelling();
    return;
  }
  
  s.currentWord = s.words[s.current].word;
  document.getElementById('spelling-current').textContent = s.current + 1;
  document.getElementById('spelling-total').textContent = s.words.length;
  document.getElementById('spelling-score').textContent = s.score;
  document.getElementById('spelling-hint').textContent = '💡 ' + s.words[s.current].hint;
  document.getElementById('spelling-input').value = '';
  document.getElementById('spelling-input').focus();
  
  // Auto-play word
  playSpellingWord();
}

function playSpellingWord() {
  speak(spellingState.currentWord, currentSubject === 'english' ? 'en-US' : 'he-IL', 0.8);
}

function checkSpellingAnswer() {
  const s = spellingState;
  const input = document.getElementById('spelling-input').value.trim();
  const correct = input.toLowerCase() === s.currentWord.toLowerCase();
  
  if (correct) {
    s.score += 10;
    playSound('correct');
    showPointsPopup(10);
  } else {
    playSound('wrong');
    // Show correct answer briefly
    document.getElementById('spelling-hint').textContent = '❌ התשובה: ' + s.currentWord;
  }
  
  s.current++;
  setTimeout(renderSpelling, 1200);
}

function endSpelling() {
  const s = spellingState;
  const stars = starsFor(s.words.length ? s.score / s.words.length * 10 : 0);
  const result = document.getElementById('spelling-result');
  result.classList.remove('hidden');
  
  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">${s.score >= 80 ? '🐝' : s.score >= 50 ? '🌟' : '💪'}</span>
    <div class="result-text"><strong>ניקוד: ${s.score}</strong></div>
    <div class="result-stars">${renderStars(stars)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="startSpelling()">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
    </div>
  </div>`;
  
  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'spelling-' + currentSubject, title: 'איות', correct: Math.round(s.score / 10), total: s.words.length, score: s.score, scoreLabel: 'נקודות', replay: startSpelling });
}

// ===== READING COMPREHENSION (הבנת הנקרא) =====
let rcState = { passage: null, current: 0, score: 0 };

function renderReadingCompPassages() {
  const data = getData();
  const passages = data.readingComprehension || [];
  const grid = document.getElementById('reading-comp-passages');
  grid.innerHTML = passages.map((p, i) => `
    <button class="feature-card rc-passage-card" onclick="startReadingPassage(${i})" data-tone="green">
      <div class="feature-icon">${p.icon}</div>
      <div class="feature-name">${p.title}</div>
      <div class="feature-desc">${p.questions.length} שאלות</div>
    </button>
  `).join('');
}

function startReadingPassage(index) {
  const data = getData();
  const passage = data.readingComprehension[index];
  rcState = { passage, current: 0, score: 0 };

  navigate('reading-passage');
  document.getElementById('rc-title').textContent = passage.title;
  document.getElementById('rc-text').innerHTML = passage.text.replace(/\n/g, '<br>');
  document.getElementById('rc-result').classList.add('hidden');
  renderRCQuestion();
}

function renderRCQuestion() {
  const s = rcState;
  if (s.current >= s.passage.questions.length) {
    endReadingComp();
    return;
  }
  const q = s.passage.questions[s.current];
  document.getElementById('rc-current').textContent = s.current + 1;
  document.getElementById('rc-total').textContent = s.passage.questions.length;
  document.getElementById('rc-score').textContent = s.score;
  document.getElementById('rc-question').textContent = q.q;

  const optionsEl = document.getElementById('rc-options');
  const letters = ['A', 'B', 'C', 'D'];
  optionsEl.innerHTML = q.options.map((opt, i) =>
    `<button class="rc-option-btn" onclick="answerRC(this, ${i}, ${q.answer})">${letters[i]}. ${opt}</button>`
  ).join('');
}

function answerRC(btn, chosen, correct) {
  const buttons = document.querySelectorAll('.rc-option-btn');
  buttons.forEach(b => b.disabled = true);

  if (chosen === correct) {
    rcState.score += 10;
    btn.classList.add('correct');
    playSound('correct');
    showPointsPopup(10);
  } else {
    btn.classList.add('wrong');
    playSound('wrong');
    buttons[correct].classList.add('correct');
  }

  rcState.current++;
  setTimeout(renderRCQuestion, 1200);
}

function endReadingComp() {
  const s = rcState;
  const maxScore = s.passage.questions.length * 10;
  const pct = Math.round((s.score / maxScore) * 100);
  const stars = starsFor(pct);
  const result = document.getElementById('rc-result');
  result.classList.remove('hidden');
  document.getElementById('rc-options').innerHTML = '';
  document.getElementById('rc-question').textContent = '';

  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">${pct >= 80 ? '🏆' : pct >= 50 ? '✅' : '💪'}</span>
    <div class="result-text"><strong>ניקוד: ${s.score} מתוך ${maxScore} (${pct}%)</strong></div>
    <div class="result-stars">${renderStars(stars)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="startReadingPassage(${getData().readingComprehension.indexOf(s.passage)})">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="navigate('reading-comp')">← לקטעים</button>
    </div>
  </div>`;

  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'reading-comp-' + Math.max(0, getData().readingComprehension.indexOf(s.passage)), title: 'הבנת הנקרא', correct: Math.round(s.score / 10), total: s.passage.questions.length, score: s.score, scoreLabel: 'נקודות', replay: () => startReadingPassage(getData().readingComprehension.indexOf(s.passage)) });
}

// ===== WORD PROBLEMS GAME (בעיות מילוליות) =====
let wordProblemsState = { questions: [], current: 0, score: 0 };

function startWordProblems() {
  const data = getData();
  const all = (data.mathWordProblems || []).slice();
  shuffle(all);
  wordProblemsState = { questions: all.slice(0, 10), current: 0, score: 0 };
  document.getElementById('wp-result').classList.add('hidden');
  renderWordProblem();
}

function renderWordProblem() {
  const s = wordProblemsState;
  if (s.current >= s.questions.length) {
    endWordProblems();
    return;
  }
  const q = s.questions[s.current];
  document.getElementById('wp-current').textContent = s.current + 1;
  document.getElementById('wp-total').textContent = s.questions.length;
  document.getElementById('wp-score').textContent = s.score;
  const wpQ = document.getElementById('wp-question');
  wpQ.textContent = q.question;
  wpQ.dir = textDir(q.question);

  const optionsEl = document.getElementById('wp-options');
  const shuffled = q.options.map((text, i) => ({ text, i }));
  shuffle(shuffled);
  optionsEl.innerHTML = shuffled.map(o =>
    `<button class="wp-option-btn" dir="auto" data-idx="${o.i}" onclick="answerWordProblem(this, ${o.i})">${o.text}</button>`
  ).join('');
}

function answerWordProblem(btn, chosen) {
  const s = wordProblemsState;
  const correct = s.questions[s.current].correct;
  const buttons = document.querySelectorAll('.wp-option-btn');
  buttons.forEach(b => b.disabled = true);

  if (chosen === correct) {
    s.score += 10;
    btn.classList.add('correct');
    playSound('correct');
    showPointsPopup(10);
  } else {
    btn.classList.add('wrong');
    playSound('wrong');
    buttons.forEach(b => {
      if (parseInt(b.dataset.idx, 10) === correct) b.classList.add('correct');
    });
  }

  s.current++;
  setTimeout(renderWordProblem, 1200);
}

function endWordProblems() {
  const s = wordProblemsState;
  const stars = starsFor(s.questions.length ? s.score / s.questions.length * 10 : 0);
  const result = document.getElementById('wp-result');
  result.classList.remove('hidden');
  document.getElementById('wp-options').innerHTML = '';
  document.getElementById('wp-question').textContent = '';

  result.innerHTML = `<div class="compact-result">
    <span class="result-emoji">${s.score >= 80 ? '🏆' : s.score >= 50 ? '✅' : '💪'}</span>
    <div class="result-text"><strong>ניקוד: ${s.score}</strong></div>
    <div class="result-stars">${renderStars(stars)}</div>
    <div class="result-btns">
      <button class="btn-sm btn-primary" onclick="startWordProblems()">🔄 שוב</button>
      <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
    </div>
  </div>`;

  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'word-problems-math', title: 'בעיות מילוליות', correct: Math.round(s.score / 10), total: s.questions.length, score: s.score, scoreLabel: 'נקודות', replay: startWordProblems });
}

// ===== DAILY CHALLENGE =====
function startDailyChallenge() {
  const container = document.getElementById('daily-challenge-container');
  const today = new Date().toDateString();

  if (progress.dailyChallengeDate === today && progress.dailyChallengeScore !== null) {
    container.innerHTML = `
      <div class="quiz-results" style="display:flex; flex-direction:column; align-items:center; text-align:center;">
        <div class="results-emoji">✅</div>
        <h2>כבר סיימת את האתגר היומי!</h2>
        <div class="results-score">${progress.dailyChallengeScore}%</div>
        <p>חזור מחר לאתגר חדש!</p>
        <button class="btn-secondary" onclick="goBack()">חזרה</button>
      </div>`;
    return;
  }

  const seed = hashCode(today);
  const data = getData();
  const allQuestions = [
    ...data.hebrew.quiz.map(q => ({ ...q, subjectName: 'עברית' })),
    ...data.english.quiz.map(q => ({ ...q, subjectName: 'אנגלית' })),
    ...data.math.quiz.map(q => ({ ...q, subjectName: 'מתמטיקה' }))
  ];

  const selectedQs = [];
  const tempArr = [...allQuestions];
  for (let i = 0; i < 5 && tempArr.length > 0; i++) {
    const idx = Math.abs((seed + i * 7) % tempArr.length);
    selectedQs.push(tempArr.splice(idx, 1)[0]);
  }

  dailyChallengeState = { questions: selectedQs, current: 0, score: 0, answered: false };
  renderDailyChallengeQuestion(container);
}

function renderDailyChallengeQuestion(container) {
  if (!container) container = document.getElementById('daily-challenge-container');
  const s = dailyChallengeState;
  const q = s.questions[s.current];
  const total = s.questions.length;
  const current = s.current + 1;

  container.innerHTML = `
    <div class="quiz-header">
      <div class="quiz-progress-bar"><div class="quiz-progress-fill" style="width:${(current/total)*100}%"></div></div>
      <div class="quiz-counter">אתגר יומי — שאלה ${current} מתוך ${total} (${q.subjectName})</div>
    </div>
    <div class="quiz-question" dir="${q.subjectName === 'מתמטיקה' ? 'ltr' : textDir(q.question)}">${q.question}</div>
    <div class="quiz-options">${q.options.map((opt, i) =>
      `<button class="quiz-option" dir="${textDir(opt, q.subjectName === 'מתמטיקה' ? 'ltr' : 'rtl')}" onclick="dailyChallengeAnswer(${i})">${opt}</button>`
    ).join('')}</div>
    <button id="dc-next" class="btn-primary hidden" onclick="AutoAdvance.next(nextDailyChallenge)">הבא →</button>`;
}

function dailyChallengeAnswer(index) {
  if (dailyChallengeState.answered) return;
  dailyChallengeState.answered = true;

  const q = dailyChallengeState.questions[dailyChallengeState.current];
  const options = document.querySelectorAll('#daily-challenge-container .quiz-option');

  options.forEach(o => o.classList.add('disabled'));
  options[q.correct].classList.add('correct');

  if (index === q.correct) {
    dailyChallengeState.score++;
    playSound('correct');
  } else {
    options[index].classList.add('wrong');
    playSound('wrong');
  }

  const nextBtn = document.getElementById('dc-next');
  nextBtn.classList.remove('hidden');
  nextBtn.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextDailyChallenge, nextBtn);
  if (dailyChallengeState.current === dailyChallengeState.questions.length - 1) {
    nextBtn.textContent = 'סיום ←';
  }
}

function nextDailyChallenge() {
  dailyChallengeState.current++;
  dailyChallengeState.answered = false;

  if (dailyChallengeState.current >= dailyChallengeState.questions.length) {
    const score = dailyChallengeState.score;
    const total = dailyChallengeState.questions.length;
    const percent = Math.round((score / total) * 100);

    progress.dailyChallengeDate = new Date().toDateString();
    progress.dailyChallengeScore = percent;
    saveProgress(progress);
    finishGame({ title: 'אתגר יומי', correct: score, total, daily: true, summary: 'XP כפול! חזרו מחר לאתגר חדש' });

    const container = document.getElementById('daily-challenge-container');
    container.innerHTML = `
      <div class="quiz-results" style="display:flex; flex-direction:column; align-items:center; text-align:center;">
        <div class="results-emoji">${percent >= 80 ? '🏆' : percent >= 60 ? '🌟' : '💪'}</div>
        <h2>${percent >= 80 ? 'מצוין!' : percent >= 60 ? 'כל הכבוד!' : 'נסה שוב מחר!'}</h2>
        <div class="results-score">${percent}%</div>
        <p>${score} מתוך ${total} נכונות | +${score * 2} ⭐</p>
        <button class="btn-secondary" onclick="goBack()">חזרה</button>
      </div>`;

  } else {
    renderDailyChallengeQuestion();
  }
}

// ===== DICTATION (English) =====
let selectedDictationWeek = 0;
let dictationMode = 'general'; // 'general' or 'test-prep'

function showGeneralDictationMenu() {
  dictationMode = 'general';
  navigate('dictation-general');
}

function startTestPrepDictation() {
  dictationMode = 'test-prep';
  const data = getData();
  const words = [...(data.testPrepDictation || [])];
  
  if (words.length === 0) {
    alert('אין מילים להכתבה הכנה למבחן');
    return;
  }
  
  shuffle(words);
  dictationState = { words, current: 0, score: 0, weekTitle: 'הכנה למבחן', answered: false, tries: 0, isTestPrep: true };

  document.getElementById('dictation-week').textContent = '📚 הכנה למבחן';
  document.getElementById('dictation-results').classList.add('hidden');
  document.getElementById('dictation-feedback').classList.add('hidden');

  // Show word area, hide results
  const wordArea = document.querySelector('.dictation-word-area');
  if (wordArea) wordArea.style.display = '';
  const counter = document.querySelector('.dictation-progress');
  if (counter) counter.style.display = '';

  // Navigate to dictation typing screen
  navigate('dictation-session');
  document.getElementById('header-title').textContent = 'הכנה למבחן';

  renderDictationWord();
}

function showDictationMenu() {
  // No longer need week selection - just show the menu
}

function startGeneralDictation() {
  dictationMode = 'general';
  const data = getData();
  const allWords = [...(data.generalDictation || [])];
  
  if (allWords.length === 0) {
    alert('אין מילים להכתבה כללי');
    return;
  }
  
  // Pick 10 random words
  shuffle(allWords);
  const words = allWords.slice(0, 10);
  
  dictationState = { words, current: 0, score: 0, weekTitle: 'הכתבה כללי', answered: false, tries: 0, isGeneral: true };

  document.getElementById('dictation-week').textContent = '📖 הכתבה כללי - 10 מילים';
  document.getElementById('dictation-results').classList.add('hidden');
  document.getElementById('dictation-feedback').classList.add('hidden');

  // Show word area, hide results
  const wordArea = document.querySelector('.dictation-word-area');
  if (wordArea) wordArea.style.display = '';
  const counter = document.querySelector('.dictation-progress');
  if (counter) counter.style.display = '';

  // Navigate to dictation typing screen
  navigate('dictation-session');
  document.getElementById('header-title').textContent = 'הכתבה כללי';

  renderDictationWord();
}

function updateDictationWeekPreview() {
  // Legacy function - no longer needed but kept for compatibility
}

function startDictation() {
  const words = [...getWeeklyDictationWords()];
  if (!words.length) {
    alert('אין מילים להכתבה. בקש מהמורה להוסיף מילים.');
    return;
  }
  shuffle(words);

  dictationState = { words, current: 0, score: 0, weekTitle: 'הכתבה שבועית', answered: false, tries: 0 };

  document.getElementById('dictation-week').textContent = 'הכתבה שבועית';
  document.getElementById('dictation-results').classList.add('hidden');
  document.getElementById('dictation-feedback').classList.add('hidden');

  // Show word area, hide results
  const wordArea = document.querySelector('.dictation-word-area');
  if (wordArea) wordArea.style.display = '';
  const counter = document.querySelector('.dictation-progress');
  if (counter) counter.style.display = '';

  renderDictationWord();
}

function renderDictationWord() {
  const s = dictationState;
  const w = s.words[s.current];
  const total = s.words.length;
  const current = s.current + 1;

  document.getElementById('dictation-counter').textContent = `מילה ${current} מתוך ${total}`;
  document.getElementById('dictation-progress-fill').style.width = `${(current / total) * 100}%`;
  document.getElementById('dictation-prompt').textContent = w.hebrewHint;
  document.getElementById('dictation-input').value = '';
  document.getElementById('dictation-feedback').classList.add('hidden');
  dictationState.answered = false;
  dictationState.tries = 0;

  // Update button text
  const btn = document.querySelector('#screen-dictation-typing .btn-primary');
  if (btn) btn.textContent = 'בדוק ✓';

  setTimeout(() => {
    speak(w.word, 'en-US');
    document.getElementById('dictation-input').focus();
  }, 300);
}

function speakDictationWord() {
  const w = dictationState.words[dictationState.current];
  speak(w.word, 'en-US');
}

function checkDictation() {
  if (dictationState.answered) {
    if (dictationState.autoTimer) { clearTimeout(dictationState.autoTimer); dictationState.autoTimer = null; }
    // Move to next
    dictationState.current++;
    if (dictationState.current >= dictationState.words.length) {
      showDictationResults();
    } else {
      renderDictationWord();
    }
    return;
  }

  const w = dictationState.words[dictationState.current];
  const input = document.getElementById('dictation-input').value.trim().toLowerCase();
  const feedback = document.getElementById('dictation-feedback');

  if (input === w.word.toLowerCase()) {
    // Correct!
    dictationState.score++;
    dictationState.answered = true;
    feedback.textContent = `✅ נכון! ${w.word}`;
    feedback.className = 'quiz-feedback correct';
    feedback.classList.remove('hidden');
    playSound('correct');
    showPointsPopup(20);

    const btn = document.querySelector('#screen-dictation-typing .btn-primary');
    if (dictationState.current < dictationState.words.length - 1) {
      btn.textContent = 'הבא →';
    } else {
      btn.textContent = 'סיום ←';
    }
    // Auto-advance to the next word after a correct answer
    dictationState.autoTimer = setTimeout(() => checkDictation(), 1500);
  } else {
    // Wrong
    dictationState.tries++;
    playSound('wrong');
    
    if (dictationState.tries < 2) {
      // First try - give another chance
      const closeHTML = buildCloseWordFeedbackHTML(input, w.word);
      if (closeHTML) {
        feedback.innerHTML = `❗ כמעט! האות המודגשת לא נכונה: <span dir="ltr" style="font-family:monospace;font-size:1.2rem;letter-spacing:2px;">${closeHTML}</span>`;
      } else {
        feedback.textContent = '❌ לא נכון, נסה שוב!';
      }
      feedback.className = 'quiz-feedback wrong';
      feedback.classList.remove('hidden');
      document.getElementById('dictation-input').value = '';
      document.getElementById('dictation-input').focus();
    } else {
      // Second try failed - show answer and move on
      dictationState.answered = true;
      feedback.textContent = `❌ התשובה הנכונה: ${w.word}`;
      feedback.className = 'quiz-feedback wrong';
      feedback.classList.remove('hidden');

      const btn = document.querySelector('#screen-dictation-typing .btn-primary');
      if (dictationState.current < dictationState.words.length - 1) {
        btn.textContent = 'הבא →';
      } else {
        btn.textContent = 'סיום ←';
      }
    }
  }
}

function showDictationResults() {
  const score = dictationState.score;
  const total = dictationState.words.length;
  const percent = Math.round((score / total) * 100);
  const stars = getStarsRating(percent);

  progress.dictationsCompleted = (progress.dictationsCompleted || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'dictation', title: dictationState.weekTitle || 'הכתבה', correct: score, total,
               score: percent, scoreLabel: 'אחוז הצלחה' });

  // Hide word area
  const wordArea = document.querySelector('.dictation-word-area');
  if (wordArea) wordArea.style.display = 'none';
  const counter = document.querySelector('.dictation-progress');
  if (counter) counter.style.display = 'none';
  document.getElementById('dictation-feedback').classList.add('hidden');

  const results = document.getElementById('dictation-results');
  results.classList.remove('hidden');
  results.innerHTML = `
    <div class="compact-result">
      <span class="result-emoji">${percent >= 80 ? '🏆' : percent >= 50 ? '🌟' : '💪'}</span>
      <div class="result-text"><strong>${percent >= 80 ? 'מצוין!' : percent >= 50 ? 'כל הכבוד!' : 'המשך לתרגל!'}</strong></div>
      <div class="result-stars">${renderStars(stars)}</div>
      <div class="result-score">${percent}%</div>
      <p>${score} מתוך ${total} מילים +${score * 2} ⭐</p>
      <div class="result-btns">
        <button class="btn-sm btn-primary" onclick="startDictation()">🔄 שוב</button>
        <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
      </div>
    </div>`;
}

// Enter key submits the answer in the word-typing games (dictation, grade 6 write/complete)
function bindEnterToSubmit(inputId, submitFn) {
  const el = document.getElementById(inputId);
  if (el) el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitFn();
    }
  });
}
bindEnterToSubmit('dictation-input', checkDictation);
bindEnterToSubmit('grade6dw-input', checkGrade6DictWrite);
bindEnterToSubmit('grade6c-input', checkGrade6DictComplete);

// ===== GEOMETRY QUIZ =====
let geoState = {};

function startGeometryQuiz() {
  const data = getData();
  const questions = [...(data.math?.geometryQuiz || [])];
  shuffle(questions);
  geoState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('geo-results').classList.add('hidden');
  document.getElementById('geo-feedback').classList.add('hidden');
  document.getElementById('geo-next').classList.add('hidden');
  renderGeoQuestion();
}

function renderGeoQuestion() {
  const s = geoState;
  if (s.current >= s.questions.length) { showGeoResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('geo-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('geo-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  const geoQ = document.getElementById('geo-question');
  geoQ.textContent = q.question;
  geoQ.dir = textDir(q.question);
  document.getElementById('geo-feedback').classList.add('hidden');
  const geoNextBtn = document.getElementById('geo-next');
  geoNextBtn.classList.add('hidden');
  geoNextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('geo-options');
  const shuffledOpts = q.options.map((opt, i) => ({ text: opt, isCorrect: i === q.correct }));
  shuffle(shuffledOpts);
  optionsDiv.innerHTML = shuffledOpts.map(opt =>
    `<button class="quiz-option" onclick="answerGeo(this, ${opt.isCorrect})">${opt.text}</button>`
  ).join('');
}

function answerGeo(btn, isCorrect) {
  if (geoState.answered) return;
  geoState.answered = true;
  if (isCorrect) {
    geoState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const q = geoState.questions[geoState.current];
  const correctText = q.options[q.correct];
  const fb = document.getElementById('geo-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (isCorrect ? 'correct' : 'wrong');
  fb.textContent = isCorrect ? '✅ נכון!' : `❌ התשובה הנכונה: ${correctText}` + (q.explanation ? ` — ${q.explanation}` : '');
  document.querySelectorAll('#geo-options .quiz-option').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctText) b.classList.add('correct');
    if (b === btn && !isCorrect) b.classList.add('wrong');
  });
  const geoNext = document.getElementById('geo-next');
  geoNext.classList.remove('hidden');
  geoNext.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextGeoQuestion, geoNext);
}

function nextGeoQuestion() {
  geoState.current++;
  renderGeoQuestion();
}

function showGeoResults() {
  const s = geoState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('geo-question').textContent = '';
  document.getElementById('geo-options').innerHTML = '';
  document.getElementById('geo-feedback').classList.add('hidden');
  document.getElementById('geo-next').classList.add('hidden');
  document.getElementById('geo-progress-fill').style.width = '100%';
  const results = document.getElementById('geo-results');
  results.classList.remove('hidden');
  document.getElementById('geo-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('geo-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'geometry', title: 'גאומטריה', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startGeometryQuiz });
}

// ===== MULTIPLICATION QUIZ =====
let mulState = {};

function startMultiplicationQuiz() {
  const data = getData();
  const questions = [...(data.math?.multiplicationQuiz || [])];
  shuffle(questions);
  mulState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('mul-results').classList.add('hidden');
  document.getElementById('mul-feedback').classList.add('hidden');
  document.getElementById('mul-next').classList.add('hidden');
  renderMulQuestion();
}

function renderMulQuestion() {
  const s = mulState;
  if (s.current >= s.questions.length) { showMulResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('mul-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('mul-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  document.getElementById('mul-question').textContent = q.question;
  document.getElementById('mul-feedback').classList.add('hidden');
  const mulNextBtn = document.getElementById('mul-next');
  mulNextBtn.classList.add('hidden');
  mulNextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('mul-options');
  const shuffledOpts = q.options.map((opt, i) => ({ text: opt, isCorrect: i === q.correct }));
  shuffle(shuffledOpts);
  optionsDiv.innerHTML = shuffledOpts.map(opt =>
    `<button class="quiz-option" onclick="answerMul(this, ${opt.isCorrect})">${opt.text}</button>`
  ).join('');
}

function answerMul(btn, isCorrect) {
  if (mulState.answered) return;
  mulState.answered = true;
  if (isCorrect) {
    mulState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const q = mulState.questions[mulState.current];
  const correctText = q.options[q.correct];
  const fb = document.getElementById('mul-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (isCorrect ? 'correct' : 'wrong');
  fb.textContent = isCorrect ? '✅ נכון!' : `❌ התשובה הנכונה: ${correctText}`;
  document.querySelectorAll('#mul-options .quiz-option').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctText) b.classList.add('correct');
    if (b === btn && !isCorrect) b.classList.add('wrong');
  });
  const mulNext = document.getElementById('mul-next');
  mulNext.classList.remove('hidden');
  mulNext.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextMulQuestion, mulNext);
}

function nextMulQuestion() {
  mulState.current++;
  renderMulQuestion();
}

function showMulResults() {
  const s = mulState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('mul-question').textContent = '';
  document.getElementById('mul-options').innerHTML = '';
  document.getElementById('mul-feedback').classList.add('hidden');
  document.getElementById('mul-next').classList.add('hidden');
  document.getElementById('mul-progress-fill').style.width = '100%';
  const results = document.getElementById('mul-results');
  results.classList.remove('hidden');
  document.getElementById('mul-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('mul-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'multiplication', title: 'לוח הכפל', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startMultiplicationQuiz });
}

// ===== BIG EXAM PREP =====
let grammarState = {};
let readingState = {};
let writingState = {};
let vocabMatchState = {};

// --- GRAMMAR ---
function startBigExamGrammar() {
  const data = getData();
  const questions = [...(data.bigExam?.grammar || [])];
  shuffle(questions);
  grammarState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('grammar-results').classList.add('hidden');
  document.getElementById('grammar-feedback').classList.add('hidden');
  document.getElementById('grammar-next').classList.add('hidden');
  renderGrammarQuestion();
}

function renderGrammarQuestion() {
  const s = grammarState;
  if (s.current >= s.questions.length) { showGrammarResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  const typeLabels = { positive: 'Positive ✅', negative: 'Negative ❌', question: 'Yes/No Question ❓' };
  document.getElementById('grammar-type-label').textContent = typeLabels[q.type] || '';
  document.getElementById('grammar-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('grammar-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  document.getElementById('grammar-question').textContent = q.question;
  document.getElementById('grammar-feedback').classList.add('hidden');
  const grammarNextBtn = document.getElementById('grammar-next');
  grammarNextBtn.classList.add('hidden');
  grammarNextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('grammar-options');
  const shuffled = [...q.options];
  shuffle(shuffled);
  optionsDiv.innerHTML = shuffled.map(opt =>
    `<button class="quiz-option" onclick="answerGrammar('${opt.replace(/'/g, "\\'")}')">${opt}</button>`
  ).join('');
}

function answerGrammar(selected) {
  if (grammarState.answered) return;
  grammarState.answered = true;
  const q = grammarState.questions[grammarState.current];
  const correct = selected === q.answer;
  if (correct) {
    grammarState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const fb = document.getElementById('grammar-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (correct ? 'correct' : 'wrong');
  fb.textContent = correct ? '✅ נכון!' : `❌ התשובה הנכונה: ${q.answer}`;
  document.querySelectorAll('#grammar-options .quiz-option').forEach(btn => {
    btn.disabled = true;
    if (btn.textContent === q.answer) btn.classList.add('correct');
    if (btn.textContent === selected && !correct) btn.classList.add('wrong');
  });
  const grammarNext = document.getElementById('grammar-next');
  grammarNext.classList.remove('hidden');
  grammarNext.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextGrammarQuestion, grammarNext);
}

function nextGrammarQuestion() {
  grammarState.current++;
  renderGrammarQuestion();
}

function showGrammarResults() {
  const s = grammarState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('grammar-question').textContent = '';
  document.getElementById('grammar-options').innerHTML = '';
  document.getElementById('grammar-type-label').textContent = '';
  document.getElementById('grammar-feedback').classList.add('hidden');
  document.getElementById('grammar-next').classList.add('hidden');
  document.getElementById('grammar-progress-fill').style.width = '100%';
  const results = document.getElementById('grammar-results');
  results.classList.remove('hidden');
  document.getElementById('grammar-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('grammar-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'bigexam-grammar', title: 'Grammar', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startBigExamGrammar });
}

// --- READING ---
function startBigExamReading() {
  const data = getData();
  const reading = data.bigExam?.reading;
  if (!reading) return;
  document.getElementById('reading-passage').textContent = reading.text;
  const questions = [...reading.questions];
  readingState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('reading-results').classList.add('hidden');
  document.getElementById('reading-feedback').classList.add('hidden');
  document.getElementById('reading-next').classList.add('hidden');
  renderReadingQuestion();
}

function renderReadingQuestion() {
  const s = readingState;
  if (s.current >= s.questions.length) { showReadingResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('reading-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('reading-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  document.getElementById('reading-question').textContent = q.question;
  document.getElementById('reading-feedback').classList.add('hidden');
  const readingNextBtn = document.getElementById('reading-next');
  readingNextBtn.classList.add('hidden');
  readingNextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('reading-options');
  const shuffled = [...q.options];
  shuffle(shuffled);
  optionsDiv.innerHTML = shuffled.map(opt =>
    `<button class="quiz-option" onclick="answerReading('${opt.replace(/'/g, "\\'")}')">${opt}</button>`
  ).join('');
}

function answerReading(selected) {
  if (readingState.answered) return;
  readingState.answered = true;
  const q = readingState.questions[readingState.current];
  const correct = selected === q.answer;
  if (correct) {
    readingState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const fb = document.getElementById('reading-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (correct ? 'correct' : 'wrong');
  fb.textContent = correct ? '✅ נכון!' : `❌ התשובה הנכונה: ${q.answer}`;
  document.querySelectorAll('#reading-options .quiz-option').forEach(btn => {
    btn.disabled = true;
    if (btn.textContent === q.answer) btn.classList.add('correct');
    if (btn.textContent === selected && !correct) btn.classList.add('wrong');
  });
  const readingNext = document.getElementById('reading-next');
  readingNext.classList.remove('hidden');
  readingNext.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextReadingQuestion, readingNext);
}

function nextReadingQuestion() {
  readingState.current++;
  renderReadingQuestion();
}

function showReadingResults() {
  const s = readingState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('reading-question').textContent = '';
  document.getElementById('reading-options').innerHTML = '';
  document.getElementById('reading-feedback').classList.add('hidden');
  document.getElementById('reading-next').classList.add('hidden');
  document.getElementById('reading-progress-fill').style.width = '100%';
  const results = document.getElementById('reading-results');
  results.classList.remove('hidden');
  document.getElementById('reading-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('reading-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'bigexam-reading', title: 'Reading', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startBigExamReading });
}

// --- WRITING (a/an) ---
function startBigExamWriting() {
  const data = getData();
  const questions = [...(data.bigExam?.writing || [])];
  shuffle(questions);
  writingState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('writing-results').classList.add('hidden');
  document.getElementById('writing-feedback').classList.add('hidden');
  document.getElementById('writing-next').classList.add('hidden');
  renderWritingQuestion();
}

function renderWritingQuestion() {
  const s = writingState;
  if (s.current >= s.questions.length) { showWritingResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('writing-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('writing-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  document.getElementById('writing-sentence').innerHTML = q.sentence.replace('___', '<span style="border-bottom:2px solid #333; padding:0 12px; font-weight:bold;">___</span>');
  document.getElementById('writing-feedback').classList.add('hidden');
  const writingNextBtn = document.getElementById('writing-next');
  writingNextBtn.classList.add('hidden');
  writingNextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('writing-options');
  optionsDiv.innerHTML = q.options.map(opt =>
    `<button class="quiz-option" style="font-size:1.3rem; font-weight:bold;" onclick="answerWriting('${opt}')">${opt}</button>`
  ).join('');
}

function answerWriting(selected) {
  if (writingState.answered) return;
  writingState.answered = true;
  const q = writingState.questions[writingState.current];
  const correct = selected === q.answer;
  if (correct) {
    writingState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const fb = document.getElementById('writing-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (correct ? 'correct' : 'wrong');
  fb.textContent = correct ? '✅ נכון!' : `❌ התשובה הנכונה: ${q.answer}`;
  document.querySelectorAll('#writing-options .quiz-option').forEach(btn => {
    btn.disabled = true;
    if (btn.textContent === q.answer) btn.classList.add('correct');
    if (btn.textContent === selected && !correct) btn.classList.add('wrong');
  });
  const writingNext = document.getElementById('writing-next');
  writingNext.classList.remove('hidden');
  writingNext.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextWritingQuestion, writingNext);
}

function nextWritingQuestion() {
  writingState.current++;
  renderWritingQuestion();
}

function showWritingResults() {
  const s = writingState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('writing-sentence').textContent = '';
  document.getElementById('writing-options').innerHTML = '';
  document.getElementById('writing-feedback').classList.add('hidden');
  document.getElementById('writing-next').classList.add('hidden');
  document.getElementById('writing-progress-fill').style.width = '100%';
  const results = document.getElementById('writing-results');
  results.classList.remove('hidden');
  document.getElementById('writing-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('writing-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'bigexam-writing', title: 'Writing', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startBigExamWriting });
}

// --- VOCABULARY (word match for exam) ---
function startBigExamVocab() {
  const data = getData();
  const vocab = [...(data.bigExam?.vocabulary || [])];
  shuffle(vocab);
  const words = vocab.slice(0, 10);
  const hebrewWords = words.map(w => ({ text: w.hebrew, pairId: w.word }));
  const englishWords = words.map(w => ({ text: w.word, pairId: w.word }));
  shuffle(englishWords);

  vocabMatchState = {
    hebrewWords,
    englishWords,
    selected: null,
    matched: 0,
    total: words.length
  };

  document.getElementById('vocab-match-score').textContent = '0';
  document.getElementById('vocab-match-total').textContent = words.length;
  document.getElementById('vocab-match-result').classList.add('hidden');
  document.getElementById('vocab-match-lines').innerHTML = '';
  renderVocabMatchWords();
}

function renderVocabMatchWords() {
  const hebrewCol = document.getElementById('vocab-match-hebrew');
  const englishCol = document.getElementById('vocab-match-english');

  hebrewCol.innerHTML = vocabMatchState.hebrewWords.map((w, i) => {
    const matched = vocabMatchState.hebrewWords[i].matched;
    return `<div class="match-word hebrew ${matched ? 'matched' : ''}" 
                 data-type="hebrew" data-index="${i}" data-pair="${w.pairId}"
                 onclick="selectVocabMatch(this)">${w.text}</div>`;
  }).join('');

  englishCol.innerHTML = vocabMatchState.englishWords.map((w, i) => {
    const matched = vocabMatchState.englishWords[i].matched;
    return `<div class="match-word english ${matched ? 'matched' : ''}" 
                 data-type="english" data-index="${i}" data-pair="${w.pairId}"
                 onclick="selectVocabMatch(this)">${w.text}</div>`;
  }).join('');
}

function selectVocabMatch(el) {
  const type = el.dataset.type;
  const index = parseInt(el.dataset.index);
  const pair = el.dataset.pair;
  if (el.classList.contains('matched')) return;

  if (!vocabMatchState.selected) {
    vocabMatchState.selected = { type, index, pair, el };
    el.classList.add('selected');
  } else {
    const prev = vocabMatchState.selected;
    if (prev.type === type) {
      prev.el.classList.remove('selected');
      vocabMatchState.selected = { type, index, pair, el };
      el.classList.add('selected');
      return;
    }
    if (prev.pair === pair) {
      // Match!
      prev.el.classList.remove('selected');
      prev.el.classList.add('matched');
      el.classList.add('matched');
      vocabMatchState.hebrewWords[type === 'hebrew' ? index : prev.index].matched = true;
      vocabMatchState.englishWords[type === 'english' ? index : prev.index].matched = true;
      vocabMatchState.matched++;
      document.getElementById('vocab-match-score').textContent = vocabMatchState.matched;
      vocabMatchState.selected = null;
      if (vocabMatchState.matched === vocabMatchState.total) {
        const result = document.getElementById('vocab-match-result');
        result.classList.remove('hidden');
        result.innerHTML = `<h3>🎉 כל הכבוד!</h3><p>חיברת את כל ${vocabMatchState.total} המילים!</p>
          <button class="btn-primary" onclick="startBigExamVocab()" style="margin-top:8px">שחק שוב 🔄</button>
          <button class="btn-secondary" onclick="navigate('big-exam')" style="margin-top:8px">חזרה לתפריט ←</button>`;
      }
    } else {
      // No match
      prev.el.classList.remove('selected');
      el.classList.add('wrong');
      prev.el.classList.add('wrong');
      setTimeout(() => {
        el.classList.remove('wrong');
        prev.el.classList.remove('wrong');
      }, 600);
      vocabMatchState.selected = null;
    }
  }
}

// ===== MATH BIG EXAM QUIZZES =====

// Helper: format math question with LTR equation line
function formatMathQuestion(questionText) {
  if (questionText.includes('\n')) {
    const [line1, line2] = questionText.split('\n');
    return `<div>${line1}</div><div class="math-equation">${line2}</div>`;
  }
  // Pure math expression (no Hebrew letters - check for Hebrew Unicode range)
  if (!/[\u0590-\u05FF]/.test(questionText)) {
    return `<div class="math-equation">${questionText}</div>`;
  }
  return questionText;
}

// Natural Numbers Quiz
let mathNaturalState = {};

function startMathBigNatural() {
  const data = getData();
  const questions = [...(data.mathBigExam?.naturalNumbers || [])];
  shuffle(questions);
  mathNaturalState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('math-natural-results').classList.add('hidden');
  document.getElementById('math-natural-feedback').classList.add('hidden');
  document.getElementById('math-natural-next').classList.add('hidden');
  renderMathNaturalQuestion();
}

function renderMathNaturalQuestion() {
  const s = mathNaturalState;
  if (s.current >= s.questions.length) { showMathNaturalResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('math-natural-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('math-natural-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  document.getElementById('math-natural-question').innerHTML = formatMathQuestion(q.question);
  document.getElementById('math-natural-hint').textContent = '';
  document.getElementById('math-natural-feedback').classList.add('hidden');
  const nextBtn = document.getElementById('math-natural-next');
  nextBtn.classList.add('hidden');
  nextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('math-natural-options');
  const shuffledOpts = q.options.map((opt, i) => ({ text: opt, isCorrect: i === q.correct, hint: q.hint }));
  shuffle(shuffledOpts);
  optionsDiv.innerHTML = shuffledOpts.map(opt =>
    `<button class="quiz-option" onclick="answerMathNatural(this, ${opt.isCorrect})">${opt.text}</button>`
  ).join('');
}

function answerMathNatural(btn, isCorrect) {
  if (mathNaturalState.answered) return;
  mathNaturalState.answered = true;
  if (isCorrect) {
    mathNaturalState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const q = mathNaturalState.questions[mathNaturalState.current];
  const correctText = q.options[q.correct];
  const fb = document.getElementById('math-natural-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (isCorrect ? 'correct' : 'wrong');
  fb.textContent = isCorrect ? '✅ נכון!' : `❌ התשובה הנכונה: ${correctText}`;
  if (!isCorrect && q.hint) {
    document.getElementById('math-natural-hint').textContent = `💡 ${q.hint}`;
  }
  document.querySelectorAll('#math-natural-options .quiz-option').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctText) b.classList.add('correct');
    if (b === btn && !isCorrect) b.classList.add('wrong');
  });
  const nextBtn = document.getElementById('math-natural-next');
  nextBtn.classList.remove('hidden');
  nextBtn.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextMathNaturalQuestion, nextBtn);
}

function nextMathNaturalQuestion() {
  mathNaturalState.current++;
  renderMathNaturalQuestion();
}

function showMathNaturalResults() {
  const s = mathNaturalState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('math-natural-question').textContent = '';
  document.getElementById('math-natural-hint').textContent = '';
  document.getElementById('math-natural-options').innerHTML = '';
  document.getElementById('math-natural-feedback').classList.add('hidden');
  document.getElementById('math-natural-next').classList.add('hidden');
  document.getElementById('math-natural-progress-fill').style.width = '100%';
  const results = document.getElementById('math-natural-results');
  results.classList.remove('hidden');
  document.getElementById('math-natural-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('math-natural-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'mathbig-natural', title: 'מספרים טבעיים', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startMathBigNatural });
}

// Fractions Quiz
let mathFractionsState = {};

function startMathBigFractions() {
  const data = getData();
  const questions = [...(data.mathBigExam?.fractions || [])];
  shuffle(questions);
  mathFractionsState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('math-fractions-results').classList.add('hidden');
  document.getElementById('math-fractions-feedback').classList.add('hidden');
  document.getElementById('math-fractions-next').classList.add('hidden');
  renderMathFractionsQuestion();
}

function renderMathFractionsQuestion() {
  const s = mathFractionsState;
  if (s.current >= s.questions.length) { showMathFractionsResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('math-fractions-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('math-fractions-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  document.getElementById('math-fractions-question').innerHTML = formatMathQuestion(q.question);
  document.getElementById('math-fractions-hint').textContent = '';
  document.getElementById('math-fractions-feedback').classList.add('hidden');
  const nextBtn = document.getElementById('math-fractions-next');
  nextBtn.classList.add('hidden');
  nextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('math-fractions-options');
  const shuffledOpts = q.options.map((opt, i) => ({ text: opt, isCorrect: i === q.correct, hint: q.hint }));
  shuffle(shuffledOpts);
  optionsDiv.innerHTML = shuffledOpts.map(opt =>
    `<button class="quiz-option" onclick="answerMathFractions(this, ${opt.isCorrect})">${opt.text}</button>`
  ).join('');
}

function answerMathFractions(btn, isCorrect) {
  if (mathFractionsState.answered) return;
  mathFractionsState.answered = true;
  if (isCorrect) {
    mathFractionsState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const q = mathFractionsState.questions[mathFractionsState.current];
  const correctText = q.options[q.correct];
  const fb = document.getElementById('math-fractions-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (isCorrect ? 'correct' : 'wrong');
  fb.textContent = isCorrect ? '✅ נכון!' : `❌ התשובה הנכונה: ${correctText}`;
  if (!isCorrect && q.hint) {
    document.getElementById('math-fractions-hint').textContent = `💡 ${q.hint}`;
  }
  document.querySelectorAll('#math-fractions-options .quiz-option').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctText) b.classList.add('correct');
    if (b === btn && !isCorrect) b.classList.add('wrong');
  });
  const nextBtn = document.getElementById('math-fractions-next');
  nextBtn.classList.remove('hidden');
  nextBtn.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextMathFractionsQuestion, nextBtn);
}

function nextMathFractionsQuestion() {
  mathFractionsState.current++;
  renderMathFractionsQuestion();
}

function showMathFractionsResults() {
  const s = mathFractionsState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('math-fractions-question').textContent = '';
  document.getElementById('math-fractions-hint').textContent = '';
  document.getElementById('math-fractions-options').innerHTML = '';
  document.getElementById('math-fractions-feedback').classList.add('hidden');
  document.getElementById('math-fractions-next').classList.add('hidden');
  document.getElementById('math-fractions-progress-fill').style.width = '100%';
  const results = document.getElementById('math-fractions-results');
  results.classList.remove('hidden');
  document.getElementById('math-fractions-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('math-fractions-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'mathbig-fractions', title: 'שברים', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startMathBigFractions });
}

// Decimals Quiz
let mathDecimalsState = {};

function startMathBigDecimals() {
  const data = getData();
  const questions = [...(data.mathBigExam?.decimals || [])];
  shuffle(questions);
  mathDecimalsState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('math-decimals-results').classList.add('hidden');
  document.getElementById('math-decimals-feedback').classList.add('hidden');
  document.getElementById('math-decimals-next').classList.add('hidden');
  renderMathDecimalsQuestion();
}

function renderMathDecimalsQuestion() {
  const s = mathDecimalsState;
  if (s.current >= s.questions.length) { showMathDecimalsResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('math-decimals-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('math-decimals-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  document.getElementById('math-decimals-question').innerHTML = formatMathQuestion(q.question);
  document.getElementById('math-decimals-hint').textContent = '';
  document.getElementById('math-decimals-feedback').classList.add('hidden');
  const nextBtn = document.getElementById('math-decimals-next');
  nextBtn.classList.add('hidden');
  nextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('math-decimals-options');
  const shuffledOpts = q.options.map((opt, i) => ({ text: opt, isCorrect: i === q.correct, hint: q.hint }));
  shuffle(shuffledOpts);
  optionsDiv.innerHTML = shuffledOpts.map(opt =>
    `<button class="quiz-option" onclick="answerMathDecimals(this, ${opt.isCorrect})">${opt.text}</button>`
  ).join('');
}

function answerMathDecimals(btn, isCorrect) {
  if (mathDecimalsState.answered) return;
  mathDecimalsState.answered = true;
  if (isCorrect) {
    mathDecimalsState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const q = mathDecimalsState.questions[mathDecimalsState.current];
  const correctText = q.options[q.correct];
  const fb = document.getElementById('math-decimals-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (isCorrect ? 'correct' : 'wrong');
  fb.textContent = isCorrect ? '✅ נכון!' : `❌ התשובה הנכונה: ${correctText}`;
  if (!isCorrect && q.hint) {
    document.getElementById('math-decimals-hint').textContent = `💡 ${q.hint}`;
  }
  document.querySelectorAll('#math-decimals-options .quiz-option').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctText) b.classList.add('correct');
    if (b === btn && !isCorrect) b.classList.add('wrong');
  });
  const nextBtn = document.getElementById('math-decimals-next');
  nextBtn.classList.remove('hidden');
  nextBtn.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextMathDecimalsQuestion, nextBtn);
}

function nextMathDecimalsQuestion() {
  mathDecimalsState.current++;
  renderMathDecimalsQuestion();
}

function showMathDecimalsResults() {
  const s = mathDecimalsState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('math-decimals-question').textContent = '';
  document.getElementById('math-decimals-hint').textContent = '';
  document.getElementById('math-decimals-options').innerHTML = '';
  document.getElementById('math-decimals-feedback').classList.add('hidden');
  document.getElementById('math-decimals-next').classList.add('hidden');
  document.getElementById('math-decimals-progress-fill').style.width = '100%';
  const results = document.getElementById('math-decimals-results');
  results.classList.remove('hidden');
  document.getElementById('math-decimals-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('math-decimals-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'mathbig-decimals', title: 'מספרים עשרוניים', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startMathBigDecimals });
}

// Geometry Quiz (Math Big Exam)
let mathGeometryState = {};

function startMathBigGeometry() {
  const data = getData();
  const questions = [...(data.mathBigExam?.geometry || [])];
  shuffle(questions);
  mathGeometryState = { questions, current: 0, score: 0, answered: false };
  document.getElementById('math-geometry-results').classList.add('hidden');
  document.getElementById('math-geometry-feedback').classList.add('hidden');
  document.getElementById('math-geometry-next').classList.add('hidden');
  renderMathGeometryQuestion();
}

function renderMathGeometryQuestion() {
  const s = mathGeometryState;
  if (s.current >= s.questions.length) { showMathGeometryResults(); return; }
  const q = s.questions[s.current];
  s.answered = false;
  document.getElementById('math-geometry-counter').textContent = `${s.current + 1} / ${s.questions.length}`;
  document.getElementById('math-geometry-progress-fill').style.width = `${((s.current) / s.questions.length) * 100}%`;
  document.getElementById('math-geometry-question').innerHTML = formatMathQuestion(q.question);
  document.getElementById('math-geometry-hint').textContent = '';
  document.getElementById('math-geometry-feedback').classList.add('hidden');
  const nextBtn = document.getElementById('math-geometry-next');
  nextBtn.classList.add('hidden');
  nextBtn.classList.remove('btn-timer-fill');
  const optionsDiv = document.getElementById('math-geometry-options');
  const shuffledOpts = q.options.map((opt, i) => ({ text: opt, isCorrect: i === q.correct, hint: q.hint }));
  shuffle(shuffledOpts);
  optionsDiv.innerHTML = shuffledOpts.map(opt =>
    `<button class="quiz-option" onclick="answerMathGeometry(this, ${opt.isCorrect})">${opt.text}</button>`
  ).join('');
}

function answerMathGeometry(btn, isCorrect) {
  if (mathGeometryState.answered) return;
  mathGeometryState.answered = true;
  if (isCorrect) {
    mathGeometryState.score++;
    playSound('correct');
  } else {
    playSound('wrong');
  }
  const q = mathGeometryState.questions[mathGeometryState.current];
  const correctText = q.options[q.correct];
  const fb = document.getElementById('math-geometry-feedback');
  fb.classList.remove('hidden');
  fb.className = 'quiz-feedback ' + (isCorrect ? 'correct' : 'wrong');
  fb.textContent = isCorrect ? '✅ נכון!' : `❌ התשובה הנכונה: ${correctText}`;
  if (!isCorrect && q.hint) {
    document.getElementById('math-geometry-hint').textContent = `💡 ${q.hint}`;
  }
  document.querySelectorAll('#math-geometry-options .quiz-option').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctText) b.classList.add('correct');
    if (b === btn && !isCorrect) b.classList.add('wrong');
  });
  const nextBtn = document.getElementById('math-geometry-next');
  nextBtn.classList.remove('hidden');
  nextBtn.classList.add('btn-timer-fill');
  AutoAdvance.schedule(2000, nextMathGeometryQuestion, nextBtn);
}

function nextMathGeometryQuestion() {
  mathGeometryState.current++;
  renderMathGeometryQuestion();
}

function showMathGeometryResults() {
  const s = mathGeometryState;
  const pct = Math.round((s.score / s.questions.length) * 100);
  document.getElementById('math-geometry-question').textContent = '';
  document.getElementById('math-geometry-hint').textContent = '';
  document.getElementById('math-geometry-options').innerHTML = '';
  document.getElementById('math-geometry-feedback').classList.add('hidden');
  document.getElementById('math-geometry-next').classList.add('hidden');
  document.getElementById('math-geometry-progress-fill').style.width = '100%';
  const results = document.getElementById('math-geometry-results');
  results.classList.remove('hidden');
  document.getElementById('math-geometry-results-title').textContent = pct >= 80 ? '🎉 כל הכבוד!' : pct >= 50 ? '👍 לא רע!' : '💪 תנסה שוב!';
  document.getElementById('math-geometry-results-text').textContent = `ענית נכון על ${s.score} מתוך ${s.questions.length} (${pct}%)`;
  finishGame({ gameId: 'mathbig-geometry', title: 'גאומטריה', correct: s.score, total: s.questions.length,
               score: pct, scoreLabel: 'אחוז הצלחה', replay: startMathBigGeometry });
}

// ===== WORD MATCHING GAME =====
let matchState = {};

// Prepare a word-match round from {hebrewHint, word} pairs (up to 10, shuffled).
function setupWordMatch(pairs, restartFnName) {
  const dictWords = pairs
    .filter(w => w && w.word && w.hebrewHint)
    .map(w => ({ hebrew: w.hebrewHint, english: w.word }));
  shuffle(dictWords);
  const words = dictWords.slice(0, 10);

  const hebrewWords = words.map(w => ({ text: w.hebrew, pairId: w.english }));
  const englishWords = words.map(w => ({ text: w.english, pairId: w.english }));
  shuffle(englishWords);

  matchState = {
    hebrewWords,
    englishWords,
    selected: null,
    matched: 0,
    total: words.length,
    restartFnName
  };

  document.getElementById('match-score').textContent = '0';
  document.getElementById('match-total').textContent = words.length;
  document.getElementById('match-result').classList.add('hidden');
  document.getElementById('match-lines').innerHTML = '';
  renderMatchWords();
}

// Weekly dictation lists that have English↔Hebrew pairs (the teacher's custom list first).
function getMergedDictation() {
  const data = getData();
  const weeks = (data.dictation || []).map(w => ({ title: w.week || w.title || '', words: w.words || [] }));
  const custom = getCustomDictation();
  if (Array.isArray(custom) && custom.length) weeks.unshift({ title: 'הכתבה שבועית', words: custom });
  return weeks.filter(w => w.words.some(x => x && x.word && x.hebrewHint));
}

function startGeneralWordMatch() {
  // Use words from generalDictation pool
  setupWordMatch(getData().generalDictation || [], 'startGeneralWordMatch');
  navigate('word-match-session');
}

function startWordMatch() {
  // Use words from selected dictation week (falls back to the general word pool)
  const data = getMergedDictation();
  const weekData = data[selectedDictationWeek] || data[0];
  if (!weekData) { setupWordMatch(getData().generalDictation || [], 'startWordMatch'); return; }
  const dictWords = weekData.words.filter(w => w && w.word && w.hebrewHint).map(w => ({ hebrew: w.hebrewHint, english: w.word }));
  
  // Take up to 10 words
  shuffle(dictWords);
  const words = dictWords.slice(0, 10);
  
  const hebrewWords = words.map(w => ({ text: w.hebrew, pairId: w.english }));
  const englishWords = words.map(w => ({ text: w.english, pairId: w.english }));
  shuffle(englishWords);

  matchState = {
    hebrewWords,
    englishWords,
    selected: null,
    matched: 0,
    total: words.length
  };

  document.getElementById('match-score').textContent = '0';
  document.getElementById('match-total').textContent = words.length;
  document.getElementById('match-result').classList.add('hidden');
  document.getElementById('match-lines').innerHTML = '';
  renderMatchWords();
}

function renderMatchWords() {
  const hebrewCol = document.getElementById('match-hebrew');
  const englishCol = document.getElementById('match-english');

  hebrewCol.innerHTML = matchState.hebrewWords.map((w, i) => {
    const matched = matchState.hebrewWords[i].matched;
    return `<div class="match-word hebrew ${matched ? 'matched' : ''}" 
                 data-type="hebrew" data-index="${i}" data-pair="${w.pairId}"
                 onclick="selectMatchWord(this)">${w.text}</div>`;
  }).join('');

  englishCol.innerHTML = matchState.englishWords.map((w, i) => {
    const matched = matchState.englishWords[i].matched;
    return `<div class="match-word english ${matched ? 'matched' : ''}" 
                 data-type="english" data-index="${i}" data-pair="${w.pairId}"
                 onclick="selectMatchWord(this)">${w.text}</div>`;
  }).join('');
}

function selectMatchWord(el) {
  const type = el.dataset.type;
  const index = parseInt(el.dataset.index);
  const pair = el.dataset.pair;

  // If already matched, ignore
  if (el.classList.contains('matched')) return;

  // If nothing selected or same type selected, select this one
  if (!matchState.selected || matchState.selected.type === type) {
    // Deselect previous
    document.querySelectorAll('.match-word.selected').forEach(w => w.classList.remove('selected'));
    el.classList.add('selected');
    matchState.selected = { type, index, pair, element: el };
    return;
  }

  // Different type selected - check if match
  const prev = matchState.selected;
  
  if (prev.pair === pair) {
    // Match!
    el.classList.add('matched');
    prev.element.classList.add('matched');
    prev.element.classList.remove('selected');
    
    // Mark as matched in state
    if (prev.type === 'hebrew') {
      matchState.hebrewWords[prev.index].matched = true;
      matchState.englishWords[index].matched = true;
    } else {
      matchState.englishWords[prev.index].matched = true;
      matchState.hebrewWords[index].matched = true;
    }

    matchState.matched++;
    playSound('correct');
    document.getElementById('match-score').textContent = matchState.matched;
    matchState.selected = null;

    // Check if done
    if (matchState.matched === matchState.total) {
      T.after(showMatchResults, 500);
    }
  } else {
    // Wrong match
    matchState.mistakes = (matchState.mistakes || 0) + 1;
    playSound('wrong');
    el.classList.add('wrong');
    prev.element.classList.add('wrong');
    setTimeout(() => {
      el.classList.remove('wrong');
      prev.element.classList.remove('wrong', 'selected');
    }, 400);
    matchState.selected = null;
  }
}

function drawMatchLine(el1, el2) {
  const svg = document.getElementById('match-lines');
  const container = document.querySelector('.match-game-area');
  const rect = container.getBoundingClientRect();

  const r1 = el1.getBoundingClientRect();
  const r2 = el2.getBoundingClientRect();

  // Calculate positions relative to container
  const x1 = r1.left + r1.width / 2 - rect.left;
  const y1 = r1.top + r1.height / 2 - rect.top;
  const x2 = r2.left + r2.width / 2 - rect.left;
  const y2 = r2.top + r2.height / 2 - rect.top;

  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', x1);
  line.setAttribute('y1', y1);
  line.setAttribute('x2', x2);
  line.setAttribute('y2', y2);
  line.classList.add('match-line');
  svg.appendChild(line);
}

function showMatchResults() {
  const result = document.getElementById('match-result');
  const restartFn = matchState.restartFnName || 'startWordMatch';
  result.classList.remove('hidden');
  result.innerHTML = `
    <div class="results-emoji">🎉</div>
    <h2>כל הכבוד! חיברת את כל המילים!</h2>
    <button class="btn-primary" onclick="${restartFn}()">שחק שוב 🔄</button>
    <button class="btn-secondary" onclick="goBack()">חזרה</button>`;

  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  // wrong attempts lower the accuracy (each pair counts once)
  const attempts = matchState.total + (matchState.mistakes || 0);
  finishGame({ title: 'חבר מילים', puzzle: true, correct: matchState.total, total: matchState.total,
               pct: attempts ? (matchState.total / attempts) * 100 : 100,
               replay: typeof window[restartFn] === 'function' ? window[restartFn] : undefined });
}

// ===== ACHIEVEMENTS =====
let achievementQueue = [];
let isShowingAchievement = false;

function checkAchievements() {
  const unlocked = progress.unlockedAchievements || [];
  let newUnlocks = false;

  APP_DATA.achievements.forEach(ach => {
    if (!unlocked.includes(ach.id) && ach.check(progress)) {
      unlocked.push(ach.id);
      newUnlocks = true;
      queueAchievementToast(ach);
    }
  });

  if (newUnlocks) {
    progress.unlockedAchievements = unlocked;
    saveProgress(progress);
  }
}

function queueAchievementToast(ach) {
  achievementQueue.push(ach);
  if (!isShowingAchievement) {
    showNextAchievement();
  }
}

function showNextAchievement() {
  if (achievementQueue.length === 0) {
    isShowingAchievement = false;
    return;
  }
  
  isShowingAchievement = true;
  const ach = achievementQueue.shift();
  
  const toast = document.createElement('div');
  toast.className = 'achievement-toast';
  toast.innerHTML = `<span class="toast-icon">${ach.icon}</span><div><strong>הישג חדש!</strong><br>${ach.name}</div>`;
  document.body.appendChild(toast);
  playSound('achievement');

  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      toast.remove();
      showNextAchievement(); // Show next achievement in queue
    }, 400);
  }, 2500);
}

function renderAchievements() {
  const container = document.getElementById('achievements-container');
  const unlocked = progress.unlockedAchievements || [];

  container.innerHTML = APP_DATA.achievements.map(ach => {
    const isUnlocked = unlocked.includes(ach.id);
    return `<div class="achievement-card ${isUnlocked ? 'unlocked' : 'locked'}">
      <div class="achievement-icon">${isUnlocked ? ach.icon : '🔒'}</div>
      <div class="achievement-info">
        <div class="achievement-name">${ach.name}</div>
        <div class="achievement-desc">${ach.desc}</div>
      </div>
      ${isUnlocked ? '<span class="achievement-check">✅</span>' : ''}
    </div>`;
  }).join('');
}

// ===== PROFILE SCREEN =====
function renderProfileScreen() {
  if (profile) {
    document.getElementById('profile-avatar').textContent = profile.avatar;
    document.getElementById('profile-name').textContent = profile.name;
  }
  document.getElementById('profile-stars').textContent = progress.stars;
  document.getElementById('profile-streak').textContent = progress.streak || 0;

  const stats = document.getElementById('profile-stats');
  const subjects = [
    { key: 'hebrew', name: 'עברית', icon: '📖' },
    { key: 'english', name: 'אנגלית', icon: '🔤' },
    { key: 'math', name: 'מתמטיקה', icon: '🔢' }
  ];

  stats.innerHTML = subjects.map(subj => {
    const p = progress[subj.key];
    const totalLessons = getData()[subj.key].lessons.length;
    const readLessons = p.lessonsRead.length;
    const pct = totalLessons > 0 ? Math.round((readLessons / totalLessons) * 100) : 0;
    return `<div class="progress-subject-card">
      <div class="progress-subject-icon">${subj.icon}</div>
      <div class="progress-subject-info">
        <div class="progress-subject-name">${subj.name}</div>
        <div class="progress-bar-track"><div class="progress-bar-fill ${subj.key}" style="width:${pct}%"></div></div>
        <div class="progress-stats">📝 ${readLessons}/${totalLessons} | ❓ ${p.quizBest}% | 🃏 ${p.flashcardsCompleted}x</div>
      </div>
    </div>`;
  }).join('');

  const badges = document.getElementById('profile-badges');
  const unlocked = progress.unlockedAchievements || [];
  badges.innerHTML = APP_DATA.achievements.map(ach => {
    const has = unlocked.includes(ach.id);
    return `<div class="badge-item ${has ? '' : 'locked'}" title="${ach.name}: ${ach.desc}">
      <span>${has ? ach.icon : '🔒'}</span>
      <small>${ach.name}</small>
    </div>`;
  }).join('');
}

// ===== PROGRESS SCREEN =====
function renderProgress() {
  document.getElementById('total-stars').textContent = `⭐ ${progress.stars}`;

  const subjects = [
    { key: 'hebrew', name: 'עברית', icon: '📖', colorClass: 'hebrew' },
    { key: 'english', name: 'אנגלית', icon: '🔤', colorClass: 'english' },
    { key: 'math', name: 'מתמטיקה', icon: '🔢', colorClass: 'math' }
  ];

  const container = document.getElementById('progress-details');
  container.innerHTML = subjects.map(subj => {
    const p = progress[subj.key];
    const totalLessons = getData()[subj.key].lessons.length;
    const readLessons = p.lessonsRead.length;
    const pct = totalLessons > 0 ? Math.round((readLessons / totalLessons) * 100) : 0;

    return `<div class="progress-subject-card">
      <div class="progress-subject-icon">${subj.icon}</div>
      <div class="progress-subject-info">
        <div class="progress-subject-name">${subj.name}</div>
        <div class="progress-bar-track"><div class="progress-bar-fill ${subj.colorClass}" style="width:${pct}%"></div></div>
        <div class="progress-stats">
          📝 שיעורים: ${readLessons}/${totalLessons} |
          ❓ חידון: ${p.quizBest}% (${p.quizAttempts} ניסיונות) |
          🃏 כרטיסיות: ${p.flashcardsCompleted} פעמים
        </div>
      </div>
    </div>`;
  }).join('');

  renderLeaderboard();
}

function renderLeaderboard() {
  const lb = document.getElementById('leaderboard');
  if (!lb) return;

  const playerName = profile ? profile.name : 'תלמיד';
  const playerAvatar = profile ? profile.avatar : '🌟';

  // Simulated leaderboard (seeded by date so it's consistent within a day)
  const seed = hashCode(new Date().toDateString());
  const fakeStudents = [
    { name: 'דני', avatar: '🦁', stars: Math.abs(seed % 80) + 60 },
    { name: 'מיכל', avatar: '🦊', stars: Math.abs((seed * 3) % 80) + 50 },
    { name: 'יוסי', avatar: '🐶', stars: Math.abs((seed * 7) % 80) + 40 },
    { name: 'נועה', avatar: '🦄', stars: Math.abs((seed * 11) % 80) + 30 },
    { name: 'אורי', avatar: '🐸', stars: Math.abs((seed * 13) % 60) + 20 }
  ];

  const allPlayers = [
    ...fakeStudents,
    { name: playerName, avatar: playerAvatar, stars: progress.stars, isMe: true }
  ];

  allPlayers.sort((a, b) => b.stars - a.stars);

  lb.innerHTML = allPlayers.map((p, i) => `
    <div class="leaderboard-row ${p.isMe ? 'me' : ''}">
      <span class="lb-rank">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1)}</span>
      <span class="lb-avatar">${p.avatar}</span>
      <span class="lb-name">${p.name}${p.isMe ? ' (אני)' : ''}</span>
      <span class="lb-stars">⭐ ${p.stars}</span>
    </div>`).join('');
}

function resetProgress() {
  if (confirm('האם אתה בטוח שברצונך לאפס את כל ההתקדמות?')) {
    progress = getDefaultProgress();
    saveProgress(progress);
    if (currentScreen === 'progress') renderProgress();
    if (currentScreen === 'profile') renderProfileScreen();
    updateHomeProgress();
    updateHomeBadges();
  }
}

// ===== SETTINGS =====
function renderSettings() {
  renderThemeGrid();
  applySoundSettings(settings);
}

// ===== UTILITIES =====
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Compares a wrong-but-close typed word to the correct one letter by letter.
// Returns highlighted HTML of the user's own input (never reveals the correct letters) or null if not "close enough".
function buildCloseWordFeedbackHTML(input, correctWord) {
  const a = (input || '').toLowerCase();
  const b = (correctWord || '').toLowerCase();
  if (!a.length || a.length !== b.length) return null;

  let diffCount = 0;
  const escapeHtml = ch => ch.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = input.split('').map((ch, i) => {
    const wrong = a[i] !== b[i];
    if (wrong) diffCount++;
    return wrong
      ? `<span style="color:#e53e3e;text-decoration:underline;text-decoration-thickness:2px;font-weight:800;">${escapeHtml(ch)}</span>`
      : escapeHtml(ch);
  }).join('');

  const maxAllowedDiffs = Math.max(1, Math.ceil(b.length * 0.34));
  if (diffCount === 0 || diffCount > maxAllowedDiffs) return null;
  return html;
}

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

function getWeekNumber() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const diff = (now - start) + ((start.getTimezoneOffset() - now.getTimezoneOffset()) * 60000);
  return Math.floor(diff / (7 * 24 * 60 * 60 * 1000));
}

function getWeekDateRange(weekOffset = 0) {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() + (weekOffset * 7));
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  
  const formatDate = (d) => d.getDate().toString().padStart(2, '0');
  const formatMonth = (d) => (d.getMonth() + 1).toString().padStart(2, '0');
  
  if (startOfWeek.getMonth() === endOfWeek.getMonth()) {
    return `${formatDate(startOfWeek)}-${formatDate(endOfWeek)}.${formatMonth(endOfWeek)}`;
  } else {
    return `${formatDate(startOfWeek)}.${formatMonth(startOfWeek)}-${formatDate(endOfWeek)}.${formatMonth(endOfWeek)}`;
  }
}

// ===== CONFETTI =====
function launchConfetti() {
  const colors = ['#667eea', '#764ba2', '#f6ad55', '#48bb78', '#fc8181', '#f6e05e', '#9f7aea'];
  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('div');
    piece.classList.add('confetti-piece');
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = Math.random() * 1 + 's';
    piece.style.animationDuration = (Math.random() * 1.5 + 1.5) + 's';
    piece.style.width = (Math.random() * 8 + 6) + 'px';
    piece.style.height = (Math.random() * 8 + 6) + 'px';
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 3500);
  }
}

// ===== ADMIN SYSTEM =====
// Admin = Google account listed in Firestore admins/{uid} (created by hand in the Firebase
// console). The check that matters is enforced by Firestore rules, not by this flag.
let isAdminLoggedIn = false;

async function adminLogin() {
  const errorEl = document.getElementById('admin-login-error');
  const btn = document.getElementById('admin-google-btn');
  const fail = (msg) => { errorEl.textContent = msg; errorEl.classList.remove('hidden'); };
  errorEl.classList.add('hidden');
  if (!window.brainxAdmin) {
    fail(window.brainxCloudDisabled || window.brainxAdminInApp || BrainXCloud.isNativeApp()
      ? 'כניסת מנהל זמינה רק באתר (brainxiq.com), לא באפליקציה.'
      : 'החיבור לשרת עדיין לא מוכן. נסו שוב בעוד רגע.');
    return;
  }
  if (btn) btn.disabled = true;
  try {
    const res = await window.brainxAdmin.signIn();
    if (res.ok) {
      isAdminLoggedIn = true;
      navigate('admin-dashboard');
    } else {
      fail(`החשבון הזה אינו מורשה. מזהה לרשימת המנהלים: ${res.uid}`);
    }
  } catch (e) {
    fail('ההתחברות בוטלה או נכשלה.');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function adminLogout() {
  isAdminLoggedIn = false;
  if (window.brainxAdmin) window.brainxAdmin.signOut().catch(() => {});
  navigate('home');
}

// ===== ADMIN DICTATION MANAGEMENT =====
function getCustomDictation() {
  const stored = localStorage.getItem('brainx-weekly-dictation');
  return stored ? JSON.parse(stored) : null;
}

function saveCustomDictation(words) {
  localStorage.setItem('brainx-weekly-dictation', JSON.stringify(words));
}

function getWeeklyDictationWords() {
  const custom = getCustomDictation();
  if (custom) return custom;
  // Return default from data.js
  const data = getData();
  return data.dictation && data.dictation[0] ? data.dictation[0].words : [];
}

function loadWeekWords() {
  const words = getWeeklyDictationWords();
  const listEl = document.getElementById('admin-word-list');
  
  if (!words || !words.length) {
    listEl.innerHTML = '<p style="color:#999;text-align:center">אין מילים להכתבה</p>';
    return;
  }
  
  listEl.innerHTML = words.map((w, i) => `
    <div class="admin-word-item">
      <div class="word-text">
        <span class="english">${w.word}</span>
        <span class="hebrew">${w.hebrewHint}</span>
      </div>
      <button class="admin-word-delete" onclick="deleteWord(${i})">✕</button>
    </div>
  `).join('');
}

function addDictationWord() {
  const english = document.getElementById('admin-word-english').value.trim();
  const hebrew = document.getElementById('admin-word-hebrew').value.trim();
  
  if (!english || !hebrew) {
    alert('נא למלא את שני השדות');
    return;
  }
  
  let words = getWeeklyDictationWords();
  words = [...words, { word: english, hebrewHint: hebrew }];
  saveCustomDictation(words);
  
  document.getElementById('admin-word-english').value = '';
  document.getElementById('admin-word-hebrew').value = '';
  loadWeekWords();
}

function deleteWord(wordIndex) {
  if (!confirm('למחוק מילה זו?')) return;
  
  let words = getWeeklyDictationWords();
  words = words.filter((_, i) => i !== wordIndex);
  saveCustomDictation(words);
  loadWeekWords();
}

function clearAllDictationWords() {
  if (!confirm('למחוק את כל המילים? תוכל להוסיף מילים חדשות אחר כך.')) return;
  
  saveCustomDictation([]);
  loadWeekWords();
}

// ===== GRADE 6 DICTATION (הכתבה לכיתה ו) - CUSTOM WORD BANK =====
// Single shared, admin-editable word bank (localStorage) used by all 3 grade-6 dictation games.
function getCustomGrade6Dictation() {
  const stored = localStorage.getItem('brainx-grade6-dictation');
  return stored ? JSON.parse(stored) : null;
}

function saveCustomGrade6Dictation(words) {
  localStorage.setItem('brainx-grade6-dictation', JSON.stringify(words));
}

function getGrade6DictationWords() {
  const custom = getCustomGrade6Dictation();
  if (custom) return custom;
  return DEFAULT_GRADE6_DICTATION_WORDS;
}

function loadGrade6DictationWords() {
  const words = getGrade6DictationWords();
  const listEl = document.getElementById('admin-g6-word-list');

  if (!words || !words.length) {
    listEl.innerHTML = '<p style="color:#999;text-align:center">אין מילים להכתבה</p>';
    return;
  }

  listEl.innerHTML = words.map((w, i) => `
    <div class="admin-word-item">
      <div class="word-text">
        <span class="english">${w.word}</span>
        <span class="hebrew">${w.hebrewHint}</span>
      </div>
      <button class="admin-word-delete" onclick="deleteGrade6Word(${i})">✕</button>
    </div>
  `).join('');
}

function addGrade6DictationWord() {
  const english = document.getElementById('admin-g6-word-english').value.trim();
  const hebrew = document.getElementById('admin-g6-word-hebrew').value.trim();

  if (!english || !hebrew) {
    alert('נא למלא את שני השדות');
    return;
  }

  let words = getGrade6DictationWords();
  words = [...words, { word: english, hebrewHint: hebrew }];
  saveCustomGrade6Dictation(words);

  document.getElementById('admin-g6-word-english').value = '';
  document.getElementById('admin-g6-word-hebrew').value = '';
  loadGrade6DictationWords();
}

function deleteGrade6Word(wordIndex) {
  if (!confirm('למחוק מילה זו?')) return;

  let words = getGrade6DictationWords();
  words = words.filter((_, i) => i !== wordIndex);
  saveCustomGrade6Dictation(words);
  loadGrade6DictationWords();
}

function clearAllGrade6DictationWords() {
  if (!confirm('למחוק את כל המילים? תוכל להוסיף מילים חדשות אחר כך.')) return;

  saveCustomGrade6Dictation([]);
  loadGrade6DictationWords();
}

// ----- Game 1: Write by hearing / Hebrew meaning -----
let grade6DictWriteState = {};

function startGrade6DictWrite() {
  const words = shuffle([...getGrade6DictationWords()]);
  if (!words.length) {
    alert('אין מילים להכתבה. בקש מהמורה להוסיף מילים.');
    goBack();
    return;
  }

  grade6DictWriteState = { words, current: 0, score: 0, answered: false, tries: 0 };

  document.getElementById('grade6dw-results').classList.add('hidden');
  document.getElementById('grade6dw-feedback').classList.add('hidden');
  const wordArea = document.querySelector('#screen-grade6-dict-write .dictation-word-area');
  if (wordArea) wordArea.style.display = '';
  const counter = document.querySelector('#screen-grade6-dict-write .dictation-progress');
  if (counter) counter.style.display = '';

  renderGrade6DictWriteWord();
}

function renderGrade6DictWriteWord() {
  const s = grade6DictWriteState;
  const w = s.words[s.current];
  const total = s.words.length;
  const current = s.current + 1;

  document.getElementById('grade6dw-counter').textContent = `מילה ${current} מתוך ${total}`;
  document.getElementById('grade6dw-progress-fill').style.width = `${(current / total) * 100}%`;
  document.getElementById('grade6dw-prompt').textContent = w.hebrewHint;
  document.getElementById('grade6dw-input').value = '';
  document.getElementById('grade6dw-feedback').classList.add('hidden');
  s.answered = false;
  s.tries = 0;

  const btn = document.querySelector('#screen-grade6-dict-write .btn-primary');
  if (btn) btn.textContent = 'בדוק ✓';

  setTimeout(() => {
    speak(w.word, 'en-US');
    document.getElementById('grade6dw-input').focus();
  }, 300);
}

function speakGrade6DictWriteWord() {
  const w = grade6DictWriteState.words[grade6DictWriteState.current];
  speak(w.word, 'en-US');
}

function checkGrade6DictWrite() {
  const s = grade6DictWriteState;
  if (s.answered) {
    if (s.autoTimer) { clearTimeout(s.autoTimer); s.autoTimer = null; }
    s.current++;
    if (s.current >= s.words.length) {
      showGrade6DictWriteResults();
    } else {
      renderGrade6DictWriteWord();
    }
    return;
  }

  const w = s.words[s.current];
  const input = document.getElementById('grade6dw-input').value.trim().toLowerCase();
  const feedback = document.getElementById('grade6dw-feedback');
  const btn = document.querySelector('#screen-grade6-dict-write .btn-primary');

  if (input === w.word.toLowerCase()) {
    s.score++;
    s.answered = true;
    feedback.textContent = `✅ נכון! ${w.word}`;
    feedback.className = 'quiz-feedback correct';
    feedback.classList.remove('hidden');
    playSound('correct');
    showPointsPopup(20);
    btn.textContent = s.current < s.words.length - 1 ? 'הבא →' : 'סיום ←';
    // Auto-advance to the next word after a correct answer
    s.autoTimer = setTimeout(() => checkGrade6DictWrite(), 1500);
  } else {
    s.tries++;
    playSound('wrong');

    if (s.tries < 2) {
      const closeHTML = buildCloseWordFeedbackHTML(input, w.word);
      if (closeHTML) {
        feedback.innerHTML = `❗ כמעט! האות המודגשת לא נכונה: <span dir="ltr" style="font-family:monospace;font-size:1.2rem;letter-spacing:2px;">${closeHTML}</span>`;
      } else {
        feedback.textContent = '❌ לא נכון, נסה שוב!';
      }
      feedback.className = 'quiz-feedback wrong';
      feedback.classList.remove('hidden');
      document.getElementById('grade6dw-input').value = '';
      document.getElementById('grade6dw-input').focus();
    } else {
      s.answered = true;
      feedback.textContent = `❌ התשובה הנכונה: ${w.word}`;
      feedback.className = 'quiz-feedback wrong';
      feedback.classList.remove('hidden');
      btn.textContent = s.current < s.words.length - 1 ? 'הבא →' : 'סיום ←';
    }
  }
}

function showGrade6DictWriteResults() {
  const s = grade6DictWriteState;
  const score = s.score;
  const total = s.words.length;
  const percent = Math.round((score / total) * 100);
  const stars = getStarsRating(percent);

  progress.dictationsCompleted = (progress.dictationsCompleted || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'grade6-dict-write', title: 'הכתבה - שמיעה', correct: score, total,
               score: percent, scoreLabel: 'אחוז הצלחה' });

  const wordArea = document.querySelector('#screen-grade6-dict-write .dictation-word-area');
  if (wordArea) wordArea.style.display = 'none';
  const counter = document.querySelector('#screen-grade6-dict-write .dictation-progress');
  if (counter) counter.style.display = 'none';
  document.getElementById('grade6dw-feedback').classList.add('hidden');

  const results = document.getElementById('grade6dw-results');
  results.classList.remove('hidden');
  results.innerHTML = `
    <div class="compact-result">
      <span class="result-emoji">${percent >= 80 ? '🏆' : percent >= 50 ? '🌟' : '💪'}</span>
      <div class="result-text"><strong>${percent >= 80 ? 'מצוין!' : percent >= 50 ? 'כל הכבוד!' : 'המשך לתרגל!'}</strong></div>
      <div class="result-stars">${renderStars(stars)}</div>
      <div class="result-score">${percent}%</div>
      <p>${score} מתוך ${total} מילים +${score * 2} ⭐</p>
      <div class="result-btns">
        <button class="btn-sm btn-primary" onclick="startGrade6DictWrite()">🔄 שוב</button>
        <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
      </div>
    </div>`;
}

// ----- Game 2: Complete the word (masked letters) -----
let grade6DictCompleteState = {};

// Reveals the 1st, 4th, 7th... letters and masks the rest, e.g. "raise" -> "r**s*"
function maskGrade6Word(word) {
  return word.split('').map((ch, i) => (ch === ' ' ? ' ' : (i % 3 === 0 ? ch : '*'))).join('');
}

function startGrade6DictComplete() {
  const words = shuffle([...getGrade6DictationWords()]);
  if (!words.length) {
    alert('אין מילים למשחק. בקש מהמורה להוסיף מילים.');
    goBack();
    return;
  }

  grade6DictCompleteState = { words, current: 0, score: 0, answered: false, tries: 0 };

  document.getElementById('grade6c-results').classList.add('hidden');
  document.getElementById('grade6c-feedback').classList.add('hidden');
  const wordArea = document.querySelector('#screen-grade6-dict-complete .dictation-word-area');
  if (wordArea) wordArea.style.display = '';
  const counter = document.querySelector('#screen-grade6-dict-complete .dictation-progress');
  if (counter) counter.style.display = '';

  renderGrade6DictCompleteWord();
}

function renderGrade6DictCompleteWord() {
  const s = grade6DictCompleteState;
  const w = s.words[s.current];
  const total = s.words.length;
  const current = s.current + 1;

  document.getElementById('grade6c-counter').textContent = `מילה ${current} מתוך ${total}`;
  document.getElementById('grade6c-progress-fill').style.width = `${(current / total) * 100}%`;
  document.getElementById('grade6c-prompt').textContent = w.hebrewHint;
  document.getElementById('grade6c-pattern').textContent = maskGrade6Word(w.word);
  document.getElementById('grade6c-input').value = '';
  document.getElementById('grade6c-feedback').classList.add('hidden');
  s.answered = false;
  s.tries = 0;

  const btn = document.querySelector('#screen-grade6-dict-complete .btn-primary');
  if (btn) btn.textContent = 'בדוק ✓';

  document.getElementById('grade6c-input').focus();
}

function speakGrade6DictCompleteWord() {
  const w = grade6DictCompleteState.words[grade6DictCompleteState.current];
  speak(w.word, 'en-US');
}

function checkGrade6DictComplete() {
  const s = grade6DictCompleteState;
  if (s.answered) {
    if (s.autoTimer) { clearTimeout(s.autoTimer); s.autoTimer = null; }
    s.current++;
    if (s.current >= s.words.length) {
      showGrade6DictCompleteResults();
    } else {
      renderGrade6DictCompleteWord();
    }
    return;
  }

  const w = s.words[s.current];
  const input = document.getElementById('grade6c-input').value.trim().toLowerCase();
  const feedback = document.getElementById('grade6c-feedback');
  const btn = document.querySelector('#screen-grade6-dict-complete .btn-primary');

  if (input === w.word.toLowerCase()) {
    s.score++;
    s.answered = true;
    document.getElementById('grade6c-pattern').textContent = w.word;
    feedback.textContent = `✅ נכון! ${w.word}`;
    feedback.className = 'quiz-feedback correct';
    feedback.classList.remove('hidden');
    playSound('correct');
    showPointsPopup(20);
    btn.textContent = s.current < s.words.length - 1 ? 'הבא →' : 'סיום ←';
    // Auto-advance to the next word after a correct answer
    s.autoTimer = setTimeout(() => checkGrade6DictComplete(), 1500);
  } else {
    s.tries++;
    playSound('wrong');

    if (s.tries < 2) {
      const closeHTML = buildCloseWordFeedbackHTML(input, w.word);
      if (closeHTML) {
        feedback.innerHTML = `❗ כמעט! האות המודגשת לא נכונה: <span dir="ltr" style="font-family:monospace;font-size:1.2rem;letter-spacing:2px;">${closeHTML}</span>`;
      } else {
        feedback.textContent = '❌ לא נכון, נסה שוב!';
      }
      feedback.className = 'quiz-feedback wrong';
      feedback.classList.remove('hidden');
      document.getElementById('grade6c-input').value = '';
      document.getElementById('grade6c-input').focus();
    } else {
      s.answered = true;
      document.getElementById('grade6c-pattern').textContent = w.word;
      feedback.textContent = `❌ התשובה הנכונה: ${w.word}`;
      feedback.className = 'quiz-feedback wrong';
      feedback.classList.remove('hidden');
      btn.textContent = s.current < s.words.length - 1 ? 'הבא →' : 'סיום ←';
    }
  }
}

function showGrade6DictCompleteResults() {
  const s = grade6DictCompleteState;
  const score = s.score;
  const total = s.words.length;
  const percent = Math.round((score / total) * 100);
  const stars = getStarsRating(percent);

  progress.gamesPlayed = (progress.gamesPlayed || 0) + 1;
  saveProgress(progress);
  finishGame({ gameId: 'grade6-dict-complete', title: 'השלם את המילה', correct: score, total,
               score: percent, scoreLabel: 'אחוז הצלחה' });

  const wordArea = document.querySelector('#screen-grade6-dict-complete .dictation-word-area');
  if (wordArea) wordArea.style.display = 'none';
  const counter = document.querySelector('#screen-grade6-dict-complete .dictation-progress');
  if (counter) counter.style.display = 'none';
  document.getElementById('grade6c-feedback').classList.add('hidden');

  const results = document.getElementById('grade6c-results');
  results.classList.remove('hidden');
  results.innerHTML = `
    <div class="compact-result">
      <span class="result-emoji">${percent >= 80 ? '🏆' : percent >= 50 ? '🌟' : '💪'}</span>
      <div class="result-text"><strong>${percent >= 80 ? 'מצוין!' : percent >= 50 ? 'כל הכבוד!' : 'המשך לתרגל!'}</strong></div>
      <div class="result-stars">${renderStars(stars)}</div>
      <div class="result-score">${percent}%</div>
      <p>${score} מתוך ${total} מילים +${score * 2} ⭐</p>
      <div class="result-btns">
        <button class="btn-sm btn-primary" onclick="startGrade6DictComplete()">🔄 שוב</button>
        <button class="btn-sm btn-secondary" onclick="goBack()">← חזרה</button>
      </div>
    </div>`;
}

// ----- Game 3: Match word to Hebrew meaning (reuses the existing match screen/engine) -----
function startGrade6WordMatch() {
  const pool = getGrade6DictationWords().map(w => ({ hebrew: w.hebrewHint, english: w.word }));
  shuffle(pool);
  const words = pool.slice(0, Math.min(10, pool.length));

  const hebrewWords = words.map(w => ({ text: w.hebrew, pairId: w.english }));
  const englishWords = words.map(w => ({ text: w.english, pairId: w.english }));
  shuffle(englishWords);

  matchState = {
    hebrewWords,
    englishWords,
    selected: null,
    matched: 0,
    total: words.length,
    restartFnName: 'startGrade6WordMatch'
  };

  document.getElementById('match-score').textContent = '0';
  document.getElementById('match-total').textContent = words.length;
  document.getElementById('match-result').classList.add('hidden');
  document.getElementById('match-lines').innerHTML = '';
  renderMatchWords();

  navigate('grade6-word-match');
}

// ===== FIREBASE CLOUD SYNC =====
// Sync user data to Firestore for analytics

function getDeviceId() {
  let deviceId = localStorage.getItem('brainx-device-id');
  if (!deviceId) {
    deviceId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('brainx-device-id', deviceId);
  }
  return deviceId;
}

// Each profile keeps a generated public nickname ("שועל 37"); the real name never leaves the device.
function ensurePublicTag(user) {
  if (!user) return null;
  if (!user.publicTag) {
    user.publicTag = BrainXCloud.makeTag(user.avatar);
    updateUser(user.id, { publicTag: user.publicTag });
  }
  return user;
}

// Private cloud copy of a profile's progress summary (no name), readable only by this
// device's anonymous account and the admin. Debounced: progress saves happen often.
const cloudSyncTimers = {};
function scheduleProfileSync(userId, delay = 2500) {
  if (!userId) return;
  clearTimeout(cloudSyncTimers[userId]);
  cloudSyncTimers[userId] = setTimeout(() => syncProfileToCloud(userId), delay);
}

async function syncProfileToCloud(userId) {
  if (!window.firebaseReady || !window.firebaseDB || !window.firebaseUid || !userId) return;
  const user = ensurePublicTag(getUserById(userId));
  if (!user) return;
  try {
    const p = userId === currentUserId ? progress : loadProgressForUser(userId);
    const ref = window.firebaseDoc(window.firebaseDB, 'devices', window.firebaseUid, 'profiles', userId);
    const docData = BrainXCloud.buildProfileDoc({ user, progress: p, serverTimestamp: window.firebaseServerTimestamp });
    try {
      await window.firebaseSetDoc(ref, docData);
    } catch (e) {
      // rules published before createdAt was allowed → sync without it rather than not at all
      if (!('createdAt' in docData) || e?.code !== 'permission-denied') throw e;
      const { createdAt, ...withoutCreated } = docData;
      await window.firebaseSetDoc(ref, withoutCreated);
    }
  } catch (error) {
    console.error('Cloud sync error:', error);
  }
}

// Deleting a profile on the device also deletes its private cloud copy.
async function deleteProfileFromCloud(userId) {
  if (!window.firebaseReady || !window.firebaseDB || !window.firebaseUid || !userId) return;
  try {
    await window.firebaseDeleteDoc(window.firebaseDoc(window.firebaseDB, 'devices', window.firebaseUid, 'profiles', userId));
  } catch (error) {
    console.error('Cloud delete error:', error);
  }
}

// Hook into existing save functions
const originalSaveProgress = saveProgress;
saveProgress = function(p) {
  originalSaveProgress(p);
  if (currentUserId) scheduleProfileSync(currentUserId);
};

const originalSaveProfileData = saveProfileData;
saveProfileData = function(prof) {
  originalSaveProfileData(prof);
  if (currentUserId && prof) scheduleProfileSync(currentUserId, 500);
};

// Sync on app load when Firebase is ready
window.addEventListener('firebaseReady', () => {
  if (currentUserId) scheduleProfileSync(currentUserId, 500);
});

// Admin Analytics Dashboard
async function loadAnalytics() {
  const tableEl = document.getElementById('analytics-table');
  const updateEl = document.getElementById('analytics-last-update');
  
  const adminDb = window.brainxAdmin && window.brainxAdmin.isSignedIn() ? window.brainxAdmin.db : null;
  if (!adminDb) {
    tableEl.innerHTML = '<div style="text-align: center; padding: 30px; color: #e74c3c;">יש להתחבר כמנהל עם Google.</div>';
    return;
  }
  
  tableEl.innerHTML = '<div style="text-align: center; padding: 30px; color: #666;">⏳ טוען נתונים...</div>';
  
  try {
    // Get users
    // v2: private profiles of every device (nickname only) — readable only with admin rights
    const profilesSnapshot = await window.firebaseGetDocs(window.firebaseCollectionGroup(adminDb, 'profiles'));
    // legacy (pre-v71) collections, still read during the transition
    const usersSnapshot = await window.firebaseGetDocs(window.firebaseCollection(adminDb, 'users'));
    const users = {};
    usersSnapshot.forEach(doc => {
      const data = doc.data();
      users[data.userId] = data;
    });
    
    // Get progress
    const progressSnapshot = await window.firebaseGetDocs(window.firebaseCollection(adminDb, 'progress'));
    const progressList = [];
    let totalStars = 0;
    let totalGames = 0;
    let totalQuizzes = 0;
    
    // a Firestore Timestamp, a Date or ms → ms (0 when unknown)
    const toMs = v => (v && typeof v.toMillis === 'function') ? v.toMillis()
      : (v instanceof Date) ? v.getTime() : (Number(v) || 0);

    progressSnapshot.forEach(doc => {
      const data = doc.data();
      const u = users[data.userId] || {};
      progressList.push({ ...data, userName: `${data.userName || ''} (גרסה ישנה)`,
                          joinedMs: toMs(u.createdAt), activeMs: toMs(data.lastUpdated || u.lastSeen) });
      totalStars += data.stars || 0;
      totalGames += data.gamesPlayed || 0;
      totalQuizzes += (data.quizAttempts?.hebrew || 0) + 
                     (data.quizAttempts?.english || 0) + 
                     (data.quizAttempts?.math || 0);
    });
    
    profilesSnapshot.forEach(doc => {
      const d = doc.data();
      progressList.push({ userId: doc.id, userName: d.tag, avatar: d.avatar, stars: d.stars, streak: d.streak,
                          gamesPlayed: d.gamesPlayed, quizAttempts: d.quizAttempts, achievements: d.achievements,
                          joinedMs: toMs(d.createdAt), activeMs: toMs(d.updatedAt) });
      totalStars += d.stars || 0;
      totalGames += d.gamesPlayed || 0;
      totalQuizzes += (d.quizAttempts?.hebrew || 0) + (d.quizAttempts?.english || 0) + (d.quizAttempts?.math || 0);
    });

    const weekAgo = Date.now() - 7 * 86400000;
    document.getElementById('stat-users').textContent = progressList.length || Object.keys(users).length;
    document.getElementById('stat-stars').textContent = totalStars;
    document.getElementById('stat-games').textContent = totalGames;
    document.getElementById('stat-quizzes').textContent = totalQuizzes;
    document.getElementById('stat-new-7').textContent = progressList.filter(p => p.joinedMs >= weekAgo).length;
    document.getElementById('stat-active-7').textContent = progressList.filter(p => p.activeMs >= weekAgo).length;
    updateEl.textContent = 'עודכן: ' + new Date().toLocaleString('he-IL');

    analyticsRows = progressList.map(p => ({ ...p, legacyUser: users[p.userId] || {} }));
    renderAnalyticsTable();
    
  } catch (error) {
    console.error('Analytics error:', error);
    tableEl.innerHTML = `<div style="text-align: center; padding: 30px; color: #e74c3c;">שגיאה: ${error.message}</div>`;
  }
}

let analyticsRows = [];

function renderAnalyticsTable() {
  const tableEl = document.getElementById('analytics-table');
  if (!tableEl) return;
  if (!analyticsRows.length) {
    tableEl.innerHTML = '<div style="text-align: center; padding: 30px; color: #666;">אין נתונים עדיין</div>';
    return;
  }
  const sortBy = document.getElementById('analytics-sort')?.value || 'joined';
  const key = { joined: 'joinedMs', active: 'activeMs', stars: 'stars' }[sortBy] || 'joinedMs';
  const rows = [...analyticsRows].sort((a, b) => (Number(b[key]) || 0) - (Number(a[key]) || 0));
  const fmt = ms => ms ? new Date(ms).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' }) : '—';
  const th = (t, align = 'center') => `<th style="padding: 10px; text-align: ${align}; border-bottom: 2px solid #dee2e6;">${t}</th>`;
  const td = (v, extra = '') => `<td style="padding: 10px; text-align: center;${extra}">${v}</td>`;

  let html = `<table style="width: 100%; border-collapse: collapse; font-size: 0.9rem;"><thead><tr style="background: #f8f9fa;">
    ${th('משתמש', 'right')}${th('🆕 הצטרף')}${th('🟢 פעיל')}${th('⭐')}${th('🔥')}${th('🎮')}${th('חידונים')}${th('🏆')}
  </tr></thead><tbody>`;
  rows.forEach((p, index) => {
    const user = p.legacyUser || {};
    const medal = sortBy === 'stars' ? (index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '') : '';
    html += `<tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 10px; text-align: right;">${medal} <span style="font-size: 1.2rem;">${escapeText(p.avatar || user.avatar || '👤')}</span>
        ${escapeText(p.userName || user.name || 'לא ידוע')}</td>
      ${td(fmt(p.joinedMs), ' font-size: 0.8rem; white-space: nowrap;')}
      ${td(fmt(p.activeMs), ' font-size: 0.8rem; white-space: nowrap;')}
      ${td(`<span style="background: #ffd700; padding: 2px 8px; border-radius: 10px;">${Number(p.stars) || 0}</span>`)}
      ${td(`<span style="background: #ff6b6b; color: white; padding: 2px 8px; border-radius: 10px;">${Number(p.streak) || 0}</span>`)}
      ${td(Number(p.gamesPlayed) || 0)}
      ${td(`עב:${Number(p.quizAttempts?.hebrew) || 0} אנ:${Number(p.quizAttempts?.english) || 0} מת:${Number(p.quizAttempts?.math) || 0}`, ' font-size: 0.75rem;')}
      ${td(Array.isArray(p.achievements) ? p.achievements.length : 0)}
    </tr>`;
  });
  tableEl.innerHTML = html + '</tbody></table>';
}

// ===== ENGLISH TEST – JUNE 2026 =====

const ET_PART_META = {
  time:         { icon: '🕐', title: 'Part A – Telling Time',           pts: 20, color: 'linear-gradient(135deg,#e3f2fd,#bbdefb)' },
  pronouns:     { icon: '🔤', title: 'Part B – Possessive Pronouns',     pts: 15, color: 'linear-gradient(135deg,#f3e5f5,#e1bee7)' },
  grammar:      { icon: '✏️', title: 'Part C – Grammar & Writing',       pts: 25, color: 'linear-gradient(135deg,#e8f5e9,#c8e6c9)' },
  prepositions: { icon: '📍', title: 'Part D – Prepositions',            pts: 15, color: 'linear-gradient(135deg,#fff3e0,#ffe0b2)' },
  reading:      { icon: '📖', title: 'Part E – Reading Comprehension',   pts: 25, color: 'linear-gradient(135deg,#fce4ec,#f8bbd0)' }
};

let etQuizState = {};
let etReadingState = {};
let etCurrentTestId = 1;
let etMenuRoute = 'english-test-0626';

function etGetAllQuestions() {
  if (etCurrentTestId === 2) return ET_QUESTIONS_G6_2;
  if (etCurrentTestId === 3) return ET_QUESTIONS_G6_3;
  if (etCurrentTestId === 4) return ET_QUESTIONS_G6_4;
  if (etCurrentTestId === 5) return ET_QUESTIONS_G6_5;
  if (etCurrentTestId === 6) return ET_QUESTIONS_G6_6;
  return ET_QUESTIONS_G6_1;
}
function etGetReadingPassage() {
  if (etCurrentTestId === 2) return ET_READING_PASSAGE_G6_2;
  if (etCurrentTestId === 3) return ET_READING_PASSAGE_G6_3;
  if (etCurrentTestId === 4) return ET_READING_PASSAGE_G6_4;
  if (etCurrentTestId === 5) return ET_READING_PASSAGE_G6_5;
  if (etCurrentTestId === 6) return ET_READING_PASSAGE_G6_6;
  return ET_READING_PASSAGE_G6_1;
}
function navigateBackToETMenu() { navigate(etMenuRoute); }

function etGetScores() {
  return JSON.parse(localStorage.getItem(`etScores-${profile?.grade === 6 ? 'g6-' : ''}${etCurrentTestId}-${currentUserId}`) || '{}');
}
function etSaveScore(partId, score) {
  const map = etGetScores();
  map[partId] = score;
  localStorage.setItem(`etScores-${profile?.grade === 6 ? 'g6-' : ''}${etCurrentTestId}-${currentUserId}`, JSON.stringify(map));
}

function updateETMenu() {
  const testTitles = { 1: 'English Test – June 2026', 2: 'English Test – July 2026', 3: 'English Test – August 2026', 4: 'English Test – September 2026', 5: 'English Test – October 2026', 6: 'English Test – November 2026' };
  const h2 = document.querySelector('#screen-english-test-0626 h2');
  if (h2) h2.textContent = `📋 ${testTitles[etCurrentTestId]}`;
  const parts = Object.keys(ET_PART_META);
  const scoreMap = etGetScores();
  let totalScore = 0, totalMax = 0, doneCount = 0;

  let gridHTML = '';
  parts.forEach(id => {
    const meta = ET_PART_META[id];
    const score = scoreMap[id];
    const done = score !== undefined;
    if (done) { totalScore += score; doneCount++; }
    totalMax += meta.pts;
    const badge = done
      ? `<span style="color:#2e7d32;font-weight:700;font-size:0.95rem;">✅ ${score} / ${meta.pts} pts</span>`
      : `<span style="color:#666;">${meta.pts} pts</span>`;
    gridHTML += `
    <button class="feature-card" style="background:${meta.color};" onclick="navigate('et-${id}')">
      <div class="feature-icon" style="font-size:2rem">${meta.icon}</div>
      <div class="feature-name" style="font-size:0.95rem;">${meta.title}</div>
      <div class="feature-desc">${badge}</div>
    </button>`;
  });

  const gridEl = document.getElementById('et-parts-grid');
  if (gridEl) gridEl.innerHTML = gridHTML;

  const totalEl = document.getElementById('et-total-score');
  if (totalEl) {
    if (doneCount > 0) {
      const pct = Math.round((totalScore / totalMax) * 100);
      totalEl.textContent = `Total Score: ${totalScore} / ${totalMax}  (${pct}%)`;
      totalEl.style.display = '';
    } else {
      totalEl.style.display = 'none';
    }
  }
}

function startETPart(partId) {
  const qs = etGetAllQuestions()[partId];
  const meta = ET_PART_META[partId];
  etQuizState = { partId, questions: qs, current: 0, correct: 0, answered: false, maxPts: meta.pts };

  const p = 'et-' + partId + '-';
  const progressFill = document.getElementById(p + 'progress-fill');
  const counter      = document.getElementById(p + 'counter');
  const results      = document.getElementById(p + 'results');
  const feedback     = document.getElementById(p + 'feedback');
  const nextBtn      = document.getElementById(p + 'next');
  const qEl          = document.getElementById(p + 'question');
  const optEl        = document.getElementById(p + 'options');
  const hintEl       = document.getElementById(p + 'hint');

  if (progressFill) progressFill.style.width = '0%';
  if (results)      { results.classList.add('hidden'); }
  if (feedback)     feedback.classList.add('hidden');
  if (nextBtn)      nextBtn.classList.add('hidden');
  if (qEl)          qEl.style.display = '';
  if (optEl)        optEl.style.display = '';
  if (hintEl)       { hintEl.style.display = 'none'; }

  const quizHeader = document.querySelector('#screen-et-' + partId + ' .quiz-header');
  if (quizHeader) quizHeader.style.display = '';

  renderETQuestion();
}

function renderETQuestion() {
  const { partId, questions, current } = etQuizState;
  const p = 'et-' + partId + '-';
  const q = questions[current];
  const total = questions.length;

  const progressFill = document.getElementById(p + 'progress-fill');
  if (progressFill) progressFill.style.width = `${(current / total) * 100}%`;
  const counter = document.getElementById(p + 'counter');
  if (counter) counter.textContent = `Question ${current + 1} of ${total}`;

  const qEl = document.getElementById(p + 'question');
  if (qEl) qEl.innerHTML = q.q.replace(/\n/g, '<br>');

  const hintEl = document.getElementById(p + 'hint');
  if (hintEl) {
    if (q.hint) { hintEl.textContent = q.hint; hintEl.style.display = ''; }
    else        { hintEl.style.display = 'none'; }
  }

  const optEl = document.getElementById(p + 'options');
  if (optEl) {
    optEl.innerHTML = q.options.map((opt, i) =>
      `<button class="quiz-option" onclick="answerETQuestion(${i})">${opt}</button>`
    ).join('');
  }

  const feedback = document.getElementById(p + 'feedback');
  const nextBtn  = document.getElementById(p + 'next');
  if (feedback) feedback.classList.add('hidden');
  if (nextBtn)  nextBtn.classList.add('hidden');

  etQuizState.answered = false;
}

function answerETQuestion(idx) {
  if (etQuizState.answered) return;
  etQuizState.answered = true;

  const { partId, questions, current } = etQuizState;
  const p = 'et-' + partId + '-';
  const q = questions[current];
  const isCorrect = idx === q.ans;

  if (isCorrect) { etQuizState.correct++; playSound('correct'); }
  else           { playSound('wrong'); }

  const optEl = document.getElementById(p + 'options');
  if (optEl) {
    optEl.querySelectorAll('.quiz-option').forEach((btn, i) => {
      btn.disabled = true;
      if (i === q.ans) btn.classList.add('correct');
      else if (i === idx) btn.classList.add('wrong');
    });
  }

  const feedback = document.getElementById(p + 'feedback');
  if (feedback) {
    feedback.classList.remove('hidden', 'correct', 'wrong');
    feedback.classList.add(isCorrect ? 'correct' : 'wrong');
    feedback.textContent = isCorrect
      ? '✓  Correct!  Well done!'
      : `✗  The correct answer is:  "${q.options[q.ans]}"`;
  }

  const nextBtn = document.getElementById(p + 'next');
  if (nextBtn) nextBtn.classList.remove('hidden');
}

function nextETQuestion(partId) {
  etQuizState.current++;
  if (etQuizState.current >= etQuizState.questions.length) showETResults(partId);
  else renderETQuestion();
}

function showETResults(partId) {
  const { correct, questions, maxPts } = etQuizState;
  const total = questions.length;
  const score = Math.round((correct / total) * maxPts);
  etSaveScore(partId, score);

  const p = 'et-' + partId + '-';
  const quizHeader = document.querySelector('#screen-et-' + partId + ' .quiz-header');
  const qEl    = document.getElementById(p + 'question');
  const hintEl = document.getElementById(p + 'hint');
  const optEl  = document.getElementById(p + 'options');
  const fb     = document.getElementById(p + 'feedback');
  const nxt    = document.getElementById(p + 'next');

  if (quizHeader) quizHeader.style.display = 'none';
  if (qEl)    qEl.style.display    = 'none';
  if (hintEl) hintEl.style.display = 'none';
  if (optEl)  optEl.style.display  = 'none';
  if (fb)     fb.classList.add('hidden');
  if (nxt)    nxt.classList.add('hidden');

  const pct   = Math.round((correct / total) * 100);
  const emoji = pct >= 90 ? '🌟' : pct >= 75 ? '😊' : pct >= 60 ? '👍' : '💪';

  const titleEl = document.getElementById(p + 'results-title');
  const textEl  = document.getElementById(p + 'results-text');
  const keyEl   = document.getElementById(p + 'answer-key');
  const resEl   = document.getElementById(p + 'results');

  if (titleEl) titleEl.textContent = `${emoji}  ${score} / ${maxPts} points`;
  if (textEl)  textEl.textContent  = `${correct} out of ${total} correct  (${pct}%)`;

  if (keyEl) {
    let kh = `<div class="et-answer-key">
      <h3>📋 Answer Key – ${ET_PART_META[partId].title}</h3>`;
    questions.forEach((q, i) => {
      kh += `<div class="et-key-row">
        <span class="et-key-num">Q${i + 1}</span>
        <span class="et-key-ans">${q.options[q.ans]}</span>
      </div>`;
    });
    kh += '</div>';
    keyEl.innerHTML = kh;
  }

  if (resEl) resEl.classList.remove('hidden');
  finishGame({ gameId: `et${etCurrentTestId}-${partId}`, title: ET_PART_META[partId].title, correct, total,
               score, scoreLabel: `מתוך ${maxPts} נק׳`, replay: () => restartETPart(partId) });
}

function restartETPart(partId) {
  const p = 'et-' + partId + '-';
  const quizHeader = document.querySelector('#screen-et-' + partId + ' .quiz-header');
  const qEl    = document.getElementById(p + 'question');
  const hintEl = document.getElementById(p + 'hint');
  const optEl  = document.getElementById(p + 'options');
  const resEl  = document.getElementById(p + 'results');

  if (quizHeader) quizHeader.style.display = '';
  if (qEl)    qEl.style.display    = '';
  if (hintEl) hintEl.style.display = 'none';
  if (optEl)  optEl.style.display  = '';
  if (resEl)  resEl.classList.add('hidden');

  startETPart(partId);
}

// --- Part E Reading ---

function startETReading() {
  etReadingState = { phase: 'passage', current: 0, correct: 0, answered: false };

  const passageEl = document.getElementById('et-reading-passage');
  if (passageEl) {
    let html = '';
    etGetReadingPassage().forEach(block => {
      if (block.heading) html += `<h3 style="margin-bottom:12px;color:#0d47a1;font-size:1.1rem;">${block.heading}</h3>`;
      if (block.text)    html += `<p style="margin-bottom:12px;">${block.text}</p>`;
    });
    passageEl.innerHTML = html;
  }

  document.getElementById('et-reading-passage-area').classList.remove('hidden');
  document.getElementById('et-reading-quiz-area').classList.add('hidden');
  document.getElementById('et-reading-results').classList.add('hidden');
}

function startETReadingQuestions() {
  etReadingState.phase = 'quiz';
  etReadingState.current = 0;
  etReadingState.correct = 0;

  document.getElementById('et-reading-passage-area').classList.add('hidden');
  document.getElementById('et-reading-quiz-area').classList.remove('hidden');

  renderETReadingQuestion();
}

function renderETReadingQuestion() {
  const questions = etGetAllQuestions().reading;
  const { current } = etReadingState;
  const q = questions[current];
  const total = questions.length;

  const progressFill = document.getElementById('et-reading-progress-fill');
  if (progressFill) progressFill.style.width = `${(current / total) * 100}%`;
  const counter = document.getElementById('et-reading-counter');
  if (counter) counter.textContent = `Question ${current + 1} of ${total}`;

  const typeEl = document.getElementById('et-reading-type');
  if (typeEl) {
    const labels = { mc: '🔵 Multiple Choice', sa: '📝 Short Answer', tf: '✅ True / False' };
    typeEl.textContent = labels[q.type] || '';
  }

  const qEl = document.getElementById('et-reading-question');
  if (qEl) qEl.innerHTML = q.q.replace(/\n/g, '<br>');

  const optEl = document.getElementById('et-reading-options');
  if (optEl) {
    optEl.innerHTML = q.options.map((opt, i) =>
      `<button class="quiz-option" onclick="answerETReading(${i})">${opt}</button>`
    ).join('');
  }

  const fb  = document.getElementById('et-reading-feedback');
  const nxt = document.getElementById('et-reading-next');
  if (fb)  fb.classList.add('hidden');
  if (nxt) nxt.classList.add('hidden');

  etReadingState.answered = false;
}

function answerETReading(idx) {
  if (etReadingState.answered) return;
  etReadingState.answered = true;

  const q = etGetAllQuestions().reading[etReadingState.current];
  const isCorrect = idx === q.ans;

  if (isCorrect) { etReadingState.correct++; playSound('correct'); }
  else           { playSound('wrong'); }

  const optEl = document.getElementById('et-reading-options');
  if (optEl) {
    optEl.querySelectorAll('.quiz-option').forEach((btn, i) => {
      btn.disabled = true;
      if (i === q.ans) btn.classList.add('correct');
      else if (i === idx) btn.classList.add('wrong');
    });
  }

  const fb = document.getElementById('et-reading-feedback');
  if (fb) {
    fb.classList.remove('hidden', 'correct', 'wrong');
    fb.classList.add(isCorrect ? 'correct' : 'wrong');
    fb.textContent = isCorrect
      ? '✓  Correct!  Well done!'
      : `✗  The correct answer is:  "${q.options[q.ans]}"`;
  }

  const nxt = document.getElementById('et-reading-next');
  if (nxt) nxt.classList.remove('hidden');
}

function nextETReadingQuestion() {
  etReadingState.current++;
  if (etReadingState.current >= etGetAllQuestions().reading.length) showETReadingResults();
  else renderETReadingQuestion();
}

function showETReadingResults() {
  const readingQs = etGetAllQuestions().reading;
  const { correct } = etReadingState;
  const total = readingQs.length;
  const maxPts = 25;
  const score = Math.round((correct / total) * maxPts);
  etSaveScore('reading', score);

  document.getElementById('et-reading-quiz-area').classList.add('hidden');

  const pct   = Math.round((correct / total) * 100);
  const emoji = pct >= 90 ? '🌟' : pct >= 75 ? '😊' : pct >= 60 ? '👍' : '💪';

  let keyHTML = `<div class="et-answer-key">
    <h3>📋 Answer Key – Part E: Reading Comprehension</h3>`;
  readingQs.forEach((q, i) => {
    keyHTML += `<div class="et-key-row">
      <span class="et-key-num">Q${i + 1}</span>
      <span class="et-key-ans">${q.options[q.ans]}</span>
    </div>`;
  });
  keyHTML += '</div>';

  const resEl = document.getElementById('et-reading-results');
  resEl.innerHTML = `
    <div class="results-emoji">${emoji}</div>
    <h2 style="direction:ltr;">${score} / ${maxPts} points</h2>
    <p style="direction:ltr; margin-bottom:12px;">${correct} out of ${total} correct &nbsp;(${pct}%)</p>
    ${keyHTML}
    <button class="btn-primary" onclick="startETReading()" style="margin-top:16px;">Try Again 🔄</button>
    <button class="btn-secondary" onclick="navigateBackToETMenu()" style="margin-top:8px;">← Back to Menu</button>
  `;
  resEl.classList.remove('hidden');

  finishGame({ gameId: `et${etCurrentTestId}-reading`, title: 'Reading Comprehension', correct, total,
               score, scoreLabel: `מתוך ${maxPts} נק׳`, replay: startETReading });
}

// ===================================================================
// GRADE 6 ENGLISH TESTS 2026 (6 tests)
// ===================================================================

// ===== GRADE 6 ENGLISH TEST 1 - Past Simple (irregular verbs) =====

const ET_QUESTIONS_G6_1 = {
  time: [
    { q: '🕐  The clock shows  1:05\nWhat time is it?',                           options: ["It's five past one.",       "It's one o'clock.",        "It's five to one.",         "It's quarter past one."],   ans: 0 },
    { q: '🕗  The clock shows  8:40\nWhat time is it?',                           options: ["It's twenty to nine.",      "It's twenty past eight.",   "It's forty past eight.",    "It's quarter to nine."],    ans: 0 },
    { q: '⏰  The clock shows 10:20\nWhat time is it?',                           options: ["It's twenty to ten.",       "It's twenty past ten.",     "It's ten past ten.",        "It's half past ten."],      ans: 1 },
    { q: '⏰  The clock shows  4:50\nWhat time is it?',                           options: ["It's ten to five.",         "It's fifty past four.",     "It's ten past five.",       "It's quarter to five."],    ans: 0 },
    { q: 'The movie starts at 9:10.\nHow do you say this time in English?',        options: ["It's nine o'clock.",       "It's ten past nine.",       "It's ten to nine.",         "It's quarter past nine."],  ans: 1 },
    { q: '🕕  The clock shows  5:00\nHow do you say this time in English?',        options: ["It's five past.",          "It's five o'clock.",        "It's half past five.",      "It's quarter past five."],  ans: 1 },
    { q: 'Write the number: The word "fifteen" in digits is:',                    options: ['13', '14', '15', '16'],                                                                                        ans: 2 },
    { q: 'Write the number: The word "twenty" in digits is:',                     options: ['12', '20', '21', '22'],                                                                                        ans: 1 },
  ],
  pronouns: [
    { q: "Give the book to  _____ .  (to me)",                                    options: ['I', 'me', 'my', 'mine'],               ans: 1 },
    { q: "This pencil case is  _____ .  (it belongs to me)",                      options: ['I', 'me', 'my', 'mine'],               ans: 3 },
    { q: "We saw  _____  at the mall yesterday.  (them)",                         options: ['they', 'them', 'their', 'theirs'],     ans: 1 },
    { q: "That backpack is  _____ , not mine.  (it belongs to him)",              options: ['he', 'him', 'his', 'he\'s'],           ans: 2 },
    { q: "Can you help  _____  with my homework?  (me)",                          options: ['I', 'me', 'my', 'mine'],               ans: 1 },
    { q: "The prize is  _____ !  (it belongs to us)",                             options: ['we', 'us', 'our', 'ours'],             ans: 3 },
    { q: "I gave  _____  a present for her birthday.  (to her)",                  options: ['she', 'her', 'hers', 'herself'],       ans: 1 },
    { q: "Is this jacket  _____ ?  (does it belong to you)",                      options: ['you', 'your', 'yours', 'you\'re'],     ans: 2 },
  ],
  grammar: [
    { q: "Yesterday, I  _____  (go) to the zoo with my family.",                  options: ['go', 'goed', 'went', 'gone'],                        ans: 2, hint: 'Topic: Past Simple - irregular verbs' },
    { q: "She  _____  (write) a letter to her grandmother last week.",            options: ['writed', 'wrote', 'written', 'writes'],              ans: 1, hint: 'Topic: Past Simple - irregular verbs' },
    { q: "We  _____  (see) a great movie last Friday.",                           options: ['seen', 'saw', 'seed', 'see'],                        ans: 1, hint: 'Topic: Past Simple - irregular verbs' },
    { q: "He  _____  (come) home late yesterday.",                                options: ['comed', 'came', 'come', 'coming'],                   ans: 1, hint: 'Topic: Past Simple - irregular verbs' },
    { q: "They  _____  (eat) pizza for dinner two nights ago.",                   options: ['eated', 'ate', 'eaten', 'eats'],                     ans: 1, hint: 'Topic: Past Simple - irregular verbs' },
    { q: "I  _____  (not/go) to school on Saturday.",                             options: ['not went', 'didn\'t went', 'didn\'t go', 'don\'t go'], ans: 2, hint: 'Topic: Past Simple - negative' },
    { q: "She  _____  (not/have) time to finish her homework.",                   options: ['not had', 'didn\'t had', 'didn\'t have', 'doesn\'t have'], ans: 2, hint: 'Topic: Past Simple - negative' },
    { q: "_____  you  _____  (see) the new movie yet?",                          options: ['Do / see', 'Did / see', 'Did / saw', 'Have / see'],  ans: 1, hint: 'Topic: Past Simple - questions' },
    { q: "_____  they  _____  (go) to the party last night?",                     options: ['Do / go', 'Did / go', 'Did / went', 'Have / go'],    ans: 1, hint: 'Topic: Past Simple - questions' },
    { q: "What time  _____  she  _____  (leave) the house this morning?",         options: ['did / leave', 'did / left', 'does / leave', 'has / left'], ans: 0, hint: 'Topic: Past Simple - questions' },
  ],
  prepositions: [
    { q: "The library is  _____  the post office and the bank.\n(with one on each side)", options: ['between', 'among', 'behind', 'over'],  ans: 0 },
    { q: "There is one winner  _____  all the players.\n(inside a group of many)",   options: ['between', 'among', 'above', 'across'],  ans: 1 },
    { q: "The cat jumped  _____  the fence.\n(from one side to the other, over the top)", options: ['through', 'across', 'over', 'along'], ans: 2 },
    { q: "We walked  _____  the tunnel to get to the station.\n(from one end to the other, inside it)", options: ['across', 'through', 'over', 'along'], ans: 1 },
    { q: "The boat sailed  _____  the river.\n(along the length of it)",             options: ['along', 'across', 'through', 'between'], ans: 0 },
    { q: "She walked  _____  the street to say hello.\n(from one side to the other)", options: ['along', 'through', 'across', 'among'],  ans: 2 },
    { q: "The plane flew  _____  the clouds.\n(higher than the clouds)",             options: ['above', 'below', 'between', 'among'],   ans: 0 },
    { q: "The keys fell  _____  the sofa cushions.\n(in the space between them)",     options: ['above', 'between', 'among', 'over'],   ans: 1 },
  ],
  reading: [
    { q: 'What did Maya find in the attic?',                                       options: ['An old photo album', 'A treasure map', 'A broken clock', 'A box of letters'], ans: 1, type: 'mc' },
    { q: 'Who drew the map, according to the story?',                              options: ["Maya's grandfather", "Maya's father", "A pirate", "Nobody knows"], ans: 0, type: 'mc' },
    { q: 'Where did Maya and her brother go first?',                               options: ['To the old oak tree', 'To the beach', 'To the lighthouse', 'To the cave'], ans: 0, type: 'mc' },
    { q: 'What did they find under the oak tree?',                                 options: ['Gold coins', 'A small wooden box', 'Nothing at all', 'A key'], ans: 3, type: 'mc' },
    { q: 'What did the key open?',                                                 options: ["A door in the lighthouse", "An old chest in the cave", "The attic window", "A garden gate"], ans: 1, type: 'mc' },
    { q: 'What was inside the chest?',                                             options: ['Old family photographs and letters', 'Gold and jewels', 'Nothing, it was empty', 'A second map'], ans: 0, type: 'sa' },
    { q: 'How did Maya feel when she found the chest?',                            options: ['Scared and worried', 'Bored', 'Excited and happy', 'Angry'], ans: 2, type: 'sa' },
    { q: 'What did Maya\'s brother do while she opened the chest?',                options: ['He held the flashlight', 'He went home', 'He read a book', 'He called their parents'], ans: 0, type: 'sa' },
    { q: 'What did the family decide to do with the old photographs?',            options: ['Throw them away', 'Sell them', 'Put them in a new album', 'Hide them again'], ans: 2, type: 'sa' },
    { q: 'What time did Maya and her brother finally go home?',                    options: ['Before lunch', 'In the afternoon', 'Just before sunset', 'The next morning'], ans: 2, type: 'sa' },
    { q: '✅ TRUE or FALSE:\n"Maya found the map in the attic of her house."',      options: ['TRUE ✓', 'FALSE ✗'], ans: 0, type: 'tf' },
    { q: '✅ TRUE or FALSE:\n"The chest was full of gold coins."',                  options: ['TRUE ✓', 'FALSE ✗'], ans: 1, type: 'tf' },
  ]
};

const ET_READING_PASSAGE_G6_1 = [
  { heading: 'The Treasure Map', text: null },
  { heading: null, text: "Last summer, Maya went to help her parents clean the attic of their old house. While she was looking through some boxes, she found an old, folded piece of paper. It was a treasure map! Her grandfather had drawn it many years before, when he was a young boy living in the same house." },
  { heading: null, text: "Maya called her brother, Dan, and together they studied the map carefully. The map showed a path from the house to an old oak tree at the edge of the garden. Excited, they grabbed a flashlight and went outside to follow the path." },
  { heading: null, text: "Under the oak tree, they dug in the soft ground and found a small wooden box. Inside the box was an old rusty key. The map showed that the key opened something in a cave near the beach, so they walked there together." },
  { heading: null, text: "In the cave, they found an old wooden chest. Maya's hands were shaking as she put the key in the lock. When she opened the chest, she found old family photographs and letters from many years ago. Dan held the flashlight while Maya looked through everything." },
  { heading: null, text: "That evening, the whole family looked at the old photographs together. They decided to put them in a new photo album so everyone could enjoy them for years to come. Maya and Dan finally went home just before sunset, tired but very happy with their adventure." }
];

// ===== GRADE 6 ENGLISH TEST 2 - Future Simple (will) =====

const ET_QUESTIONS_G6_2 = {
  time: [
    { q: '🕒  The clock shows  3:25\nWhat time is it?',                            options: ["It's twenty-five past three.", "It's twenty-five to four.", "It's quarter past three.", "It's half past three."], ans: 0 },
    { q: '🕘  The clock shows  9:35\nWhat time is it?',                            options: ["It's thirty-five past nine.", "It's twenty-five to ten.",  "It's twenty-five past nine.", "It's quarter to ten."], ans: 1 },
    { q: '⏰  The clock shows 11:10\nWhat time is it?',                            options: ["It's ten to eleven.",       "It's ten past eleven.",     "It's quarter past eleven.", "It's twenty past eleven."], ans: 1 },
    { q: '⏰  The clock shows  2:55\nWhat time is it?',                            options: ["It's five to three.",       "It's fifty-five past two.", "It's five past three.",     "It's quarter to three."],  ans: 0 },
    { q: 'The bus leaves at 7:20.\nHow do you say this time in English?',          options: ["It's seven o'clock.",       "It's twenty past seven.",   "It's twenty to seven.",     "It's quarter past seven."], ans: 1 },
    { q: '🕓  The clock shows  4:00\nHow do you say this time in English?',        options: ["It's four past.",           "It's four o'clock.",        "It's half past four.",      "It's quarter past four."], ans: 1 },
    { q: 'Write the number: The word "sixteen" in digits is:',                     options: ['15', '16', '17', '18'],                                                                                        ans: 1 },
    { q: 'Write the number: The word "thirty" in digits is:',                      options: ['13', '20', '30', '33'],                                                                                        ans: 2 },
  ],
  pronouns: [
    { q: "This umbrella is  _____ , not yours.  (it belongs to me)",               options: ['I', 'me', 'my', 'mine'],               ans: 3 },
    { q: "The teacher gave  _____  extra homework.  (to us)",                      options: ['we', 'us', 'our', 'ours'],             ans: 1 },
    { q: "Those seats are  _____ .  (they belong to them)",                        options: ['they', 'them', 'their', 'theirs'],     ans: 3 },
    { q: "I saw  _____  at the concert last night.  (him)",                        options: ['he', 'him', 'his', 'himself'],         ans: 1 },
    { q: "This trophy is  _____ !  (it belongs to her)",                           options: ['she', 'her', 'hers', 'herself'],       ans: 2 },
    { q: "Can you give this note to  _____ ?  (to them)",                          options: ['they', 'them', 'their', 'theirs'],     ans: 1 },
    { q: "Is this scarf  _____ ?  (does it belong to you)",                        options: ['you', 'your', 'yours', 'you\'re'],     ans: 2 },
    { q: "We invited  _____  to our party.  (her)",                                options: ['she', 'her', 'hers', 'herself'],       ans: 1 },
  ],
  grammar: [
    { q: "Tomorrow, I  _____  (visit) my grandparents.",                          options: ['visit', 'visited', 'will visit', 'am visit'],       ans: 2, hint: 'Topic: Future Simple - will' },
    { q: "She  _____  (finish) her homework before dinner.",                      options: ['will finish', 'finishes', 'finished', 'finishing'], ans: 0, hint: 'Topic: Future Simple - will' },
    { q: "We  _____  (travel) to Italy next summer.",                             options: ['travel', 'traveled', 'will travel', 'are travel'],  ans: 2, hint: 'Topic: Future Simple - will' },
    { q: "He  _____  (not/come) to school tomorrow because he is sick.",          options: ['not will come', 'won\'t come', 'doesn\'t come', 'didn\'t come'], ans: 1, hint: 'Topic: Future Simple - negative' },
    { q: "They  _____  (not/be) at the party next week.",                        options: ['won\'t be', 'not will be', 'don\'t be', 'aren\'t be'], ans: 0, hint: 'Topic: Future Simple - negative' },
    { q: "I  _____  (not/forget) your birthday!",                                 options: ['not will forget', 'won\'t forget', 'don\'t forget', 'didn\'t forget'], ans: 1, hint: 'Topic: Future Simple - negative' },
    { q: "_____  you  _____  (help) me with my project?",                        options: ['Do / help', 'Will / help', 'Are / help', 'Did / help'], ans: 1, hint: 'Topic: Future Simple - questions' },
    { q: "_____  it  _____  (rain) tomorrow?",                                    options: ['Will / rain', 'Does / rain', 'Is / rain', 'Did / rain'], ans: 0, hint: 'Topic: Future Simple - questions' },
    { q: "What time  _____  the movie  _____  (start)?",                         options: ['does / start', 'will / start', 'is / start', 'did / start'], ans: 1, hint: 'Topic: Future Simple - questions' },
    { q: "I think it  _____  (be) sunny this weekend.",                          options: ['will be', 'is', 'was', 'being'],                     ans: 0, hint: 'Topic: Future Simple - predictions' },
  ],
  prepositions: [
    { q: "The bakery is  _____  the bookstore and the coffee shop.\n(with one on each side)", options: ['between', 'among', 'across', 'along'], ans: 0 },
    { q: "She hid the gift  _____  the pile of clothes.\n(inside a group of things)",  options: ['between', 'among', 'above', 'behind'],  ans: 1 },
    { q: "We drove  _____  the bridge to reach the other side.\n(from one side to the other)", options: ['through', 'across', 'along', 'between'], ans: 1 },
    { q: "The mouse ran  _____  the small hole in the wall.\n(from one side to the other, inside it)", options: ['across', 'through', 'along', 'over'], ans: 1 },
    { q: "They walked  _____  the beach at sunset.\n(along the length of it)",       options: ['along', 'across', 'through', 'between'], ans: 0 },
    { q: "The plane flew  _____  the ocean.\n(over the top of it)",                  options: ['above', 'along', 'through', 'between'],  ans: 0 },
    { q: "The ball rolled  _____  the field to the goal.\n(across the length of it)", options: ['across', 'through', 'between', 'among'], ans: 0 },
    { q: "The cat squeezed  _____  the narrow gap in the fence.\n(from one side to the other)", options: ['through', 'across', 'along', 'above'], ans: 0 },
  ],
  reading: [
    { q: 'What will the school build next year?',                                  options: ['A new library', 'A science lab', 'A swimming pool', 'A music room'], ans: 1, type: 'mc' },
    { q: 'When will the construction begin?',                                       options: ['This month', 'Next month', 'In the summer', 'Next year'], ans: 2, type: 'mc' },
    { q: 'How long will the construction take?',                                    options: ['One month', 'Three months', 'Six months', 'One year'], ans: 2, type: 'mc' },
    { q: 'What will students be able to do in the new lab?',                        options: ['Play sports', 'Do science experiments', 'Watch movies', 'Learn music'], ans: 1, type: 'mc' },
    { q: 'Who will teach in the new lab?',                                          options: ['Mr. Cohen', 'A new science teacher', 'The school principal', 'Parent volunteers'], ans: 1, type: 'mc' },
    { q: 'What will the students do to help plan the lab?',                         options: ['Vote on equipment', 'Paint the walls', 'Build furniture', 'Nothing at all'], ans: 0, type: 'sa' },
    { q: 'Where will classes be held during construction?',                         options: ['At home', 'In temporary classrooms', 'At another school', 'Outside'], ans: 1, type: 'sa' },
    { q: 'What will happen when the lab opens?',                                    options: ['A big celebration', 'Nothing special', 'A test for students', 'A holiday'], ans: 0, type: 'sa' },
    { q: 'What equipment will the new lab have?',                                   options: ['Microscopes and computers', 'Only books', 'Only computers', 'Sports equipment'], ans: 0, type: 'sa' },
    { q: 'How do the students feel about the new lab?',                             options: ['Bored', 'Worried', 'Excited', 'Confused'], ans: 2, type: 'sa' },
    { q: '✅ TRUE or FALSE:\n"The new science lab will open in six months."',       options: ['TRUE ✓', 'FALSE ✗'], ans: 0, type: 'tf' },
    { q: '✅ TRUE or FALSE:\n"Students will not be allowed to help plan the lab."',   options: ['TRUE ✓', 'FALSE ✗'], ans: 1, type: 'tf' },
  ]
};

const ET_READING_PASSAGE_G6_2 = [
  { heading: 'A New Science Lab', text: null },
  { heading: null, text: "Next month, our school will begin an exciting new project. We will build a brand-new science lab! The old storage room next to the library will be turned into a modern space for science experiments." },
  { heading: null, text: "The construction will take about three months, so the new lab will be ready by winter. During this time, some classes will be held in temporary classrooms in the yard. The teachers say this will not disturb our regular lessons too much." },
  { heading: null, text: "The new lab will have microscopes, computers, and special tables for experiments. Mr. Cohen, our current science teacher, will not teach there alone - a new science teacher will join our school to help run the lab. Together, they will plan fun and exciting lessons for us." },
  { heading: null, text: "Before the construction starts, all the students will vote on which equipment they think is most important. The teachers want everyone to feel like the new lab belongs to all of us, not just the teachers." },
  { heading: null, text: "When the lab finally opens, the school will have a big celebration with games and snacks. Everyone is very excited, and many students already can't wait to do their first science experiment in the new room!" }
];

// ===== GRADE 6 ENGLISH TEST 3 - Comparatives and Superlatives =====

const ET_QUESTIONS_G6_3 = {
  time: [
    { q: '🕐  The clock shows  1:05\nWhat time is it?',                           options: ["It's five past one.",       "It's five to one.",        "It's one o'clock.",         "It's quarter past one."],   ans: 0 },
    { q: '🕝  The clock shows  2:40\nWhat time is it?',                           options: ["It's twenty to three.",     "It's twenty past two.",     "It's forty past two.",      "It's quarter to three."],   ans: 0 },
    { q: '⏰  The clock shows  6:20\nWhat time is it?',                           options: ["It's twenty to six.",       "It's twenty past six.",     "It's quarter past six.",    "It's half past six."],      ans: 1 },
    { q: '⏰  The clock shows  9:50\nWhat time is it?',                           options: ["It's ten to ten.",          "It's fifty past nine.",     "It's ten past ten.",        "It's quarter to ten."],     ans: 0 },
    { q: 'The show begins at 5:15.\nHow do you say this time in English?',        options: ["It's five o'clock.",       "It's quarter past five.",  "It's quarter to five.",     "It's half past five."],     ans: 1 },
    { q: '🕚  The clock shows 11:00\nHow do you say this time in English?',       options: ["It's eleven past.",         "It's eleven o'clock.",      "It's half past eleven.",    "It's quarter past eleven."], ans: 1 },
    { q: 'Write the number: The word "eighteen" in digits is:',                   options: ['17', '18', '19', '80'],                                                                                        ans: 1 },
    { q: 'Write the number: The word "forty" in digits is:',                      options: ['14', '40', '44', '4'],                                                                                         ans: 1 },
  ],
  pronouns: [
    { q: "This jacket is too small for  _____ .  (for me)",                       options: ['I', 'me', 'my', 'mine'],               ans: 1 },
    { q: "The dog wagged  _____  tail happily.  (belonging to it)",              options: ['it', 'its', 'it\'s', 'itself'],        ans: 1 },
    { q: "We are proud of  _____  for winning the game.  (of them)",             options: ['they', 'them', 'their', 'theirs'],     ans: 1 },
    { q: "This medal is  _____ , I earned it myself.  (belongs to me)",          options: ['I', 'me', 'my', 'mine'],               ans: 3 },
    { q: "The teacher spoke to  _____  after class.  (to him)",                  options: ['he', 'him', 'his', 'himself'],         ans: 1 },
    { q: "Those bicycles are  _____ , not ours.  (belong to them)",              options: ['they', 'them', 'their', 'theirs'],     ans: 3 },
    { q: "I baked this cake for  _____ .  (for her)",                            options: ['she', 'her', 'hers', 'herself'],       ans: 1 },
    { q: "Is this notebook  _____ ?  (does it belong to you)",                   options: ['you', 'your', 'yours', 'you\'re'],     ans: 2 },
  ],
  grammar: [
    { q: "This book is  _____  than that one.  (interesting)",                   options: ['more interesting', 'interestinger', 'most interesting', 'interesting'], ans: 0, hint: 'Topic: Comparatives - long adjectives' },
    { q: "Today is  _____  than yesterday.  (cold)",                             options: ['more cold', 'coldest', 'colder', 'cold'],           ans: 2, hint: 'Topic: Comparatives - short adjectives' },
    { q: "This is the  _____  mountain in the country.  (tall)",                 options: ['more tall', 'tallest', 'taller', 'tall'],           ans: 1, hint: 'Topic: Superlatives - short adjectives' },
    { q: "She is the  _____  student in the class.  (smart)",                    options: ['smartest', 'more smart', 'smarter', 'smart'],       ans: 0, hint: 'Topic: Superlatives - short adjectives' },
    { q: "This is the  _____  song I have ever heard.  (beautiful)",             options: ['more beautiful', 'beautifulest', 'most beautiful', 'beautiful'], ans: 2, hint: 'Topic: Superlatives - long adjectives' },
    { q: "My bag is  _____  than yours.  (heavy)",                               options: ['heavyer', 'heavier', 'more heavy', 'heaviest'],     ans: 1, hint: 'Topic: Comparatives - y adjectives' },
    { q: "This puzzle is  _____  than the last one.  (difficult)",               options: ['difficulter', 'more difficult', 'most difficult', 'difficult'], ans: 1, hint: 'Topic: Comparatives - long adjectives' },
    { q: "He runs  _____  than his brother.  (fast)",                            options: ['fast', 'faster', 'fastest', 'more fast'],           ans: 1, hint: 'Topic: Comparatives - short adjectives' },
    { q: "That was the  _____  test of the year!  (easy)",                       options: ['easiest', 'more easy', 'easier', 'easy'],           ans: 0, hint: 'Topic: Superlatives - y adjectives' },
    { q: "This is  _____  ice cream I have ever eaten.  (good)",                 options: ['the goodest', 'the better', 'the best', 'gooder'],  ans: 2, hint: 'Topic: Irregular superlatives' },
  ],
  prepositions: [
    { q: "The pharmacy is  _____  the clinic and the dentist.\n(with one on each side)", options: ['between', 'among', 'above', 'along'], ans: 0 },
    { q: "One student  _____  the whole class won first prize.\n(inside a group)",  options: ['between', 'among', 'across', 'over'],    ans: 1 },
    { q: "They swam  _____  the lake to reach the island.\n(from one side to the other)", options: ['across', 'along', 'through', 'over'], ans: 0 },
    { q: "The train travelled  _____  a long dark tunnel.\n(from one end to the other, inside it)", options: ['through', 'across', 'along', 'between'], ans: 0 },
    { q: "The path goes  _____  the river all the way to town.\n(alongside it)",     options: ['along', 'across', 'through', 'among'], ans: 0 },
    { q: "The bird flew  _____  the trees, higher than them.\n(higher than)",       options: ['above', 'below', 'between', 'among'],  ans: 0 },
    { q: "He hid the coin  _____  the pile of leaves.\n(inside a group of things)",  options: ['between', 'among', 'above', 'behind'], ans: 1 },
    { q: "The road runs  _____  the two towns.\n(connecting exactly two places)",    options: ['among', 'between', 'across', 'along'], ans: 1 },
  ],
  reading: [
    { q: 'Which runner won the race?',                                            options: ['Noa', 'Ron', 'Yael', 'Tom'], ans: 2, type: 'mc' },
    { q: 'How did Yael feel before the race?',                                     options: ['Confident', 'Nervous', 'Bored', 'Angry'], ans: 1, type: 'mc' },
    { q: 'Who was the tallest runner in the race?',                                options: ['Noa', 'Ron', 'Yael', 'Tom'], ans: 3, type: 'mc' },
    { q: 'What did the coach say was more important than winning?',                options: ['Speed', 'Trying your best', 'Being the tallest', 'Being popular'], ans: 1, type: 'mc' },
    { q: 'How many runners competed in the race?',                                 options: ['Three', 'Four', 'Five', 'Six'], ans: 1, type: 'mc' },
    { q: 'What was the weather like on the day of the race?',                      options: ['Rainy and cold', 'Sunny and warm', 'Windy and cloudy', 'Snowy'], ans: 1, type: 'sa' },
    { q: 'Who was Yael\'s biggest supporter during the race?',                     options: ['Her teacher', 'Her mother', 'Her best friend', 'Her coach'], ans: 2, type: 'sa' },
    { q: 'What prize did Yael receive for finishing the race?',                    options: ['A trophy', 'A medal', 'A certificate', 'A book'], ans: 1, type: 'sa' },
    { q: 'How did Yael feel after finishing the race, even though she did not win?', options: ['Sad and disappointed', 'Proud of herself', 'Angry at the other runners', 'Tired but upset'], ans: 1, type: 'sa' },
    { q: 'What did the coach tell all the runners at the end?',                    options: ['To train harder next time', 'That they were all winners for trying', 'To stop running', 'That the race was too easy'], ans: 1, type: 'sa' },
    { q: '✅ TRUE or FALSE:\n"Yael was the fastest runner in the race."',           options: ['TRUE ✓', 'FALSE ✗'], ans: 1, type: 'tf' },
    { q: '✅ TRUE or FALSE:\n"Yael\'s mother cheered for her during the race."',     options: ['TRUE ✓', 'FALSE ✗'], ans: 0, type: 'tf' },
  ]
};

const ET_READING_PASSAGE_G6_3 = [
  { heading: 'The Race', text: null },
  { heading: null, text: "On a sunny and warm Saturday morning, four runners lined up for the biggest race of the school year: Noa, Ron, Yael and Tom. Yael felt more nervous than she had ever felt before. She had trained harder than everyone else, but she still worried she wasn't fast enough." },
  { heading: null, text: "Tom was the tallest runner in the group, and everyone thought he had the longest legs and would be the fastest. Ron was known as the most confident runner in the school, always smiling before every race." },
  { heading: null, text: "When the whistle blew, all four runners sprinted forward. Yael's mother cheered loudly from the side of the track, shouting her name again and again. Yael ran faster and faster, but Ron was still a little quicker than her." },
  { heading: null, text: "In the end, Yael crossed the finish line in third place, right behind Ron and Noa. Even though she wasn't the fastest, she felt prouder than ever, because she knew she had given her very best effort." },
  { heading: null, text: "The coach gathered all the runners together and gave each of them a small medal. \"Trying your best is more important than winning,\" he said with a warm smile. \"Today, you were all winners.\" Yael smiled, feeling proud of herself despite not finishing first." }
];

// ===== GRADE 6 ENGLISH TEST 4 - Present Perfect (have/has + past participle) =====

const ET_QUESTIONS_G6_4 = {
  time: [
    { q: '🕐  The clock shows  1:05\nWhat time is it?',                            options: ["It's five past one.",       "It's one o'clock.",        "It's five to one.",         "It's quarter past one."],   ans: 0 },
    { q: '🕔  The clock shows  5:35\nWhat time is it?',                            options: ["It's thirty-five past five.", "It's twenty-five to six.", "It's twenty-five past five.", "It's half past five."],  ans: 1 },
    { q: '⏰  The clock shows  7:25\nWhat time is it?',                             options: ["It's twenty-five to eight.", "It's twenty-five past seven.", "It's quarter past seven.", "It's half past seven."], ans: 1 },
    { q: '⏰  The clock shows 12:10\nWhat time is it?',                             options: ["It's ten to twelve.",       "It's ten past twelve.",     "It's quarter past twelve.", "It's twenty past twelve."], ans: 1 },
    { q: 'The lesson ends at 3:50.\nHow do you say this time in English?',          options: ["It's three o'clock.",       "It's fifty past three.",   "It's ten to four.",         "It's quarter to four."],   ans: 2 },
    { q: '🕝  The clock shows  2:00\nHow do you say this time in English?',         options: ["It's two past.",            "It's two o'clock.",        "It's half past two.",       "It's quarter past two."],  ans: 1 },
    { q: 'Write the number: The word "seventeen" in digits is:',                    options: ['16', '17', '18', '70'],                                                                                       ans: 1 },
    { q: 'Write the number: The word "fifty" in digits is:',                        options: ['15', '50', '55', '5'],                                                                                        ans: 1 },
  ],
  pronouns: [
    { q: "The letter was written by  _____ .  (by me)",                            options: ['I', 'me', 'my', 'myself'],             ans: 1 },
    { q: "They introduced  _____  to the new students.  (them - themselves)",      options: ['they', 'them', 'themselves', 'theirs'], ans: 2 },
    { q: "She made the cake all by  _____ .  (by herself)",                        options: ['her', 'hers', 'herself', 'she'],       ans: 2 },
    { q: "I taught  _____  how to play the guitar.  (myself)",                     options: ['me', 'my', 'myself', 'mine'],          ans: 2 },
    { q: "He hurt  _____  while climbing the tree.  (himself)",                    options: ['him', 'his', 'himself', 'he'],         ans: 2 },
    { q: "We enjoyed  _____  at the party.  (ourselves)",                          options: ['us', 'our', 'ourselves', 'ours'],      ans: 2 },
    { q: "Please help  _____  to some cookies.  (yourself)",                       options: ['you', 'your', 'yours', 'yourself'],    ans: 3 },
    { q: "The cat cleaned  _____  after eating.  (itself)",                        options: ['it', 'its', 'itself', 'it\'s'],        ans: 2 },
  ],
  grammar: [
    { q: "I  _____  (finish) my homework already.",                               options: ['finish', 'finished', 'have finished', 'am finishing'], ans: 2, hint: 'Topic: Present Perfect - positive' },
    { q: "She  _____  (visit) Paris three times.",                                options: ['visits', 'visited', 'has visited', 'is visiting'],  ans: 2, hint: 'Topic: Present Perfect - positive' },
    { q: "We  _____  (never/see) such a big elephant.",                           options: ['have never seen', 'has never seen', 'never saw', 'are never seeing'], ans: 0, hint: 'Topic: Present Perfect - never' },
    { q: "He  _____  (just/arrive) at the airport.",                              options: ['has just arrived', 'have just arrived', 'just arrived', 'is just arriving'], ans: 0, hint: 'Topic: Present Perfect - just' },
    { q: "They  _____  (already/eat) dinner.",                                    options: ['have already eaten', 'has already eaten', 'already ate', 'are already eating'], ans: 0, hint: 'Topic: Present Perfect - already' },
    { q: "I  _____  (not/read) that book yet.",                                   options: ['have not read', 'has not read', 'did not read', 'am not reading'], ans: 0, hint: 'Topic: Present Perfect - negative' },
    { q: "She  _____  (not/finish) her project yet.",                             options: ['have not finished', 'has not finished', 'did not finished', 'is not finishing'], ans: 1, hint: 'Topic: Present Perfect - negative' },
    { q: "_____  you ever  _____  (be) to London?",                              options: ['Do / be', 'Have / been', 'Did / be', 'Are / being'], ans: 1, hint: 'Topic: Present Perfect - questions' },
    { q: "_____  she  _____  (finish) her homework yet?",                        options: ['Has / finished', 'Have / finished', 'Did / finish', 'Does / finish'], ans: 0, hint: 'Topic: Present Perfect - questions' },
    { q: "How many books  _____  you  _____  (read) this year?",                 options: ['have / read', 'has / read', 'did / read', 'do / read'], ans: 0, hint: 'Topic: Present Perfect - questions' },
  ],
  prepositions: [
    { q: "The gym is  _____  the pool and the changing rooms.\n(with one on each side)", options: ['between', 'among', 'above', 'along'], ans: 0 },
    { q: "The best player  _____  the whole team scored the most goals.\n(inside a group)", options: ['between', 'among', 'across', 'behind'], ans: 1 },
    { q: "They ran  _____  the finish line together.\n(across from one side to the other)", options: ['through', 'across', 'along', 'over'], ans: 1 },
    { q: "The rabbit hopped  _____  the small hole in the fence.\n(from one side to the other, inside it)", options: ['through', 'across', 'along', 'above'], ans: 0 },
    { q: "We walked  _____  the coast for two hours.\n(alongside it)",              options: ['along', 'across', 'through', 'between'], ans: 0 },
    { q: "The kite flew  _____  the crowd of people.\n(higher than)",               options: ['above', 'below', 'among', 'between'],  ans: 0 },
    { q: "She found her ring  _____  the pile of laundry.\n(inside a group of things)", options: ['between', 'among', 'above', 'behind'], ans: 1 },
    { q: "The bridge connects the two islands  _____  them.\n(exactly two places)",  options: ['among', 'between', 'across', 'along'], ans: 1 },
  ],
  reading: [
    { q: 'How many countries has Dana visited?',                                    options: ['Five', 'Seven', 'Ten', 'Twelve'], ans: 1, type: 'mc' },
    { q: 'What has Dana always wanted to do?',                                      options: ['Become a doctor', 'Travel the world', 'Learn to swim', 'Write a book'], ans: 1, type: 'mc' },
    { q: 'Which country has Dana not visited yet?',                                  options: ['Japan', 'Brazil', 'Australia', 'Egypt'], ans: 2, type: 'mc' },
    { q: 'What has Dana learned from her travels?',                                  options: ['Only new languages', 'About different cultures and people', 'Nothing important', 'How to cook'], ans: 1, type: 'mc' },
    { q: 'What has Dana just finished doing when the story begins?',                 options: ['Packing her bags', 'Eating breakfast', 'Writing in her journal', 'A phone call'], ans: 2, type: 'mc' },
    { q: 'Has Dana ever been to Egypt?',                                             options: ['Yes, twice', 'No, never', 'Yes, once', 'The text doesn\'t say'], ans: 1, type: 'sa' },
    { q: 'What has Dana already planned for her next trip?',                         options: ['A trip to Australia', 'A trip to the moon', 'Nothing yet', 'A trip back home'], ans: 0, type: 'sa' },
    { q: 'How does Dana feel about her travels so far?',                             options: ['Disappointed', 'Grateful and happy', 'Bored', 'Confused'], ans: 1, type: 'sa' },
    { q: 'What has Dana kept from every country she has visited?',                   options: ['A photo album', 'A small souvenir', 'A postcard collection', 'A journal entry'], ans: 1, type: 'sa' },
    { q: 'Who has Dana never traveled with?',                                        options: ['Her best friend', 'Strangers', 'Her parents', 'Her brother'], ans: 1, type: 'sa' },
    { q: '✅ TRUE or FALSE:\n"Dana has visited Japan and Brazil."',                    options: ['TRUE ✓', 'FALSE ✗'], ans: 0, type: 'tf' },
    { q: '✅ TRUE or FALSE:\n"Dana has already been to Australia."',                   options: ['TRUE ✓', 'FALSE ✗'], ans: 1, type: 'tf' },
  ]
};

const ET_READING_PASSAGE_G6_4 = [
  { heading: 'Dana the Traveller', text: null },
  { heading: null, text: "Dana has always wanted to travel the world, and so far, she has visited seven different countries! She has been to Japan, Brazil, France, Egypt, Italy, Spain, and Mexico. In each country, she has learned about the local culture, tasted new foods, and met interesting people." },
  { heading: null, text: "This morning, Dana has just finished writing in her travel journal. She has kept a small souvenir from every trip - a stone from a beach in Brazil, a postcard from Japan, and a colourful scarf from Mexico." },
  { heading: null, text: "Dana has never traveled with strangers - she always travels with her parents or her best friend, Lior. \"I have learned so much from every trip,\" Dana says. \"I have met people who speak different languages, and I have tried foods I never even knew existed!\"" },
  { heading: null, text: "There is one country Dana has not visited yet - Australia. She has already planned her next trip there for next summer. \"I have saved money for two years for this trip,\" she said with a big smile." },
  { heading: null, text: "Dana feels very grateful for all the amazing places she has seen. \"I have been so lucky,\" she says. \"Every trip has taught me something new about the world and about myself.\"" }
];

// ===== GRADE 6 ENGLISH TEST 5 - Modal Verbs (can/could/must/should) =====

const ET_QUESTIONS_G6_5 = {
  time: [
    { q: '🕐  The clock shows  1:05\nWhat time is it?',                            options: ["It's five past one.",        "It's five to one.",         "It's one o'clock.",         "It's quarter past one."],  ans: 0 },
    { q: '🕡  The clock shows  6:45\nWhat time is it?',                            options: ["It's forty-five past six.",  "It's quarter to seven.",    "It's quarter past six.",    "It's half past six."],     ans: 1 },
    { q: '⏰  The clock shows  8:15\nWhat time is it?',                            options: ["It's quarter to eight.",     "It's quarter past eight.",  "It's half past eight.",     "It's fifteen to eight."],  ans: 1 },
    { q: '⏰  The clock shows  3:30\nWhat time is it?',                            options: ["It's quarter past three.",   "It's quarter to three.",    "It's half past three.",     "It's three o'clock."],     ans: 2 },
    { q: 'The train arrives at 6:05.\nHow do you say this time in English?',        options: ["It's six o'clock.",          "It's five past six.",       "It's five to six.",         "It's quarter past six."],  ans: 1 },
    { q: '🕓  The clock shows  4:00\nHow do you say this time in English?',         options: ["It's four past.",            "It's four o'clock.",        "It's half past four.",      "It's quarter past four."], ans: 1 },
    { q: 'Write the number: The word "nineteen" in digits is:',                     options: ['18', '19', '20', '90'],                                                                                       ans: 1 },
    { q: 'Write the number: The word "sixty" in digits is:',                        options: ['16', '60', '66', '6'],                                                                                        ans: 1 },
  ],
  pronouns: [
    { q: "The winner of the competition will be  _____ .  (them)",                 options: ['they', 'them', 'their', 'theirs'],     ans: 1 },
    { q: "This decision is  _____  to make, not yours.  (belongs to me)",          options: ['I', 'me', 'my', 'mine'],               ans: 3 },
    { q: "The teacher asked  _____  to be quiet.  (them)",                         options: ['they', 'them', 'their', 'theirs'],     ans: 1 },
    { q: "That responsibility is  _____  now.  (belongs to us)",                   options: ['we', 'us', 'our', 'ours'],             ans: 3 },
    { q: "I trust  _____  to do the right thing.  (him)",                          options: ['he', 'him', 'his', 'himself'],         ans: 1 },
    { q: "The final choice is  _____  to make.  (belongs to her)",                 options: ['she', 'her', 'hers', 'herself'],       ans: 2 },
    { q: "Please remind  _____  about the meeting.  (me)",                         options: ['I', 'me', 'my', 'mine'],               ans: 1 },
    { q: "Is the final decision  _____  to make?  (does it belong to you)",        options: ['you', 'your', 'yours', 'you\'re'],     ans: 2 },
  ],
  grammar: [
    { q: "You  _____  wash your hands before eating.  (obligation)",                options: ['can', 'could', 'must', 'may'],          ans: 2, hint: 'Topic: Modal verbs - must (obligation)' },
    { q: "She  _____  swim very well when she was five.  (ability, past)",         options: ['can', 'could', 'must', 'should'],        ans: 1, hint: 'Topic: Modal verbs - could (past ability)' },
    { q: "You  _____  study more before the test.  (advice)",                      options: ['can', 'could', 'must', 'should'],        ans: 3, hint: 'Topic: Modal verbs - should (advice)' },
    { q: "_____  I borrow your pen, please?  (polite request)",                    options: ['Must', 'Should', 'Could', 'Have to'],    ans: 2, hint: 'Topic: Modal verbs - could (polite request)' },
    { q: "Students  _____  not run in the hallways.  (prohibition)",               options: ['can', 'could', 'must', 'should'],        ans: 2, hint: 'Topic: Modal verbs - must not (prohibition)' },
    { q: "He  _____  speak three languages fluently.  (ability, present)",         options: ['can', 'could', 'must', 'should'],        ans: 0, hint: 'Topic: Modal verbs - can (present ability)' },
    { q: "You  _____  not talk during the exam.  (rule)",                          options: ['can', 'could', 'must', 'may'],           ans: 2, hint: 'Topic: Modal verbs - must not (rule)' },
    { q: "We  _____  finish the project by Friday.  (necessity)",                  options: ['can', 'could', 'must', 'may'],           ans: 2, hint: 'Topic: Modal verbs - must (necessity)' },
    { q: "_____  you help me carry these bags?  (asking for help)",               options: ['Must', 'Should', 'Can', 'Have to'],      ans: 2, hint: 'Topic: Modal verbs - can (asking for help)' },
    { q: "You  _____  see a doctor if you feel sick.  (strong advice)",           options: ['can', 'could', 'must', 'should'],        ans: 3, hint: 'Topic: Modal verbs - should (strong advice)' },
  ],
  prepositions: [
    { q: "The nurse's office is  _____  the classroom and the gym.\n(with one on each side)", options: ['between', 'among', 'above', 'along'], ans: 0 },
    { q: "The prize was shared  _____  the five winners.\n(divided within a group)",  options: ['between', 'among', 'across', 'over'], ans: 1 },
    { q: "The children ran  _____  the playground to the swings.\n(from one side to the other)", options: ['through', 'across', 'along', 'over'], ans: 1 },
    { q: "The mice hid  _____  the walls of the old house.\n(inside, from end to end)", options: ['through', 'across', 'along', 'between'], ans: 0 },
    { q: "We drove  _____  the coast to reach the town.\n(alongside it)",            options: ['along', 'across', 'through', 'among'], ans: 0 },
    { q: "The plane flew  _____  the mountains.\n(higher than)",                      options: ['above', 'below', 'among', 'between'], ans: 0 },
    { q: "He found his phone  _____  the couch cushions.\n(inside a group of things)", options: ['between', 'among', 'above', 'behind'], ans: 1 },
    { q: "The fence stands exactly  _____  the two gardens.\n(exactly two places)",   options: ['among', 'between', 'across', 'along'], ans: 1 },
  ],
  reading: [
    { q: 'What rule must all campers follow at the summer camp?',                     options: ['Wake up early', 'Wear a life jacket near water', 'Bring their own food', 'Speak only English'], ans: 1, type: 'mc' },
    { q: 'What could the campers do during free time?',                               options: ['Only sleep', 'Choose their own activities', 'Nothing at all', 'Leave the camp'], ans: 1, type: 'mc' },
    { q: 'What should campers do if they feel unwell?',                               options: ['Ignore it', 'Tell a counselor immediately', 'Go home alone', 'Wait until the next day'], ans: 1, type: 'mc' },
    { q: 'What must campers do before every meal?',                                   options: ['Sing a song', 'Wash their hands', 'Make their beds', 'Write in a journal'], ans: 1, type: 'mc' },
    { q: 'What activity could campers choose on rainy days?',                         options: ['Swimming', 'Arts and crafts', 'Hiking', 'Fishing'], ans: 1, type: 'mc' },
    { q: 'Why must campers not swim alone?',                                          options: ['It is against the rules for safety', 'The water is too cold', 'There is no time', 'It is too far away'], ans: 0, type: 'sa' },
    { q: 'What could campers bring from home for craft activities?',                  options: ['Old magazines', 'Musical instruments', 'Board games', 'Nothing was allowed'], ans: 0, type: 'sa' },
    { q: 'Why should campers listen carefully to the camp counselors?',               options: ['To stay safe and have fun', 'Because it is required by law', 'To win a prize', 'No real reason given'], ans: 0, type: 'sa' },
    { q: 'What must every camper do before leaving for a hike?',                      options: ['Bring a water bottle', 'Buy new shoes', 'Call their parents', 'Learn a new song'], ans: 0, type: 'sa' },
    { q: 'How did most campers feel about the camp rules?',                           options: ['They understood they were for safety', 'They thought the rules were unfair', 'They ignored them completely', 'They complained every day'], ans: 0, type: 'sa' },
    { q: '✅ TRUE or FALSE:\n"Campers can swim alone whenever they want."',              options: ['TRUE ✓', 'FALSE ✗'], ans: 1, type: 'tf' },
    { q: '✅ TRUE or FALSE:\n"Campers must wash their hands before every meal."',        options: ['TRUE ✓', 'FALSE ✗'], ans: 0, type: 'tf' },
  ]
};

const ET_READING_PASSAGE_G6_5 = [
  { heading: 'Rules at Summer Camp', text: null },
  { heading: null, text: "Every summer, hundreds of children go to Camp Sunshine for two exciting weeks. Before the fun begins, every camper must learn the camp rules. These rules help keep everyone safe and happy during their stay." },
  { heading: null, text: "First, campers must wear a life jacket whenever they are near the lake. They can never swim alone - there must always be a lifeguard watching. If a camper feels unwell, they should tell a counselor immediately, so they can get help quickly." },
  { heading: null, text: "Before every meal, campers must wash their hands. This simple rule helps prevent everyone from getting sick. During free time, campers could choose their own activities - some like hiking, others prefer arts and crafts, and some enjoy playing games with friends." },
  { heading: null, text: "On rainy days, campers could not go swimming or hiking, so they chose arts and crafts instead. Some campers brought old magazines from home to use for their projects, and everyone had a wonderful time being creative together." },
  { heading: null, text: "Before every hike, each camper must bring a water bottle to stay hydrated. Most campers understood that all these rules existed to keep them safe, not to make camp less fun. By the end of the summer, everyone agreed that following the rules made their adventure even better." }
];

// ===== GRADE 6 ENGLISH TEST 6 - Mixed Review (Past/Future/Comparatives/Present Perfect/Modals) =====

const ET_QUESTIONS_G6_6 = {
  time: [
    { q: '🕐  The clock shows  1:05\nWhat time is it?',                            options: ["It's five past one.",        "It's one o'clock.",        "It's five to one.",         "It's quarter past one."],   ans: 0 },
    { q: '🕗  The clock shows  8:25\nWhat time is it?',                            options: ["It's twenty-five to eight.", "It's twenty-five past eight.", "It's quarter past eight.", "It's half past eight."], ans: 1 },
    { q: '⏰  The clock shows 10:40\nWhat time is it?',                            options: ["It's twenty to eleven.",     "It's twenty past ten.",     "It's forty past ten.",      "It's quarter to eleven."],  ans: 0 },
    { q: '⏰  The clock shows  5:55\nWhat time is it?',                            options: ["It's five to six.",          "It's fifty-five past five.", "It's five past six.",       "It's quarter to six."],     ans: 0 },
    { q: 'The party starts at 4:35.\nHow do you say this time in English?',        options: ["It's four o'clock.",         "It's twenty-five to five.", "It's thirty-five past four.", "It's quarter past four."], ans: 1 },
    { q: '🕙  The clock shows 10:00\nHow do you say this time in English?',        options: ["It's ten past.",             "It's ten o'clock.",         "It's half past ten.",       "It's quarter past ten."],   ans: 1 },
    { q: 'Write the number: The word "fourteen" in digits is:',                    options: ['13', '14', '15', '40'],                                                                                        ans: 1 },
    { q: 'Write the number: The word "ninety" in digits is:',                      options: ['19', '90', '99', '9'],                                                                                         ans: 1 },
  ],
  pronouns: [
    { q: "The photo was taken by  _____  last summer.  (me)",                      options: ['I', 'me', 'my', 'mine'],               ans: 1 },
    { q: "The dog wagged  _____  tail when it saw us.  (belonging to it)",         options: ['it', 'its', 'it\'s', 'itself'],        ans: 1 },
    { q: "We are grateful to  _____  for their help.  (them)",                     options: ['they', 'them', 'their', 'theirs'],     ans: 1 },
    { q: "This trophy will be  _____  if we win.  (belongs to us)",                options: ['we', 'us', 'our', 'ours'],             ans: 3 },
    { q: "I baked cookies just for  _____ .  (for myself)",                        options: ['me', 'my', 'myself', 'mine'],          ans: 2 },
    { q: "The teacher praised  _____  for the good grade.  (her)",                 options: ['she', 'her', 'hers', 'herself'],       ans: 1 },
    { q: "Is this backpack  _____ ?  (does it belong to you)",                     options: ['you', 'your', 'yours', 'you\'re'],     ans: 2 },
    { q: "They organized the whole party by  _____ .  (themselves)",               options: ['they', 'them', 'themselves', 'theirs'], ans: 2 },
  ],
  grammar: [
    { q: "Last year, we  _____  (go) on an amazing school trip.",                  options: ['go', 'goed', 'went', 'gone'],                        ans: 2, hint: 'Topic: Past Simple' },
    { q: "Next week, I  _____  (start) a new hobby.",                              options: ['start', 'started', 'will start', 'am start'],        ans: 2, hint: 'Topic: Future Simple' },
    { q: "This puzzle is  _____  than the last one.  (difficult)",                 options: ['difficulter', 'more difficult', 'most difficult', 'difficult'], ans: 1, hint: 'Topic: Comparatives' },
    { q: "She is the  _____  singer in the choir.  (talented)",                    options: ['more talented', 'talentedest', 'most talented', 'talented'], ans: 2, hint: 'Topic: Superlatives' },
    { q: "I  _____  (already/finish) my science project.",                        options: ['have already finished', 'has already finished', 'already finished', 'am already finishing'], ans: 0, hint: 'Topic: Present Perfect' },
    { q: "He  _____  (never/travel) outside the country.",                        options: ['have never traveled', 'has never traveled', 'never traveled', 'is never traveling'], ans: 1, hint: 'Topic: Present Perfect' },
    { q: "You  _____  finish your homework before playing outside.  (obligation)", options: ['can', 'could', 'must', 'may'],                       ans: 2, hint: 'Topic: Modal verbs - must' },
    { q: "_____  you help me with this box?  (asking for help)",                  options: ['Must', 'Should', 'Can', 'Have to'],                  ans: 2, hint: 'Topic: Modal verbs - can' },
    { q: "_____  she  _____  (finish) her homework yet?",                        options: ['Has / finished', 'Have / finished', 'Did / finish', 'Does / finish'], ans: 0, hint: 'Topic: Present Perfect - questions' },
    { q: "_____  it  _____  (rain) tomorrow?",                                    options: ['Will / rain', 'Does / rain', 'Is / rain', 'Did / rain'],          ans: 0, hint: 'Topic: Future Simple - questions' },
  ],
  prepositions: [
    { q: "The playground is  _____  the school and the parking lot.\n(with one on each side)", options: ['between', 'among', 'above', 'along'], ans: 0 },
    { q: "The teacher chose one winner  _____  all the students.\n(inside a group)", options: ['between', 'among', 'across', 'over'], ans: 1 },
    { q: "The children ran  _____  the field to the goal.\n(from one side to the other)", options: ['through', 'across', 'along', 'over'], ans: 1 },
    { q: "The train went  _____  a long tunnel under the mountain.\n(from one end to the other, inside it)", options: ['through', 'across', 'along', 'between'], ans: 0 },
    { q: "They walked  _____  the river on their way to school.\n(alongside it)",   options: ['along', 'across', 'through', 'among'], ans: 0 },
    { q: "The balloon floated  _____  the buildings.\n(higher than)",                options: ['above', 'below', 'among', 'between'], ans: 0 },
    { q: "She found her keys  _____  the pile of books.\n(inside a group of things)", options: ['between', 'among', 'above', 'behind'], ans: 1 },
    { q: "The border lies exactly  _____  the two countries.\n(exactly two places)", options: ['among', 'between', 'across', 'along'], ans: 1 },
  ],
  reading: [
    { q: 'What competition did Adam enter?',                                        options: ['A singing contest', 'A robot-building contest', 'A cooking contest', 'A running race'], ans: 1, type: 'mc' },
    { q: 'How long has Adam been building robots?',                                  options: ['One month', 'Six months', 'Two years', 'Five years'], ans: 2, type: 'mc' },
    { q: 'What will Adam\'s robot be able to do?',                                   options: ['Fly', 'Clean up small objects', 'Cook food', 'Talk'], ans: 1, type: 'mc' },
    { q: 'Who has helped Adam the most with his robot?',                             options: ['His teacher', 'His older sister', 'A stranger', 'Nobody'], ans: 1, type: 'mc' },
    { q: 'What must Adam finish before the competition?',                            options: ['A written report', 'A poster', 'A video', 'A song'], ans: 0, type: 'mc' },
    { q: 'What is more important to Adam than winning?',                             options: ['Money', 'Learning new things', 'Being famous', 'Free time'], ans: 1, type: 'sa' },
    { q: 'What could Adam\'s robot not do at first?',                                options: ['Move at all', 'Pick up small objects', 'Turn on', 'Make sounds'], ans: 1, type: 'sa' },
    { q: 'What has Adam learned from his mistakes while building the robot?',         options: ['Nothing new', 'How to fix problems patiently', 'To give up easily', 'To copy others\' work'], ans: 1, type: 'sa' },
    { q: 'How did Adam feel the day before the competition?',                        options: ['Bored', 'A little nervous but excited', 'Angry', 'Confused'], ans: 1, type: 'sa' },
    { q: 'What did Adam\'s sister say to encourage him?',                            options: ['That he should give up', 'That he has worked harder than anyone', 'That the contest was not important', 'Nothing at all'], ans: 1, type: 'sa' },
    { q: '✅ TRUE or FALSE:\n"Adam has been building robots for two years."',          options: ['TRUE ✓', 'FALSE ✗'], ans: 0, type: 'tf' },
    { q: '✅ TRUE or FALSE:\n"Adam\'s robot could pick up small objects from the very first day."', options: ['TRUE ✓', 'FALSE ✗'], ans: 1, type: 'tf' },
  ]
};

const ET_READING_PASSAGE_G6_6 = [
  { heading: 'Adam\'s Robot', text: null },
  { heading: null, text: "Adam has been building robots for two years, ever since his older sister gave him his first robotics kit. Next month, he will enter the biggest robot-building competition in the region. He must finish writing a report about his robot before the big day." },
  { heading: null, text: "At first, Adam's robot could not even move properly, let alone pick up small objects. He tried many times and made lots of mistakes, but he never gave up. \"I have learned so much from my mistakes,\" Adam says. \"Each failure taught me how to fix problems more patiently.\"" },
  { heading: null, text: "This year's robot is more advanced than any robot Adam has ever built. It will be able to clean up small objects and sort them by colour. His sister, who has helped him the most with coding, is very proud of how far he has come." },
  { heading: null, text: "The night before the competition, Adam felt a little nervous but also very excited. His sister told him, \"You have worked harder than anyone else I know. No matter what happens tomorrow, you should be proud of yourself.\"" },
  { heading: null, text: "For Adam, learning new things is more important than winning any prize. \"I love building robots because every day I discover something new,\" he said with a smile, getting ready for the biggest day of his robotics journey so far." }
];

// ===== ADMIN: IMPORTED CONTENT REVIEW (ניהול חידונים) =====
// Read-only preview of imported questions as students will see them. Publishing is done
// with `node tools/import-content.mjs --publish <ids>` followed by a deploy.
const IMPORT_SUBJECT_NAMES = { hebrew: 'עברית', english: 'אנגלית', math: 'מתמטיקה' };

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderAdminImportReview() {
  const listEl = document.getElementById('admin-import-list');
  const summaryEl = document.getElementById('admin-import-summary');
  if (!listEl || !summaryEl) return;
  if (!isAdminLoggedIn) { navigate('admin-login'); return; }

  const items = getContentImports();
  const grade = document.getElementById('admin-import-grade')?.value || 'all';
  const subject = document.getElementById('admin-import-subject')?.value || 'all';
  const status = document.getElementById('admin-import-status')?.value || 'draft';

  const count = st => items.filter(i => i.status === st).length;
  summaryEl.textContent = `סה״כ ${items.length} שאלות מיובאות · ${count('draft')} טיוטות · ${count('published')} מפורסמות`;

  const shown = items.filter(i =>
    (grade === 'all' || String(i.grade) === grade) &&
    (subject === 'all' || i.subject === subject) &&
    (status === 'all' || i.status === status));

  if (!shown.length) {
    listEl.innerHTML = '<p style="color:#666;text-align:center;margin:30px 0">אין שאלות להצגה</p>';
    return;
  }

  listEl.innerHTML = shown.map(i => `
    <div class="admin-section import-card">
      <div class="import-meta">
        <span class="import-badge ${i.status === 'published' ? 'published' : 'draft'}">${i.status === 'published' ? 'מפורסם' : 'טיוטה'}</span>
        <span>כיתה ${i.grade === 6 ? 'ו׳' : 'ג׳'} · ${IMPORT_SUBJECT_NAMES[i.subject] || escapeHtml(i.subject)} · ${escapeHtml(i.topic)}</span>
        <code dir="ltr">${escapeHtml(i.id)} → ${escapeHtml(i.target)}</code>
      </div>
      <div class="quiz-question" dir="${textDir(i.question, i.subject === 'math' ? 'ltr' : 'rtl')}">${escapeHtml(i.question)}</div>
      <div class="import-options">
        ${i.options.map((o, idx) => `<div class="quiz-option${idx === i.correct ? ' correct' : ''}" dir="auto">${escapeHtml(o)}</div>`).join('')}
      </div>
      ${i.explanation ? `<div class="quiz-feedback correct" dir="${textDir(i.explanation)}">💡 ${escapeHtml(i.explanation)}</div>` : ''}
      ${i.edited ? `<div class="import-note">✏️ ${escapeHtml(i.edited)}</div>` : ''}
    </div>`).join('');
}

// ===== VERSION FOOTER =====
(function renderVersionFooter() {
  const el = document.getElementById('app-version-footer');
  if (!el || typeof APP_VERSION === 'undefined') return;
  el.textContent = `${APP_CHANNEL} · v${APP_VERSION} · ${APP_BUILD_DATE} · שמשון היה כאן`;
})();


// ===== GAME REGISTRY =====
// One list of every game: route, title, icon, which subjects it belongs to, and whether
// the current grade has content for it. Used by the "all games" screen and "continue".
const ALL_SUBJECTS = ['hebrew', 'english', 'math'];
const SUBJECT_META = {
  hebrew: { name: 'עברית', icon: '📖' },
  english: { name: 'אנגלית', icon: '🔤' },
  math: { name: 'מתמטיקה', icon: '🔢' },
  mixed: { name: 'כל המקצועות', icon: '⚡' },
};
const hasItems = arr => Array.isArray(arr) && arr.length > 0;
// Spelling needs English words with a Hebrew hint ({ word, hebrewHint }). Grade 6's generalDictation is a
// plain list of Hebrew words, so grade 6 spells the English words of its dictation bank instead.
function spellingWords(d) {
  const ok = w => w && typeof w.word === 'string' && /[A-Za-z]/.test(w.word) && w.hebrewHint;
  const own = (Array.isArray(d?.generalDictation) ? d.generalDictation : []).filter(ok);
  if (own.length || profile?.grade !== 6) return own;
  try { return (getGrade6DictationWords() || []).filter(ok); } catch { return []; }
}
function hasSpellingWords(d) { return spellingWords(d).length > 0; }

const GAME_REGISTRY = [
  { route: 'quiz', title: 'חידון', icon: '❓', tone: 'blue', subjects: ALL_SUBJECTS, has: (d, s) => s === 'math' || hasItems(d[s]?.quiz) },
  { route: 'balloon-pop', title: 'פיצוץ בלונים', icon: '🎈', tone: 'rose', subjects: ALL_SUBJECTS, has: (d, s) => hasItems(d[s]?.flashcards) },
  { route: 'game-hangman', title: 'תלייה', icon: '🎯', tone: 'orange', subjects: ['hebrew', 'english'], has: (d, s) => hasItems(d.hangman?.[s]) },
  { route: 'game-memory', title: 'זיכרון', icon: '🧠', tone: 'green', subjects: ALL_SUBJECTS, has: (d, s) => hasItems(d.memory?.[s]) },
  { route: 'game-race', title: 'מרוץ ידע', icon: '🏎️', tone: 'blue', subjects: ALL_SUBJECTS, has: (d, s) => s === 'math' || hasItems(d[s]?.quiz) },
  { route: 'game-fill-blank', title: 'השלם את החסר', icon: '✏️', tone: 'teal', subjects: ALL_SUBJECTS, has: (d, s) => hasItems(getFillBlankSource(s)) },
  { route: 'game-true-false', title: 'נכון או לא', icon: '✅', tone: 'green', subjects: ALL_SUBJECTS, has: () => true },
  { route: 'game-scramble', title: 'ערבוב מילים', icon: '🔀', tone: 'amber', subjects: ['hebrew'], has: d => hasItems(d.hangman?.hebrew) },
  { route: 'reading-comp', title: 'הבנת הנקרא', icon: '📖', tone: 'green', subjects: ['hebrew'], has: d => hasItems(d.readingComprehension) },
  { route: 'game-spelling', title: 'איות', icon: '🐝', tone: 'amber', subjects: ['english'], has: d => hasSpellingWords(d) },
  { route: 'dictation', title: 'הכתבה באנגלית', icon: '📝', tone: 'orange', subjects: ['english'], has: () => true },
  { route: 'game-speed-math', title: 'מתמטיקה מהירה', icon: '⚡', tone: 'pink', subjects: ['math'], has: () => true },
  { route: 'game-word-problems', title: 'בעיות מילוליות', icon: '🧩', tone: 'blue', subjects: ['math'], has: d => hasItems(d.mathWordProblems) },
  { route: 'geometry-quiz', title: 'גאומטריה', icon: '📐', tone: 'green', subjects: ['math'], has: d => hasItems(d.math?.geometryQuiz) },
  { route: 'multiplication-quiz', title: 'לוח הכפל', icon: '✖️', tone: 'amber', subjects: ['math'], has: d => hasItems(d.math?.multiplicationQuiz) },
  { route: 'exam-review-play', title: 'חזרה למבחן', icon: '📝', tone: 'rose', subjects: ALL_SUBJECTS, has: (d, s) => typeof examReviewExams === 'function' && examReviewExams(s).length > 0 },
  { route: 'game-patterns', title: 'מה חסר?', icon: '🔢', tone: 'purple', subjects: ['math'], has: () => true },
  { route: 'game-sentence', title: 'סדר את המשפט', icon: '🧱', tone: 'teal', subjects: ['hebrew', 'english'], has: (d, s) => sentenceSource(s).length >= 4 },
  { route: 'root-play', title: 'הכתבה לפי שורש', icon: '🌱', tone: 'green', subjects: ['hebrew'], has: () => typeof rootPack === 'function' && !!rootPack() },
  { route: 'game-lightning', title: 'מהיר ומדויק', icon: '⚡', tone: 'amber', subjects: ['mixed'], has: () => true },
];

function findGame(route) { return GAME_REGISTRY.find(g => g.route === route) || null; }

function availableGames(subject) {
  const d = getData();
  return GAME_REGISTRY.filter(g => g.subjects.includes(subject) && g.has(d, subject));
}

// Remember the last game so Home can offer "continue"
function rememberLastGame(route, subject) {
  const g = findGame(route);
  if (!g || !currentUserId) return;
  progress.lastPlayed = { route, subject, title: g.title, icon: g.icon, at: Date.now() };
  saveProgress(progress);
}

function continueLastGame() {
  const last = progress.lastPlayed;
  if (last && findGame(last.route)) navigate(last.route, last.subject);
}

// ===== HOME HUB =====
function updateHomeHub() {
  const info = levelInfo(progress.xp);
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  set('home-level', `רמה ${info.level}`);
  set('home-xp-text', `${info.into} / ${info.needed} XP`);
  set('home-stars', progress.stars || 0);
  const fill = document.getElementById('home-xp-fill');
  if (fill) fill.style.width = info.pct + '%';

  const doneToday = progress.dailyChallengeDate === new Date().toDateString();
  const daily = document.getElementById('home-daily-card');
  if (daily) daily.classList.toggle('is-done', doneToday);
  set('home-daily-sub', doneToday
    ? `✅ הושלם היום (${progress.dailyChallengeScore ?? 0}%) · חזרו מחר`
    : '5 שאלות מכל המקצועות · XP כפול');

  const last = progress.lastPlayed;
  const cont = document.getElementById('home-continue-card');
  if (cont) {
    const ok = last && findGame(last.route) && (findGame(last.route).has(getData(), last.subject));
    cont.classList.toggle('hidden', !ok);
    if (ok) {
      set('home-continue-icon', last.icon || '▶️');
      const subjName = findGame(last.route).subjects.includes('mixed') ? SUBJECT_META.mixed.name : (SUBJECT_META[last.subject]?.name || '');
      set('home-continue-sub', `${last.title} · ${subjName}`);
    }
  }
}

// ===== ALL GAMES SCREEN =====
function renderAllGames() {
  const el = document.getElementById('all-games-list');
  if (!el) return;
  el.innerHTML = ['mixed', ...ALL_SUBJECTS].map(subject => {
    const games = availableGames(subject);
    if (!games.length) return '';
    return `<h3 class="section-title">${SUBJECT_META[subject].icon} ${SUBJECT_META[subject].name}</h3>
      <div class="feature-grid">${games.map(g => `
        <button class="feature-card" data-tone="${g.tone}" onclick="${subject === 'mixed' ? `navigate('${g.route}')` : `navigate('${g.route}', '${subject}')`}">
          <div class="feature-icon">${g.icon}</div>
          <div class="feature-name">${g.title}</div>
        </button>`).join('')}
      </div>`;
  }).join('');
}

// ===== TROPHIES SCREEN =====
// Level, achievements, and a real leaderboard of the profiles on this device.
function renderTrophies() {
  const info = levelInfo(progress.xp);
  const lv = document.getElementById('trophies-level');
  if (lv) {
    const nextUnlock = (() => {
      for (let l = info.level + 1; l <= info.level + 20; l++) {
        const u = unlocksAtLevel(l);
        const items = [...u.avatars, ...u.themes.map(t => `ערכת ${t}`)];
        if (items.length) return `ברמה ${l} נפתח: ${items.join(' · ')}`;
      }
      return '';
    })();
    lv.innerHTML = `
      <div class="trophy-level-badge">${info.level}</div>
      <div class="trophy-level-info">
        <div class="trophy-level-title">רמה ${info.level}</div>
        <div class="home-xp-track"><div class="home-xp-fill" style="width:${info.pct}%"></div></div>
        <div class="trophy-level-sub">${info.into} / ${info.needed} XP · ⭐ ${progress.stars || 0} כוכבים · 🔥 ${progress.streak || 0} ימים</div>
        ${nextUnlock ? `<div class="trophy-next">${nextUnlock}</div>` : ''}
      </div>`;
  }

  const ach = document.getElementById('trophies-achievements');
  if (ach) {
    const unlocked = progress.unlockedAchievements || [];
    const count = APP_DATA.achievements.filter(a => unlocked.includes(a.id)).length;
    ach.innerHTML = `<div class="trophy-count">${count} מתוך ${APP_DATA.achievements.length} הישגים</div>
      <div class="badges-grid">${APP_DATA.achievements.map(a => {
        const has = unlocked.includes(a.id);
        return `<div class="badge-item ${has ? '' : 'locked'}" title="${a.name}: ${a.desc}">
          <span>${has ? a.icon : '🔒'}</span><small>${a.name}</small></div>`;
      }).join('')}</div>`;
  }

  const lb = document.getElementById('trophies-leaderboard');
  if (lb) {
    const players = getAllUsers().map(u => {
      const p = loadProgressForUser(u.id);
      return { id: u.id, name: u.name, avatar: u.avatar, xp: p.xp || 0, level: levelInfo(p.xp).level, stars: p.stars || 0 };
    }).sort((a, b) => b.xp - a.xp);
    lb.innerHTML = players.length < 2
      ? '<p class="trophy-empty">כשעוד ילדים ישחקו במכשיר הזה, הם יופיעו כאן 👫</p>'
      : players.map((p, i) => `
        <div class="leaderboard-row ${p.id === currentUserId ? 'me' : ''}">
          <span class="lb-rank">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1)}</span>
          <span class="lb-avatar">${p.avatar}</span>
          <span class="lb-name">${escapeText(p.name)}${p.id === currentUserId ? ' (אני)' : ''}</span>
          <span class="lb-stars">רמה ${p.level} · ${p.xp} XP</span>
        </div>`).join('');
  }
}

// ===== GENERATED CONTENT (fills gaps, e.g. grade 3) =====
// Fill-in-the-blank source per subject: curated sets first, then generated/quiz fallbacks.
function getFillBlankSource(subject) {
  const data = getData();
  const asBlank = q => ({ sentence: q.question, options: q.options, answer: q.correct });
  if (subject === 'english') {
    if (hasItems(data.bigExam?.grammar)) {
      return data.bigExam.grammar.map(q => ({ sentence: q.question, options: q.options, answer: q.options.indexOf(q.answer) }));
    }
    return (data.english?.quiz || []).map(asBlank);
  }
  if (subject === 'math') {
    if (hasItems(data.mathBigExam?.fractions)) return data.mathBigExam.fractions.map(asBlank);
    return generateMathQuestions(normalizeGrade(profile?.grade), 10).map(asBlank);
  }
  return (data.hebrew?.quiz || []).map(asBlank);
}

// True/false statements built from the grade's own quiz questions:
// each question is shown with either its correct answer or one of its distractors.
function generateTrueFalseFromQuiz(subject) {
  const data = getData();
  const items = subject === 'math'
    ? generateMathQuestions(normalizeGrade(profile?.grade), 12)
    : (data[subject]?.quiz || []);
  return shuffle([...items]).slice(0, 12).map(q => {
    const truthful = Math.random() < 0.5;
    const wrongIdx = q.options.map((_, i) => i).filter(i => i !== q.correct);
    const shown = truthful || !wrongIdx.length ? q.options[q.correct] : q.options[wrongIdx[Math.floor(Math.random() * wrongIdx.length)]];
    const isTrue = shown === q.options[q.correct];
    const statement = /=\s*\?\s*$/.test(q.question)
      ? q.question.replace(/\?\s*$/, shown)
      : `${q.question}\nתשובה: ${shown}`;
    return { statement, isTrue };
  });
}

// ===== PARENT GATE =====
// Anything that leaves the app (email) or is meant for parents sits behind a small
// arithmetic check, as Google Play's Families policy expects for children's apps.
const CONTACT_EMAIL = 'ohadperets@gmail.com';   // contact button (behind the parent gate); hidden when empty

function openParentGate(action) {
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 6 + Math.floor(Math.random() * 4);
  const answer = String(a * b);
  const overlay = document.createElement('div');
  overlay.className = 'results-overlay';
  overlay.id = 'parent-gate';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `
    <div class="results-card">
      <div class="rc-emoji">👪</div>
      <h2 class="rc-title">להורים בלבד</h2>
      <p class="rc-summary">כדי להמשיך, ענו על השאלה:</p>
      <div class="gate-question" dir="ltr">${a} × ${b} = ?</div>
      <input type="number" inputmode="numeric" class="text-input gate-input" id="gate-input" aria-label="התשובה">
      <div class="gate-error hidden" id="gate-error">תשובה לא נכונה</div>
      <div class="rc-actions">
        <button class="results-btn results-btn-primary" data-gate="ok">המשך</button>
        <button class="results-btn" data-gate="cancel" style="grid-column: 1 / -1">ביטול</button>
      </div>
    </div>`;
  const close = () => overlay.remove();
  const submit = () => {
    if (document.getElementById('gate-input').value.trim() !== answer) {
      document.getElementById('gate-error').classList.remove('hidden');
      return;
    }
    close();
    if (action === 'contact' && CONTACT_EMAIL) window.location.href = `mailto:${CONTACT_EMAIL}?subject=BrainX`;
    if (action === 'privacy') {
      // in the Android app, external links open in the phone's browser
      if (BrainXCloud.isNativeApp()) window.location.href = 'https://brainxiq.com/privacy.html';
      else window.open('privacy.html', '_blank', 'noopener');
    }
  };
  overlay.addEventListener('click', e => {
    const k = e.target.closest && e.target.closest('[data-gate]')?.dataset.gate;
    if (k === 'ok') submit();
    if (k === 'cancel') close();
  });
  overlay.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') close(); });
  document.body.appendChild(overlay);
  T.after(() => document.getElementById('gate-input')?.focus(), 50);
}

// hide the contact button until a contact email is configured
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('btn-contact');
  if (btn && !CONTACT_EMAIL) btn.style.display = 'none';
});

