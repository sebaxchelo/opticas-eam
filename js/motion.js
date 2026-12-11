/* ==========================================================================
   ÓPTICAS EAM | Apple Tactile Button Micro-Interactions (Spring & Bubble)
   Scoped strictly to buttons and action controls (60fps GPU-only)
   ========================================================================== */

(function (global) {
  'use strict';

  /* Pop + tight localized bubble ONLY on icon/toggle action buttons */
  const ICON_POP_SELECTOR = [
    '.icon-btn:not(:disabled)',
    '.dock-btn:not(:disabled)',
    '.swatch-dot:not(:disabled)',
    '.slot-btn:not(:disabled)',
    '.slot-toggle:not(:disabled)'
  ].join(',');

  /* Tactile spring rebound + subtle localized bubble ONLY on buttons */
  const BUTTON_SPRING_SELECTOR = [
    '.btn:not(:disabled)',
    '.cat-tab:not(:disabled)',
    '.filter-pill:not(:disabled)',
    '.color-chip:not(:disabled)',
    '.day-btn:not(:disabled)',
    '.user-pill'
  ].join(',');

  const LIGHT_RING_SELECTOR = '.btn-primary, .btn-havana, .btn-olive, .dock-btn, .cat-tab.active, .day-btn.active, .slot-btn.selected, .slot-toggle.enabled, .admin-nav-btn.active';
  const OLIVE_RING_SELECTOR = '.btn-olive, .slot-toggle.enabled';

  const Motion = {
    lastClick: { x: null, y: null },

    prefersReducedMotion() {
      return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    },

    /* Spawns a subtle, localized translucent bubble strictly on the clicked button */
    spawnBubble(targetEl, customX, customY) {
      if (this.prefersReducedMotion()) return;
      let cx = customX;
      let cy = customY;

      if ((cx === undefined || cy === undefined) && targetEl && targetEl.getBoundingClientRect) {
        const rect = targetEl.getBoundingClientRect();
        cx = rect.left + rect.width / 2;
        cy = rect.top + rect.height / 2;
      }
      if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;

      const ring = document.createElement('span');
      ring.className = 'apple-bubble-ring';

      if (targetEl && targetEl.matches) {
        if (targetEl.matches(OLIVE_RING_SELECTOR)) ring.classList.add('is-olive');
        else if (targetEl.matches(LIGHT_RING_SELECTOR)) ring.classList.add('is-light');
      }

      const rect = targetEl && targetEl.getBoundingClientRect ? targetEl.getBoundingClientRect() : null;
      const baseSize = rect ? Math.max(20, Math.min(36, Math.min(rect.width, rect.height) * 0.88)) : 30;
      ring.style.width = `${baseSize}px`;
      ring.style.height = `${baseSize}px`;
      ring.style.left = `${cx}px`;
      ring.style.top = `${cy}px`;

      document.body.appendChild(ring);
      const cleanup = () => {
        if (ring.parentNode) ring.parentNode.removeChild(ring);
      };
      ring.addEventListener('animationend', cleanup, { once: true });
      setTimeout(cleanup, 400);
    },

    triggerClassAnimation(el, className, fallbackMs = 320) {
      if (!el || this.prefersReducedMotion()) return;
      el.classList.remove('apple-pop-active', 'apple-spring-rebound');
      void el.offsetWidth;
      el.classList.add(className);
      const cleanup = () => el.classList.remove(className);
      el.addEventListener('animationend', cleanup, { once: true });
      setTimeout(cleanup, fallbackMs);
    },

    pop(el, x, y) {
      this.triggerClassAnimation(el, 'apple-pop-active', 320);
      this.spawnBubble(el, x, y);
    },

    springRebound(el, x, y) {
      this.triggerClassAnimation(el, 'apple-spring-rebound', 300);
      this.spawnBubble(el, x, y);
    },

    init() {
      document.addEventListener('pointerdown', (e) => {
        if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
          Motion.lastClick = { x: e.clientX, y: e.clientY };
        }
      }, { passive: true, capture: true });

      document.addEventListener('click', (e) => {
        if (Motion.prefersReducedMotion()) return;
        const target = e.target;
        if (!target || !target.closest) return;

        const popEl = target.closest(ICON_POP_SELECTOR);
        if (popEl) {
          const rect = popEl.getBoundingClientRect();
          const hasRect = rect.width > 0 && rect.height > 0;
          const cx = hasRect ? (rect.left + rect.width / 2) : (e.clientX || Motion.lastClick.x);
          const cy = hasRect ? (rect.top + rect.height / 2) : (e.clientY || Motion.lastClick.y);
          Motion.pop(popEl, cx, cy);
          return;
        }

        const btnEl = target.closest(BUTTON_SPRING_SELECTOR);
        if (btnEl) {
          const rect = btnEl.getBoundingClientRect();
          const hasRect = rect.width > 0 && rect.height > 0;
          const cx = e.clientX || (hasRect ? rect.left + rect.width / 2 : Motion.lastClick.x);
          const cy = e.clientY || (hasRect ? rect.top + rect.height / 2 : Motion.lastClick.y);
          Motion.springRebound(btnEl, cx, cy);
        }
      }, { passive: true, capture: true });
    }
  };

  global.EAM_MOTION = Motion;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Motion.init());
  } else {
    Motion.init();
  }
})(window);
