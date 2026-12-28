// Bootstrap: wire buttons/input, size the canvas, start the loop.
import { G, STATE, resizeState } from './state.js';
import { audio } from './audio.js';
import { initInput, queueDash } from './input.js';
import { Player } from './entities/player.js';
import { startGame, togglePause, returnToMainMenu, loop } from './game.js';
import { openShop, closeShop } from './shop.js';
import { els, updateHUD, updateMenuStats, syncAudioButtons } from './hud.js';

resizeState();
window.addEventListener('resize', resizeState);
G.player = new Player(); // preview ship for the menu attract mode
initInput({ startGame, togglePause });

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);
document.getElementById('back-to-menu-btn').addEventListener('click', returnToMainMenu);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('open-shop-start').addEventListener('click', () => openShop('start'));
document.getElementById('open-shop-gameover').addEventListener('click', () => openShop('gameover'));
document.getElementById('close-shop-btn').addEventListener('click', closeShop);
document.getElementById('open-howto-btn').addEventListener('click', () => {
  audio.init();
  if (!audio.muted && audio.musicMode === 'NONE') audio.startMenuMusic();
  syncAudioButtons();
  G.howtoOpen = true; els.howto.classList.remove('hidden');
});
document.getElementById('close-howto-btn').addEventListener('click', () => {
  G.howtoOpen = false; els.howto.classList.add('hidden');
});
els.menuAudio.addEventListener('click', () => {
  if (!audio.initialized) { audio.init(); audio.setMuted(false); }
  else audio.toggleMute();
  syncAudioButtons();
});
const dashBtn = document.getElementById('mobile-dash-btn');
dashBtn.addEventListener('touchstart', (e) => { e.preventDefault(); queueDash(); }, { passive: false });
dashBtn.addEventListener('click', queueDash);

document.getElementById('mute-btn').addEventListener('click', () => { audio.init(); audio.toggleMute(); syncAudioButtons(); });

// UI click sound for every button (pause/mobile-dash excluded: they already play their own sound).
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn || btn.id === 'pause-btn' || btn.id === 'mobile-dash-btn') return;
  audio.init(); audio.playClick();
});

// Browsers block audio before a gesture: start menu music on first interaction anywhere.
// The menu AUDIO button is excluded here — its own click handler owns that first tap,
// otherwise unlock (pointerdown) + toggle (click) would instantly mute the opening music.
let audioUnlocked = false;
const unlockAudio = (e) => {
  if (audioUnlocked) return;
  if (e.target?.closest?.('#menu-audio-btn, #mute-btn')) return;
  audioUnlocked = true;
  audio.init();
  if (G.state === STATE.MENU && !audio.muted && audio.musicMode === 'NONE') audio.startMenuMusic();
  syncAudioButtons();
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

updateMenuStats(); syncAudioButtons(); updateHUD();
requestAnimationFrame(loop);
