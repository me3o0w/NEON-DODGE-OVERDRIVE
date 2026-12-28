// Single mutable game-state object shared by every module (no globals).
import { STORAGE } from './config.js';

export const STATE = { MENU: 0, PLAYING: 1, PAUSED: 2, GAMEOVER: 3 };
export const canvas = document.getElementById('gameCanvas');
export const ctx = canvas.getContext('2d');

export const G = {
  state: STATE.MENU,
  width: window.innerWidth, height: window.innerHeight,
  score: 0, survivalTime: 0, combo: 1, comboTimer: 0, maxCombo: 1,
  grazeCount: 0, shardsCollected: 0, runShards: 0, difficultyLevel: 1,
  feverMode: false, feverBeatTimer: 0, feverBeatStep: 0,
  nextBossTime: 30, bossWarnTimer: 0, activeBoss: null, shopOpen: false, howtoOpen: false,
  menuTime: 0, menuParticles: [], lowFx: false, // lowFx: auto-quality drops expensive glow blurs
  highScore: parseInt(localStorage.getItem(STORAGE.highScore) || '0', 10),
  shakeTime: 0, shakeIntensity: 0, gridOffset: 0, timeScale: 1,
  stars: [],
  player: null, hazards: [], shards: [], powerups: [],
  particles: [], floatingTexts: [], shockwaves: [], dashGhosts: [],
  shardTimer: 0, hazardTimer: 0, powerupTimer: 0,
};

export const keys = { w: false, a: false, s: false, d: false, ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false };
export const pointer = { active: false, x: G.width / 2, y: G.height / 2, isTouch: false };

export function resizeState() {
  G.width = window.innerWidth; G.height = window.innerHeight;
  canvas.width = G.width; canvas.height = G.height;
  if (G.player && G.state === STATE.MENU) { G.player.x = G.width / 2; G.player.y = G.height / 2; }
  seedStars();
}
export function seedStars() {
  const count = Math.min(160, Math.floor((G.width * G.height) / 12000));
  G.stars = Array.from({ length: count }, () => ({
    x: Math.random() * G.width, y: Math.random() * G.height,
    z: 0.2 + Math.random() * 0.8, tw: Math.random() * Math.PI * 2,
  }));
  if (!G.menuParticles.length) {
    G.menuParticles = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random() * G.width, y: Math.random() * G.height,
      vx: (Math.random() - 0.5) * 28, vy: -12 - Math.random() * 24,
      size: 1.5 + Math.random() * 3,
      color: i % 3 === 0 ? '#00f3ff' : i % 3 === 1 ? '#ff007f' : '#ffe600',
    }));
  }
}
export const rand = (min, max) => min + Math.random() * (max - min);
// Canvas shadowBlur is the #1 frame killer; setGlow makes it droppable by auto-quality.
export function setGlow(blur, color) { ctx.shadowBlur = G.lowFx ? 0 : blur; ctx.shadowColor = color; }
