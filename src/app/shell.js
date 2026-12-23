export function isPortraitPhone(w, h, coarse) {
  return !!coarse && h > w;
}

const px = (v) => Math.round(parseFloat(v) || 0);

// The mobile shell: blocked browser defaults, safe-area insets, the poster of a phone
// held upright, auto-pause, fullscreen. Pause is a set of reasons kept by the caller; the shell only reports reasons
// 'rotate' and 'hidden'. `onPoster`: a touch on the poster.
export function createShell({ onPause, onResume, onResize, onPoster, releaseAll, isCoarse = () => matchMedia('(pointer: coarse)').matches }) {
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

  function stop(why) { releaseAll(); onPause(why); }

  function updateRotate() {
    const up = isPortraitPhone(window.innerWidth, window.innerHeight, isCoarse());
    rotate.dataset.up = up ? 'yes' : 'no';
    if (up) stop('rotate'); else onResume('rotate');
  }
  rotate.addEventListener('click', onPoster);

  // A new size alone lets go of nothing: the bars of a browser come and go under a thumb that is down.
  function layoutChanged() {
    onResize();
    updateRotate();
  }
  window.addEventListener('resize', layoutChanged);
  window.addEventListener('orientationchange', () => { releaseAll(); layoutChanged(); });
  window.visualViewport?.addEventListener('resize', layoutChanged);

  let gone = false;
  function hide() {
    gone = true;
    stop('hidden');
  }
  // Somebody is there again: the page is seen, or has the keys, or something is pressed on it.
  function here() { if (gone) { gone = false; onResume('hidden'); } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hide(); else here(); });
  window.addEventListener('blur', hide);
  window.addEventListener('pagehide', hide);
  window.addEventListener('focus', here);
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, here, { capture: true, passive: true });

  updateRotate();

  return {
    insets,
    here,
    // Both calls may be missing or refuse (iPhone has neither). A page that has the whole screen already does not ask: the browser would write over it how to get out.
    async requestImmersive() {
      if (!matchMedia('(display-mode: fullscreen)').matches) try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* refused */ }
      try { await screen.orientation?.lock?.('landscape'); } catch { /* refused */ }
    },
  };
}
