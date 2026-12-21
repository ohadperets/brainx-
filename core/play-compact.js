// Compact play screens (see play-compact.css).
// 1. Answer lists whose answers are all short (numbers, single words) get .qo-grid → a 2×2 grid
//    instead of a tall column, so the question, answers, feedback and "next" fit on a phone.
// 2. When feedback appears after an answer, an open reading passage (exam review) folds and the
//    "next" button is scrolled into view if it is still below the fold (long explanations).
// No timers, no network — a single MutationObserver on the main content.
(function () {
  const SHORT = 16; // characters

  function fitGrid(list) {
    const opts = Array.from(list.children).filter(el => el.tagName === 'BUTTON' || el.classList.contains('quiz-option'));
    const short = opts.length >= 2 && opts.length <= 4 && opts.length !== 3 &&
      opts.every(el => !el.querySelector('img, svg, table, br') && (el.textContent || '').trim().length <= SHORT);
    list.classList.toggle('qo-grid', short);
  }

  function revealNext(feedback) {
    if (feedback.classList.contains('hidden')) return;
    if (typeof window.matchMedia === 'function' && !window.matchMedia('(max-width: 1023px)').matches) return;
    const parent = feedback.parentElement;
    if (!parent) return;
    // the passage was read already — fold it so the explanation and "next" fit (tap to reopen)
    parent.querySelectorAll('details.er-passage[open]').forEach(d => d.removeAttribute('open'));
    const next = Array.from(parent.children).find(el => el.tagName === 'BUTTON' && !el.classList.contains('hidden')) || feedback;
    const main = document.getElementById('main-content');
    if (!main || typeof next.getBoundingClientRect !== 'function') return;
    const r = next.getBoundingClientRect(), m = main.getBoundingClientRect();
    if (r.bottom > m.bottom - 4) next.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }

  function start() {
    const root = document.getElementById('main-content');
    if (!root || typeof MutationObserver === 'undefined') return;
    root.querySelectorAll('.quiz-options').forEach(fitGrid);
    new MutationObserver(records => {
      const lists = new Set(), feedbacks = new Set();
      for (const rec of records) {
        const t = rec.target;
        if (!t || !t.classList) continue;
        if (rec.type === 'childList') {
          if (t.classList.contains('quiz-options')) lists.add(t);
          // a whole question block re-rendered at once (e.g. the daily challenge)
          rec.addedNodes.forEach(n => {
            if (n.nodeType !== 1) return;
            if (n.classList.contains('quiz-options')) lists.add(n);
            else if (n.firstElementChild) n.querySelectorAll('.quiz-options').forEach(l => lists.add(l));
          });
        } else if (t.classList.contains('quiz-feedback')) feedbacks.add(t);
      }
      lists.forEach(fitGrid);
      // observer callbacks run after the answer handler finished, so "next" is already shown
      feedbacks.forEach(revealNext);
    }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
