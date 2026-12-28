// Particles, floating score text, screen shake and the EMP shockwave.
import { G, ctx, setGlow } from './state.js';
import { audio } from './audio.js';

const MAX_PARTICLES = 350;
export function spawnExplosion(x, y, color, count = 22) {
  if (G.lowFx) count = Math.ceil(count / 2);
  if (G.particles.length > MAX_PARTICLES) G.particles.splice(0, G.particles.length - MAX_PARTICLES);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, speed = 60 + Math.random() * 340;
    G.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: 2 + Math.random() * 4, color, alpha: 1, decay: 1.4 + Math.random() * 1.5 });
  }
}
export function addFloatingText(x, y, text, color) {
  G.floatingTexts.push({ x, y, text, color, alpha: 1, vy: -55 });
}
export function triggerShake(duration, intensity) {
  G.shakeTime = Math.max(G.shakeTime, duration);
  G.shakeIntensity = Math.max(G.shakeIntensity, intensity);
}
export function triggerShockwaveBlast(x, y) {
  audio.playShockwave(); triggerShake(0.35, 16);
  if (G.activeBoss) { G.activeBoss.defeatBonus(); G.activeBoss = null; } // EMP one-shots the Boss
  G.shockwaves.push({ x, y, radius: 10, maxRadius: Math.max(G.width, G.height) * 0.9, alpha: 1 });
  let cleared = 0;
  for (const h of G.hazards) { if (h.x !== undefined && h.y !== undefined) spawnExplosion(h.x, h.y, '#ffe600', 12); cleared++; }
  G.hazards = []; // EMP clears everything — Splitters do not split when EMP'd.
  if (cleared > 0) { const bonus = cleared * 50; G.score += bonus; addFloatingText(x, y - 30, `EMP WIPE +${bonus}`, '#ffe600'); }
}
export function updateEffects(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.95; p.vy *= 0.95; p.alpha -= p.decay * dt;
    if (p.alpha <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.floatingTexts.length - 1; i >= 0; i--) {
    const ft = G.floatingTexts[i]; ft.y += ft.vy * dt; ft.alpha -= 1.1 * dt;
    if (ft.alpha <= 0) G.floatingTexts.splice(i, 1);
  }
  for (let i = G.shockwaves.length - 1; i >= 0; i--) {
    const sw = G.shockwaves[i];
    sw.radius += 1100 * dt; sw.alpha = 1 - sw.radius / sw.maxRadius;
    if (sw.alpha <= 0) G.shockwaves.splice(i, 1);
  }
  for (let i = G.dashGhosts.length - 1; i >= 0; i--) {
    G.dashGhosts[i].alpha -= dt * 3.5;
    if (G.dashGhosts[i].alpha <= 0) G.dashGhosts.splice(i, 1);
  }
}
export function drawShockwaves() {
  for (const sw of G.shockwaves) {
    ctx.save(); ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,230,0,${sw.alpha})`; ctx.lineWidth = 10; ctx.stroke(); ctx.restore();
  }
}
export function drawParticlesAndTexts() {
  // No save/restore per particle (hundreds/frame) — set state once, reset at the end.
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.alpha); ctx.fillStyle = p.color;
    setGlow(10, p.color);
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.font = '900 14px Orbitron, sans-serif'; ctx.textAlign = 'center';
  for (const ft of G.floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.alpha); ctx.fillStyle = ft.color;
    setGlow(8, ft.color);
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}
