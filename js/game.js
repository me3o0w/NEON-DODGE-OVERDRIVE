// Game flow: start/pause/game-over, fever + boss directors, spawner, render loop.
import { G, STATE, ctx, setGlow } from './state.js';
import { STORAGE, TUNING } from './config.js';
import { audio } from './audio.js';
import { save, persistSave, getActivePalette } from './save.js';
import { Player } from './entities/player.js';
import { Shard, PowerUp } from './entities/items.js';
import { BouncerHazard, SeekerHazard, LaserHazard, PulseRingHazard, GravityWellHazard, SplitterOrbHazard, BossCore } from './entities/hazards.js';
import { spawnExplosion, addFloatingText, triggerShake, triggerShockwaveBlast, updateEffects, drawShockwaves, drawParticlesAndTexts } from './effects.js';
import * as hud from './hud.js';

export function startGame() {
  audio.init(); audio.startGameMusic(); hud.syncAudioButtons();
  G.state = STATE.PLAYING;
  Object.assign(G, {
    score: 0, survivalTime: 0, combo: 1, comboTimer: 0, maxCombo: 1, grazeCount: 0,
    shardsCollected: 0, runShards: 0, difficultyLevel: 1, timeScale: 1,
    feverMode: false, feverBeatTimer: 0, feverBeatStep: 0,
    nextBossTime: TUNING.bossInterval, bossWarnTimer: 0, activeBoss: null,
  });
  G.player = new Player();
  G.hazards = []; G.shards = []; G.powerups = []; G.particles = [];
  G.floatingTexts = []; G.shockwaves = []; G.dashGhosts = [];
  G.shardTimer = 0; G.hazardTimer = 0.8; G.powerupTimer = 6;
  for (let i = 0; i < 4; i++) G.shards.push(new Shard());
  hud.hideOverlays(); hud.updateHUD();
}
export function togglePause() {
  if (G.state === STATE.PLAYING) { G.state = STATE.PAUSED; hud.els.pause.classList.remove('hidden'); audio.stopAllMusic(); audio.playPause(); }
  else if (G.state === STATE.PAUSED) { G.state = STATE.PLAYING; hud.els.pause.classList.add('hidden'); audio.startGameMusic(); }
}
export function returnToMainMenu() {
  G.state = STATE.MENU;
  audio.init(); audio.startMenuMusic(); hud.syncAudioButtons();
  G.feverMode = false; G.activeBoss = null; G.bossWarnTimer = 0;
  G.hazards = []; G.shards = []; G.powerups = [];
  hud.hideOverlays(); hud.els.start.classList.remove('hidden');
  hud.updateMenuStats(); hud.updateHUD();
}
export function gameOver() {
  G.state = STATE.GAMEOVER; audio.stopAllMusic(); audio.playCrash(); triggerShake(0.5, 22);
  spawnExplosion(G.player.x, G.player.y, getActivePalette().primary, 45);
  spawnExplosion(G.player.x, G.player.y, '#ff007f', 35);
  G.feverMode = false; G.activeBoss = null; G.bossWarnTimer = 0;
  const finalScore = Math.floor(G.score);
  let isRecord = false;
  if (finalScore > G.highScore) {
    G.highScore = finalScore; isRecord = true;
    localStorage.setItem(STORAGE.highScore, String(G.highScore));
  }
  save.totalShards += G.runShards; // bank this run's shards for the Hangar
  persistSave(); hud.updateMenuStats();
  hud.showGameOverStats(isRecord);
  hud.updateHUD();
  setTimeout(() => hud.els.gameover.classList.remove('hidden'), 550);
}
function bumpCombo(step) {
  G.combo = Math.min(TUNING.comboMax, +(G.combo + step).toFixed(1));
  if (G.combo > G.maxCombo) G.maxCombo = G.combo;
  G.comboTimer = TUNING.comboWindow;
}
function spawnHazard() {
  if (G.hazards.length >= 40) return; // cap concurrent hazards: count otherwise grows with score/time and lags
  const roll = Math.random(), lvl = G.difficultyLevel;
  if (lvl >= 3 && roll < 0.16) G.hazards.push(new GravityWellHazard());
  else if (lvl >= 2 && roll < 0.30) G.hazards.push(new SplitterOrbHazard());
  else if (lvl >= 3 && roll < 0.48) G.hazards.push(new LaserHazard());
  else if (lvl >= 2 && roll < 0.65) G.hazards.push(new PulseRingHazard());
  else if (roll < 0.82) G.hazards.push(new SeekerHazard());
  else G.hazards.push(new BouncerHazard());
}

