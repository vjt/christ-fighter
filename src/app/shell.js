import { T } from '../data/strings.js';

export function isPortraitPhone(w, h, coarse) {
  return !!coarse && h > w;
}

const px = (v) => Math.round(parseFloat(v) || 0);

// The mobile shell: blocked browser defaults, safe-area insets, rotate notice, auto-pause,
// fullscreen. Pause is a set of reasons kept by the caller; the shell only reports reasons
// 'rotate' and 'hidden'.
export function createShell({ onPause, onResume, onResize, releaseAll, isCoarse = () => matchMedia('(pointer: coarse)').matches }) {
  const canvas = document.getElementById('game');
  const rotate = document.getElementById('rotate');
  const probe = document.getElementById('safe-probe');

  for (const t of ['touchstart', 'touchmove', 'touchend']) {
    canvas.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  }
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart']) {
    document.addEventListener(t, (e) => { if (!e.target?.closest?.('input, textarea')) e.preventDefault(); }); // who writes selects and pastes
  }

  function insets() {
    const cs = getComputedStyle(probe);
    return { t: px(cs.paddingTop), r: px(cs.paddingRight), b: px(cs.paddingBottom), l: px(cs.paddingLeft) };
  }

  function updateRotate() {
    if (isPortraitPhone(window.innerWidth, window.innerHeight, isCoarse())) {
      rotate.textContent = T.rotate;
      rotate.hidden = false;
      onPause('rotate');
    } else {
      rotate.hidden = true;
      onResume('rotate');
    }
  }

  function layoutChanged() {
    releaseAll();
    onResize();
    updateRotate();
  }
  window.addEventListener('resize', layoutChanged);
  window.addEventListener('orientationchange', layoutChanged);
  window.visualViewport?.addEventListener('resize', layoutChanged);

  function hide() {
    releaseAll();
    onPause('hidden');
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hide();
  });
  window.addEventListener('blur', hide);
  window.addEventListener('pagehide', hide);

  updateRotate();

  return {
    insets,
    // Both calls may be missing or refuse (iPhone has neither). A page that has the whole screen already does not ask: the browser would write over it how to get out.
    async requestImmersive() {
      if (!matchMedia('(display-mode: fullscreen)').matches) try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* refused */ }
      try { await screen.orientation?.lock?.('landscape'); } catch { /* refused */ }
    },
  };
}
