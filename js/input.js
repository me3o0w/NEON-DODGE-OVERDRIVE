// Keyboard + mouse + touch. Dash requests are queued for the player to consume.
import { G, STATE, canvas, keys, pointer } from './state.js';

export const input = { dashQueued: false };
export function queueDash() { if (G.state === STATE.PLAYING) input.dashQueued = true; }
function setPointer(x, y, isTouch = false) {
  if (G.state !== STATE.PLAYING) return;
  pointer.active = true; pointer.isTouch = isTouch; pointer.x = x; pointer.y = y;
}
export function initInput({ startGame, togglePause }) {
  window.addEventListener('keydown', (e) => {
    if (e.key in keys) keys[e.key] = true;
    if (e.key.toLowerCase() in keys) keys[e.key.toLowerCase()] = true;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') queueDash();
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    if ((e.code === 'Space' || e.code === 'Enter') && G.state !== STATE.PLAYING && G.state !== STATE.PAUSED && !G.shopOpen && !G.howtoOpen) startGame();
    else if (e.code === 'Space' && G.state === STATE.PLAYING) queueDash();
  });
  window.addEventListener('keyup', (e) => {
    if (e.key in keys) keys[e.key] = false;
    if (e.key.toLowerCase() in keys) keys[e.key.toLowerCase()] = false;
  });
  canvas.addEventListener('mousemove', (e) => setPointer(e.clientX, e.clientY));
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); queueDash(); });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2) { queueDash(); return; } // right-click dash
    setPointer(e.clientX, e.clientY);
  });
  const onTouch = (e) => { e.preventDefault(); const t = e.touches[0]; setPointer(t.clientX, t.clientY - 35, true); };
  canvas.addEventListener('touchstart', onTouch, { passive: false });
  canvas.addEventListener('touchmove', onTouch, { passive: false });
}
