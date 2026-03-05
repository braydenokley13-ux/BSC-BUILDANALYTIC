// ─── BSC-BUILDANALYTIC v2: Animation Utilities ───────────────────────────────

/**
 * FLIP rank transition animation for a list of DOM rows.
 *
 * Usage:
 *   const snapshot = flipSnapshot('#leaderboard', '[data-player-id]');
 *   // ... update the DOM order ...
 *   flipPlay(snapshot, 400);
 *
 * @param {string} containerSelector - CSS selector for the list container
 * @param {string} itemSelector      - CSS selector for each movable item (must have data-player-id)
 * @returns {Map} snapshot of { id → top } positions
 */
function flipSnapshot(containerSelector, itemSelector = '[data-player-id]') {
  const container = document.querySelector(containerSelector);
  if (!container) return new Map();
  const snapshot = new Map();
  container.querySelectorAll(itemSelector).forEach(el => {
    const id = el.dataset.playerId;
    if (id) snapshot.set(id, el.getBoundingClientRect().top);
  });
  return snapshot;
}

/**
 * Play the FLIP animation after the DOM has been updated.
 *
 * @param {string} containerSelector - CSS selector for the list container
 * @param {string} itemSelector      - CSS selector for each movable item
 * @param {Map} snapshot             - position snapshot from flipSnapshot()
 * @param {number} duration          - animation duration in ms (default 400)
 */
function flipPlay(containerSelector, itemSelector, snapshot, duration = 400) {
  if (!snapshot || snapshot.size === 0) return;
  const container = document.querySelector(containerSelector);
  if (!container) return;

  container.querySelectorAll(itemSelector).forEach(el => {
    const id = el.dataset.playerId;
    if (!id || !snapshot.has(id)) return;

    const oldTop = snapshot.get(id);
    const newTop = el.getBoundingClientRect().top;
    const deltaY = oldTop - newTop;

    if (Math.abs(deltaY) < 1) return; // No movement needed

    // Instantly apply inverse transform
    el.style.transition = 'none';
    el.style.transform = `translateY(${deltaY}px)`;

    // Force reflow so the browser registers the initial state
    el.getBoundingClientRect();

    // Animate to natural position
    el.style.transition = `transform ${duration}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)`;
    el.style.transform = 'translateY(0)';

    // Clean up
    const cleanup = () => {
      el.style.transition = '';
      el.style.transform = '';
      el.removeEventListener('transitionend', cleanup);
    };
    el.addEventListener('transitionend', cleanup);
  });
}

/**
 * Animate a number counter from oldValue to newValue over duration ms.
 * @param {HTMLElement} el - the element whose textContent to animate
 * @param {number} from
 * @param {number} to
 * @param {number} duration
 */
function animateCounter(el, from, to, duration = 600) {
  if (!el) return;
  const start = performance.now();
  const diff = to - from;

  function step(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(from + diff * eased);
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

/**
 * Add a CSS "shake" animation to an element for a brief moment.
 * @param {HTMLElement} el
 */
function shakeElement(el) {
  if (!el) return;
  el.style.animation = 'none';
  el.getBoundingClientRect(); // force reflow
  el.style.animation = 'bsc-shake 0.4s ease';
  el.addEventListener('animationend', () => { el.style.animation = ''; }, { once: true });
}

// Inject shake keyframes if not already present
(function injectShakeKeyframes() {
  if (document.getElementById('bsc-anim-keyframes')) return;
  const style = document.createElement('style');
  style.id = 'bsc-anim-keyframes';
  style.textContent = `
    @keyframes bsc-shake {
      0%   { transform: translateX(0); }
      15%  { transform: translateX(-6px); }
      30%  { transform: translateX(6px); }
      45%  { transform: translateX(-5px); }
      60%  { transform: translateX(5px); }
      75%  { transform: translateX(-3px); }
      90%  { transform: translateX(3px); }
      100% { transform: translateX(0); }
    }
  `;
  document.head.appendChild(style);
})();
