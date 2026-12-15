// Runs only on touch devices. Desktop is untouched.
const isTouch = window.matchMedia('(pointer: coarse)').matches;
const isInstalled =
  window.matchMedia('(display-mode: fullscreen)').matches ||
  window.matchMedia('(display-mode: standalone)').matches;

if (isTouch) {
  const root = document.documentElement;
  root.classList.add('is-touch');

  // Shown only if the phone is turned sideways (CSS controls this)
  const rotate = document.createElement('div');
  rotate.id = 'rotate';
  rotate.textContent = 'Please rotate your phone to portrait \u27F3';
  document.body.appendChild(rotate);

  async function goFullscreen() {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' });
      }
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('portrait');
      }
    } catch {
      /* unsupported (e.g. iPhone), ignore */
    }
  }

  // Tap-to-start overlay (fullscreen needs a tap). Skipped in the installed app.
  if (!isInstalled) {
    const start = document.createElement('div');
    start.id = 'start-screen';
    start.innerHTML = '<h1>The Lost Kingdom</h1><button id="start-btn">TAP TO START</button>';
    document.body.appendChild(start);
    start.querySelector('#start-btn').addEventListener('click', () => {
      goFullscreen();
      start.remove();
      queueLayout();
    });
  }

  // Small button to re-enter fullscreen
  const fsBtn = document.createElement('button');
  fsBtn.id = 'fs-btn';
  fsBtn.textContent = '\u26F6';
  fsBtn.setAttribute('aria-label', 'Fullscreen');
  fsBtn.addEventListener('click', goFullscreen);
  document.body.appendChild(fsBtn);

  const syncFsBtn = () => {
    const hidden = Boolean(document.fullscreenElement || isInstalled);
    fsBtn.style.display = hidden ? 'none' : 'block';
    root.classList.toggle('fs-btn-visible', !hidden);
  };
  document.addEventListener('fullscreenchange', syncFsBtn);
  syncFsBtn();

  // ---- Position the game view between the top HUD and the bottom controls ----
  const TOP_SELECTORS = ['.hud-top', '.hud-player-card', '.hud-minimap-box', '.hud-location-card', '.battle-top-bars'];
  const BOTTOM_SELECTORS = ['.hud-bottom', '.hud-actions', '.mobile-joystick-zone', '.mobile-action-wrap', '.battle-bottom-dock'];
  const CONTROLS_ROW_SELECTORS = ['.mobile-joystick-zone', '.mobile-action-wrap'];

  let lastTop = -1;
  let lastBottom = -1;
  let lastControlsH = -1;
  let queued = false;
  let dispatchingResize = false;

  const isVisibleEl = (el) => {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  function layout() {
    queued = false;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    let controlsTop = vh;
    for (const sel of CONTROLS_ROW_SELECTORS) {
      document.querySelectorAll(sel).forEach((el) => {
        if (!isVisibleEl(el)) return;
        controlsTop = Math.min(controlsTop, el.getBoundingClientRect().top);
      });
    }
    const controlsH = controlsTop < vh ? Math.max(118, Math.round(vh - controlsTop + 8)) : 134;
    if (controlsH !== lastControlsH) {
      lastControlsH = controlsH;
      root.style.setProperty('--controls-h', `${controlsH}px`);
    }

    let top = 0;
    for (const sel of TOP_SELECTORS) {
      document.querySelectorAll(sel).forEach((el) => {
        if (!isVisibleEl(el)) return;
        top = Math.max(top, el.getBoundingClientRect().bottom + 6);
      });
    }

    let bottomEdge = vh;
    for (const sel of BOTTOM_SELECTORS) {
      document.querySelectorAll(sel).forEach((el) => {
        if (!isVisibleEl(el)) return;
        bottomEdge = Math.min(bottomEdge, el.getBoundingClientRect().top - 6);
      });
    }

    const bottom = Math.max(0, vh - bottomEdge);
    const roundedTop = Math.max(0, Math.round(top));
    const roundedBottom = Math.max(0, Math.round(bottom));
    if (roundedTop === lastTop && roundedBottom === lastBottom) return;

    lastTop = roundedTop;
    lastBottom = roundedBottom;
    root.style.setProperty('--game-top', `${roundedTop}px`);
    root.style.setProperty('--game-bottom', `${roundedBottom}px`);

    const game = window.__LOST_KINGDOM_GAME__;
    if (game?.scale?.refresh) {
      game.scale.refresh();
    }
    dispatchingResize = true;
    try {
      window.dispatchEvent(new Event('resize'));
    } finally {
      dispatchingResize = false;
    }
  }

  function queueLayout() {
    if (dispatchingResize || queued) return;
    queued = true;
    requestAnimationFrame(layout);
  }

  window.addEventListener('resize', queueLayout);
  window.addEventListener('orientationchange', queueLayout);
  if (window.ResizeObserver) {
    new ResizeObserver(queueLayout).observe(document.body);
  }
  const overlayEl = document.getElementById('ui-overlay');
  if (overlayEl && window.MutationObserver) {
    new MutationObserver(queueLayout).observe(overlayEl, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', queueLayout, { once: true });
  }
  queueLayout();
}