export function updateGame(dt) {
  G.gridOffset = (G.gridOffset + 45 * dt * G.timeScale) % 50;
  if (G.shakeTime > 0) { G.shakeTime -= dt; if (G.shakeTime <= 0) G.shakeIntensity = 0; }
  if (G.state === STATE.PAUSED) return;
  updateEffects(dt);
  if (G.state === STATE.MENU) {
    G.menuTime += dt;
    for (const mp of G.menuParticles) {
      mp.x += mp.vx * dt; mp.y += mp.vy * dt;
      if (mp.y < -10) { mp.y = G.height + 10; mp.x = Math.random() * G.width; }
      if (mp.x < -10) mp.x = G.width + 10;
      if (mp.x > G.width + 10) mp.x = -10;
    }
  }
  if (G.state !== STATE.PLAYING) return;

  G.survivalTime += dt;
  const newLevel = 1 + Math.floor(G.survivalTime / 15);
  if (newLevel > G.difficultyLevel) {
    G.difficultyLevel = newLevel;
    audio.playLevelUp(); hud.showLevelBanner(newLevel);
    addFloatingText(G.width / 2, G.height * 0.35, `THREAT LEVEL ${newLevel}`, '#ffe600');
  }
  G.score += dt * (G.feverMode ? 30 : 12); // passive survival score (Fever doubles it)
  if (G.combo > 1) { G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 1; }

  // Overdrive Fever: at x10 combo everything pays double, with a beat track.
  if (G.combo >= TUNING.comboMax) {
    if (!G.feverMode) {
      G.feverMode = true;
      addFloatingText(G.player.x, G.player.y - 34, 'OVERDRIVE FEVER!', '#ffe600');
    }
    // (Fever DnB track is driven by the music scheduler in audio.js.)
  } else G.feverMode = false;

  // Boss every 30s: warning countdown (pause-safe, no setTimeout), then the Core.
  if (!G.activeBoss && G.bossWarnTimer <= 0 && G.survivalTime >= G.nextBossTime) {
    G.bossWarnTimer = TUNING.bossWarnTime;
    G.nextBossTime += TUNING.bossInterval;
    audio.playBossWarn();
  }
  if (G.bossWarnTimer > 0) {
    G.bossWarnTimer -= dt;
    if (G.bossWarnTimer <= 0) G.activeBoss = new BossCore();
  }
  if (G.activeBoss) {
    G.activeBoss.update(dt);
    if (G.activeBoss.life <= 0) { G.activeBoss.defeatBonus(); G.activeBoss = null; }
  }

  const p = G.player;
  p.update(dt);

  G.shardTimer -= dt;
  if (G.shardTimer <= 0 && G.shards.length < 6) { G.shards.push(new Shard()); G.shardTimer = 1.4; }
  G.powerupTimer -= dt;
  if (G.powerupTimer <= 0 && G.powerups.length < 2) { G.powerups.push(new PowerUp()); G.powerupTimer = 9 + Math.random() * 5; }
  G.hazardTimer -= dt * G.timeScale;
  if (G.hazardTimer <= 0) {
    spawnHazard();
    G.hazardTimer = Math.max(0.38, 1.35 - G.survivalTime * 0.015);
  }

  for (let i = G.shards.length - 1; i >= 0; i--) {
    const s = G.shards[i]; s.update(dt);
    if (Math.hypot(p.x - s.x, p.y - s.y) < p.radius + s.radius + 6) {
      bumpCombo(TUNING.comboStep); G.shardsCollected++;
      const golden = s.isGolden || G.feverMode;
      G.runShards += (s.isGolden ? 2 : 1) * (G.feverMode ? 2 : 1);
      const pts = Math.round(50 * G.combo * (G.feverMode ? 2 : 1));
      G.score += pts;
      audio.playShard(G.combo);
      spawnExplosion(s.x, s.y, golden ? '#ffe600' : '#00f3ff', 10);
      addFloatingText(s.x, s.y - 10, `+${pts}`, golden ? '#ffe600' : '#00f3ff');
      G.shards.splice(i, 1);
    }
  }
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const pu = G.powerups[i]; pu.update(dt);
    if (pu.life <= 0) { G.powerups.splice(i, 1); continue; }
    if (Math.hypot(p.x - pu.x, p.y - pu.y) < p.radius + pu.radius + 4) {
      audio.playPowerup(); spawnExplosion(pu.x, pu.y, pu.type.color, 18);
      if (pu.type.id === 'SHIELD') { p.hasShield = true; addFloatingText(pu.x, pu.y - 15, 'SHIELD ONLINE', '#00ff88'); }
      else if (pu.type.id === 'SLOWMO') { p.slowMoTimer = TUNING.slowMoDuration; addFloatingText(pu.x, pu.y - 15, 'TIME DILATION', '#00b8ff'); }
      else if (pu.type.id === 'MAGNET') { p.magnetTimer = TUNING.magnetDuration; addFloatingText(pu.x, pu.y - 15, 'SHARD MAGNET', '#c800ff'); }
      else if (pu.type.id === 'BLAST') triggerShockwaveBlast(p.x, p.y);
      G.powerups.splice(i, 1);
    }
  }
  for (let i = G.hazards.length - 1; i >= 0; i--) {
    const h = G.hazards[i]; h.update(dt);
    if (h.life <= 0) { G.hazards.splice(i, 1); continue; }
    const result = h.checkCollision(p);
    if (result === 'GRAZE') {
      G.grazeCount++; bumpCombo(0.1);
      const pts = Math.round(75 * G.combo); G.score += pts;
      audio.playGraze(); triggerShake(0.08, 4);
      addFloatingText(p.x, p.y - 24, `GRAZE +${pts}`, '#ffe600');
    } else if (result === 'HIT') {
      if (p.invulnTimer > 0) continue;
      if (p.hasShield) {
        p.hasShield = false; p.invulnTimer = 1.2;
        audio.playShieldBreak(); triggerShake(0.25, 14);
        spawnExplosion(p.x, p.y, '#00ff88', 25);
        addFloatingText(p.x, p.y - 25, 'SHIELD DEPLETED!', '#00ff88');
        G.hazards.splice(i, 1);
      } else { gameOver(); return; }
    }
  }
  hud.updateHUD();
}

