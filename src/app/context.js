// A phone may take the graphics chip away from a page, most of all from one in the background, and give it back when it likes. Without it there are no bodies in 3D, and their sheet is
// white: `lost`, and the game stands still, painted. The library puts all of it on the chip again by itself: `back(true)`, and it goes on as it was. If it is not back `patience` ms after the page
// is in sight, `goOn`: painted; and when it is back, `back(false)`: it is there for the next match.
export function watchContext(sheet, { lost, back, goOn, patience = 3000 }) {
  let gone = false, timer = null;
  const wait = () => { clearTimeout(timer); if (gone && document.visibilityState === 'visible') timer = setTimeout(() => { gone = false; goOn(); }, patience); };
  sheet.addEventListener('webglcontextlost', () => { gone = true; lost(); wait(); });
  sheet.addEventListener('webglcontextrestored', () => { clearTimeout(timer); const waited = gone; gone = false; back(waited); });
  document.addEventListener('visibilitychange', wait);
}
