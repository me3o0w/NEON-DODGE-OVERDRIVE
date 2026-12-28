// All DOM read-outs: score/combo/dash, fever border, boss bar, banners, stats.
import { G, STATE } from './state.js';
import { save } from './save.js';
import { audio } from './audio.js';
import { TUNING } from './config.js';

const $ = (id) => document.getElementById(id);
export const els = {
  container: $('game-container'),
  score: $('score-display'), combo: $('combo-display'), comboFill: $('combo-bar-fill'),
  best: $('best-display'),
  powerups: $('active-powerups'), start: $('start-screen'), gameover: $('gameover-screen'),
  pause: $('pause-screen'), shop: $('shop-screen'), howto: $('howto-modal'),
  menuBest: $('menu-best-score'), menuShards: $('menu-total-shards'), menuAudio: $('menu-audio-btn'),
  record: $('new-record-badge'), banner: $('level-banner'),
  dashHud: $('dash-hud'), dashFill: $('dash-bar-fill'), mobileDash: $('mobile-dash-btn'),
  bossBanner: $('boss-banner'), bossHud: $('boss-hud'), bossFill: $('boss-bar-fill'),
  finalScore: $('final-score'), finalCombo: $('final-combo'), finalGrazes: $('final-grazes'),
  finalTime: $('final-time'), finalShards: $('final-shards'),
};
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// DOM writes are cached: updateHUD runs every frame, but the DOM only changes on real changes.
const hudCache = { score: null, combo: null, comboW: null, best: null, dashW: null, bossW: null, badges: null, fever: null, inRun: null, bossUi: null, dashReady: null };
const setText = (el, key, val) => { if (hudCache[key] !== val) { hudCache[key] = val; el.textContent = val; } };
const setWidth = (el, key, pct) => { const v = `${Math.round(pct)}%`; if (hudCache[key] !== v) { hudCache[key] = v; el.style.width = v; } };
const setToggle = (el, key, cls, on) => { if (hudCache[key] !== on) { hudCache[key] = on; el.classList.toggle(cls, on); } };

export function updateHUD() {
  setText(els.score, 'score', Math.floor(G.score).toLocaleString());
  setText(els.combo, 'combo', G.feverMode ? '🔥 OVERDRIVE FEVER x10!' : `x${G.combo.toFixed(1)} MULTIPLIER`);
  setWidth(els.comboFill, 'comboW', G.combo > 1 ? Math.max(0, G.comboTimer / TUNING.comboWindow) * 100 : 0);
  setText(els.best, 'best', G.highScore.toLocaleString());
  setToggle(els.container, 'fever', 'fever-active', G.feverMode);

  const inRun = G.state === STATE.PLAYING || G.state === STATE.PAUSED;
  if (hudCache.inRun !== inRun) {
    hudCache.inRun = inRun;
    els.dashHud.classList.toggle('hidden', !inRun);
    els.mobileDash.classList.toggle('hidden', !inRun);
  }
  const bossUi = `${G.bossWarnTimer > 0}|${!!G.activeBoss}`;
  if (hudCache.bossUi !== bossUi) {
    hudCache.bossUi = bossUi;
    els.bossBanner.classList.toggle('hidden', G.bossWarnTimer <= 0);
    els.bossHud.classList.toggle('hidden', !G.activeBoss);
  }
  if (G.activeBoss) setWidth(els.bossFill, 'bossW', Math.max(0, G.activeBoss.life / G.activeBoss.maxLife) * 100);

  const p = G.player; if (!p) return;
  setWidth(els.dashFill, 'dashW', p.dashFrac * 100);
  setToggle(els.mobileDash, 'dashReady', 'on-cooldown', !p.dashReady);
  let html = '';
  if (p.hasShield) html += `<div class="powerup-badge" style="color:#00ff88">SHIELD ACTIVE</div>`;
  if (p.slowMoTimer > 0) html += `<div class="powerup-badge" style="color:#00b8ff">SLOW-MO ${p.slowMoTimer.toFixed(1)}s</div>`;
  if (p.magnetTimer > 0) html += `<div class="powerup-badge" style="color:#c800ff">MAGNET ${p.magnetTimer.toFixed(1)}s</div>`;
  if (hudCache.badges !== html) { hudCache.badges = html; els.powerups.innerHTML = html; }
}
export function showLevelBanner(level) {
  els.banner.textContent = `LEVEL ${level}`;
  els.banner.classList.remove('show'); void els.banner.offsetWidth;
  els.banner.classList.add('show');
}
export function showGameOverStats(isRecord) {
  els.finalScore.textContent = Math.floor(G.score).toLocaleString();
  els.finalCombo.textContent = `x${G.maxCombo.toFixed(1)}`;
  els.finalGrazes.textContent = G.grazeCount;
  els.finalTime.textContent = fmtTime(G.survivalTime);
  els.finalShards.textContent = `+${G.runShards}`;
  els.record.classList.toggle('hidden', !isRecord);
}
export function hideOverlays() {
  els.start.classList.add('hidden'); els.gameover.classList.add('hidden');
  els.pause.classList.add('hidden'); els.shop.classList.add('hidden'); els.howto.classList.add('hidden');
  G.shopOpen = false; G.howtoOpen = false;
}
export function updateMenuStats() {
  els.menuBest.textContent = G.highScore.toLocaleString();
  els.menuShards.textContent = save.totalShards.toLocaleString();
}
export function syncAudioButtons() {
  $('icon-sound-on').classList.toggle('hidden', audio.muted);
  $('icon-sound-off').classList.toggle('hidden', !audio.muted);
  if (els.menuAudio) {
    els.menuAudio.textContent = audio.muted ? '♪ AUDIO OFF' : '♪ AUDIO ON';
    els.menuAudio.classList.toggle('active', !audio.muted && audio.initialized);
  }
}
