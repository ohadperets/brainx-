// ===== CORE / FEEDBACK — haptics, screen-reader announcements, and the playSound() entry point =====
// Sound itself is produced by AudioManager (core/audio.js): procedural WebAudio, themes, variations,
// music, per-event Studio settings. This file adds vibration + live-region announcements on top.
//
// Public API (unchanged, every game uses it):
//   playSound(id)        any id from AudioManager.EVENTS (correct, wrong, tap, nav, gameStart, star, win,
//                        levelup, record, achievement, points, streak, countdown, hurry, timeUp, puzzle,
//                        levelComplete, gameOver, transition)
//   Feedback.configure({ sound, volume, haptics, theme, music, musicVolume })
//   Feedback.correct() / wrong() / tap() / win()
//
// The AudioContext is created on the first tap, not at page load: browsers (iOS Safari in
// particular) keep a context created before a user gesture suspended, so early sounds were silent.

const Feedback = (() => {
  const prefs = { sound: true, volume: 0.7, haptics: true };

  function ensure() { return AudioManager.ensure(); }

  const HAPTICS = {
    correct: 12,
    streak: [10, 30, 10],
    achievement: [20, 40, 20, 40, 60],
    gameOver: [30],
    timeUp: [40, 60, 40],
    wrong: [28, 40, 28],
    win: [20, 40, 20, 40, 60],
    levelup: [30, 50, 30, 50, 80],
    record: [20, 30, 20, 30, 20],
  };

  function vibrate(type) {
    if (!prefs.haptics || !HAPTICS[type]) return;
    try { navigator.vibrate && navigator.vibrate(HAPTICS[type]); } catch (e) { /* not supported */ }
  }

  // Screen readers: announce the result of an answer
  const ANNOUNCE = { correct: 'נכון!', wrong: 'לא נכון', levelup: 'עלית רמה!', record: 'שיא חדש!', achievement: 'הישג חדש!', timeUp: 'נגמר הזמן' };
  function announce(type) {
    const el = document.getElementById('sr-live');
    if (!el || !ANNOUNCE[type]) return;
    el.textContent = '';
    setTimeout(() => { el.textContent = ANNOUNCE[type]; }, 30);
  }

  function play(type) {
    announce(type);
    vibrate(type);
    if (!prefs.sound) return;
    AudioManager.play(type);
  }

  return {
    ensure,
    play,
    configure(next = {}) {
      if (typeof next.sound === 'boolean') prefs.sound = next.sound;
      if (typeof next.haptics === 'boolean') prefs.haptics = next.haptics;
      if (typeof next.volume === 'number') prefs.volume = Math.max(0, Math.min(1, next.volume));
      AudioManager.configure({
        enabled: prefs.sound, master: prefs.volume,
        ...(typeof next.theme === 'string' ? { theme: next.theme } : {}),
        ...(typeof next.music === 'boolean' ? { music: next.music } : {}),
        ...(typeof next.musicVolume === 'number' ? { musicVolume: next.musicVolume } : {}),
      });
    },
    get prefs() { return { ...prefs }; },
    correct: () => play('correct'),
    wrong: () => play('wrong'),
    tap: () => play('tap'),
    win: () => play('win'),
  };
})();

// Compatibility: the rest of the app calls these names.
function ensureAudio() { return Feedback.ensure(); }
function playSound(type) { Feedback.play(type); }

// (Audio unlock on the first interaction is handled in core/audio.js.)

// UI feedback: a soft "whoosh" for navigation, a tiny click for other buttons
// (answer buttons have their own correct/wrong sounds).
document.addEventListener('click', e => {
  if (!e.target || !e.target.closest) return;
  const navEl = e.target.closest('.nav-item, .btn-back');
  if (navEl) { if (!navEl.disabled) playSound('nav'); return; }
  const el = e.target.closest(
    '.feature-card, .subject-card, .btn-primary, .btn-secondary, .btn-header-icon, .results-btn, .admin-menu-btn');
  if (el && !el.disabled) Feedback.tap();
}, { capture: true, passive: true });
