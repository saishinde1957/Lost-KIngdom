// Runs only on touch devices. Desktop is untouched.
const isTouch = window.matchMedia('(pointer: coarse)').matches;
const isInstalled =
  window.matchMedia('(display-mode: fullscreen)').matches ||
  window.matchMedia('(display-mode: standalone)').matches;

if (isTouch) {
  document.documentElement.classList.add('is-touch');

  // "Please rotate" overlay (CSS shows it only in portrait)
  const rotate = document.createElement('div');
  rotate.id = 'rotate';
  rotate.textContent = 'Please rotate your phone to landscape \u27F3';
  document.body.appendChild(rotate);

  async function goFullscreen() {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' });
      }
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch {
      /* unsupported (e.g. iPhone), ignore */
    }
  }

  // Tap-to-start overlay (fullscreen must come from a user tap).
  // Skipped when the game is already running as an installed app.
  if (!isInstalled) {
    const start = document.createElement('div');
    start.id = 'start-screen';
    start.innerHTML = '<h1>The Lost Kingdom</h1><button id="start-btn">TAP TO START</button>';
    document.body.appendChild(start);
    start.querySelector('#start-btn').addEventListener('click', () => {
      goFullscreen();
      start.remove();
    });
  }

  // Small button to re-enter fullscreen if the player leaves it
  const fsBtn = document.createElement('button');
  fsBtn.id = 'fs-btn';
  fsBtn.textContent = '\u26F6';
  fsBtn.setAttribute('aria-label', 'Fullscreen');
  fsBtn.addEventListener('click', goFullscreen);
  document.body.appendChild(fsBtn);
  const syncFsBtn = () => {
    fsBtn.style.display = document.fullscreenElement || isInstalled ? 'none' : 'block';
  };
  document.addEventListener('fullscreenchange', syncFsBtn);
  syncFsBtn();
}
