import { hitTest } from './touch-layout.js';

// DOM wiring of Pointer Events. No pointer capture: down on the canvas, the rest on window,
// so a finger that slides off the glass still ends (or cancels) properly.
export function attachTouch(canvas, gestures, { onPause = () => {}, onAttackPress = () => {}, getLayout }) {
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e) => {
    e.preventDefault();
    const { x, y } = pos(e);
    const hit = hitTest(getLayout(), x, y);
    if (hit === 'pause') { onPause(); return; }
    // input latency (P8): when the press happened, matched in main.js with the tick that consumes it
    if (hit === 'light' || hit === 'heavy' || hit === 'lowLight' || hit === 'lowHeavy') onAttackPress(performance.now());
    gestures.down(e.pointerId, x, y, e.timeStamp);
  };
  const onMove = (e) => { const { x, y } = pos(e); gestures.move(e.pointerId, x, y, e.timeStamp); };
  const onUp = (e) => gestures.up(e.pointerId, e.timeStamp);
  const onCancel = (e) => gestures.cancel(e.pointerId);

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  return {
    detach() {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    },
  };
}
