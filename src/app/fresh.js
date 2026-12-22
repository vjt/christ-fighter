// A tab that stays open, or comes back from the background, is still the page of the day it was opened. Every build
// has a directory of its own, so the page is the only thing that can be old: ask for it again, past any copy of
// the browser, and say whether it is another build.
const BUILD = /name="sb-build" content="([^"]+)"/;

// `getPage`: a promise of the html, never from the browser's copy. `store`: what lasts as long as the tab.
export function createFresh({ version, getPage, store }) {
  let next = null;
  return {
    // The build to load in place of this one, or null. A build is asked for once: if the page is still the old
    // one after a reload, somebody on the way is holding it, and a second reload would not help.
    get next() { return next !== null && store && store.getItem('sb-asked') !== next ? next : null; },
    async check() {
      if (version === 'dev') return;
      try {
        const found = BUILD.exec(await getPage())?.[1];
        next = found && found !== version ? found : null;
      } catch { /* no network: this build it is */ }
    },
    // Written down before the reload. If it cannot be, there is no reload: it could go on for ever.
    asked() { try { store.setItem('sb-asked', next); return true; } catch { next = null; return false; } },
  };
}
