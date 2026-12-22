// A phone may take the graphics chip away from a page, most of all from one in the background, and give it back when it likes. Without it there are no bodies in 3D:
// the game stands still until it is back, and the library puts all of it on the chip again by itself. If it is not back `patience` ms after the page is in sight, `giveUp`: painted.
export function watchContext(sheet, { pause, resume, giveUp, back, patience = 3000 }) {
  let gone = false, timer = null;
  const wait = () => { clearTimeout(timer); if (gone && document.visibilityState === 'visible') timer = setTimeout(() => { gone = false; giveUp(); resume(); }, patience); };
  sheet.addEventListener('webglcontextlost', () => { gone = true; pause(); wait(); });
  sheet.addEventListener('webglcontextrestored', () => { clearTimeout(timer); gone = false; back(); resume(); }); // after giving up too: it is there for the next match
  document.addEventListener('visibilitychange', wait);
}