function drawBackground() {
  ctx.save();
  ctx.fillStyle = '#9be9ff';
  const starStep = G.lowFx ? 3 : 1;
  for (let i = 0; i < G.stars.length; i += starStep) {
    const s = G.stars[i];
    s.y += s.z * 18 * 0.016; if (s.y > G.height) { s.y = 0; s.x = Math.random() * G.width; }
    ctx.globalAlpha = 0.25 + s.z * 0.5 + Math.sin(G.survivalTime * 2 + s.tw) * 0.15;
    ctx.fillRect(s.x, s.y, s.z * 2.2, s.z * 2.2);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  const grid = 50;
  ctx.save();
  const feverAlpha = 0.14 + Math.sin(G.survivalTime * 16) * 0.06;
  ctx.strokeStyle = G.feverMode ? `rgba(255,230,0,${feverAlpha})`
    : (G.player?.slowMoTimer > 0 ? 'rgba(0,184,255,0.12)' : 'rgba(0,243,255,0.07)');
  ctx.lineWidth = 1;
  ctx.beginPath(); // one batched path for the whole grid instead of ~60 strokes
  for (let x = G.gridOffset; x < G.width; x += grid) { ctx.moveTo(x, 0); ctx.lineTo(x, G.height); }
  for (let y = G.gridOffset; y < G.height; y += grid) { ctx.moveTo(0, y); ctx.lineTo(G.width, y); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,243,255,0.35)'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, G.width - 4, G.height - 4);
  ctx.restore();
}
export function renderGame() {
  ctx.clearRect(0, 0, G.width, G.height);
  ctx.save();
  if (G.shakeTime > 0) ctx.translate((Math.random() - 0.5) * G.shakeIntensity, (Math.random() - 0.5) * G.shakeIntensity);
  drawBackground();
  drawShockwaves();
  for (const s of G.shards) s.draw();
  for (const pu of G.powerups) pu.draw();
  for (const h of G.hazards) h.draw();
  if (G.activeBoss) G.activeBoss.draw();
  for (const g of G.dashGhosts) {
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.angle);
    ctx.globalAlpha = Math.max(0, g.alpha); ctx.fillStyle = g.color;
    if (G.player) G.player.drawShipShape(save.data.equippedShape, 0.95);
    ctx.fill(); ctx.restore();
  }
  if (G.player && (G.state === STATE.PLAYING || G.state === STATE.PAUSED)) G.player.draw();
  if (G.state === STATE.MENU) {
    for (const mp of G.menuParticles) {
      ctx.save(); ctx.fillStyle = mp.color; ctx.globalAlpha = 0.45;
      setGlow(10, mp.color);
      ctx.fillRect(mp.x, mp.y, mp.size, mp.size); ctx.restore();
    }
    if (G.player) {
      const palette = getActivePalette();
      const rx = Math.min(200, G.width * 0.28), ry = Math.min(85, G.height * 0.14);
      const cx = G.width / 2 + Math.cos(G.menuTime * 0.85) * rx;
      const cy = G.height / 2 + Math.sin(G.menuTime * 1.7) * ry;
      const ang = Math.atan2(Math.cos(G.menuTime * 1.7) * 1.7 * ry, -Math.sin(G.menuTime * 0.85) * 0.85 * rx);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      ctx.globalAlpha = 0.72; setGlow(24, palette.primary);
      G.player.drawShipShape(save.data.equippedShape, 1.5);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = palette.primary; ctx.stroke();
      ctx.restore();
    }
  }
  drawParticlesAndTexts();
  ctx.restore();
}
let lastTime = 0, perfAcc = 0, perfN = 0;
export function loop(timestamp) {
  const rawDt = lastTime ? (timestamp - lastTime) / 1000 : 0.016;
  const dt = Math.min(0.05, rawDt || 0.016);
  lastTime = timestamp;
  // Auto-quality: if frames average worse than ~38 FPS over 90 frames, drop glow/particles.
  if (!G.lowFx && rawDt > 0 && rawDt < 0.25) {
    perfAcc += rawDt; perfN++;
    if (perfN >= 90) { if (perfAcc / perfN > 0.026) G.lowFx = true; perfAcc = 0; perfN = 0; }
  }
  updateGame(dt); renderGame();
  requestAnimationFrame(loop);
}
