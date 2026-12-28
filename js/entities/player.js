// Player ship: keyboard/pointer movement, blink-dash, cosmetics from the Hangar.
import { G, STATE, ctx, keys, pointer, setGlow } from '../state.js';
import { TUNING } from '../config.js';
import { input } from '../input.js';
import { audio } from '../audio.js';
import { save, getActivePalette } from '../save.js';
import { spawnExplosion, triggerShake } from '../effects.js';

export class Player {
  constructor() {
    this.x = G.width / 2; this.y = G.height / 2; this.vx = 0; this.vy = 0;
    this.radius = 12; this.grazeRadius = 42; this.angle = -Math.PI / 2;
    this.trail = []; this.maxSpeed = 520; this.accel = 3600; this.friction = 0.86;
    this.dashCooldown = TUNING.dashCooldown; this.dashTimer = 0;
    this.hasShield = false; this.slowMoTimer = 0; this.magnetTimer = 0; this.invulnTimer = 0;
  }
  get dashReady() { return this.dashTimer <= 0; }
  get dashFrac() { return 1 - Math.max(0, this.dashTimer) / this.dashCooldown; }

  dash() {
    if (!this.dashReady || G.state !== STATE.PLAYING) return;
    // Blink toward the pointer when aiming with it, otherwise along the nose.
    let angle = this.angle;
    if (pointer.active) {
      const dx = pointer.x - this.x, dy = pointer.y - this.y;
      if (Math.hypot(dx, dy) > 8) angle = Math.atan2(dy, dx);
    }
    const palette = getActivePalette(), dist = TUNING.dashDistance, steps = 6;
    for (let i = 0; i < steps; i++) {
      G.dashGhosts.push({
        x: this.x + Math.cos(angle) * i * 18,
        y: this.y + Math.sin(angle) * i * 18,
        angle, alpha: 0.7 - i * 0.1, color: palette.primary,
      });
    }
    const m = this.radius + 6;
    this.x = Math.max(m, Math.min(G.width - m, this.x + Math.cos(angle) * dist));
    this.y = Math.max(m, Math.min(G.height - m, this.y + Math.sin(angle) * dist));
    this.angle = angle;
    this.dashTimer = this.dashCooldown;
    this.invulnTimer = Math.max(this.invulnTimer, TUNING.dashInvuln);
    audio.playDash(); triggerShake(0.12, 7);
    spawnExplosion(this.x, this.y, palette.primary, 12);
  }

  update(dt) {
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (this.slowMoTimer > 0) { this.slowMoTimer -= dt; G.timeScale = TUNING.slowMoScale; } else G.timeScale = 1;
    if (this.magnetTimer > 0) this.magnetTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (input.dashQueued) { input.dashQueued = false; this.dash(); }

    let moveX = 0, moveY = 0;
    if (keys.w || keys.ArrowUp) moveY -= 1;
    if (keys.s || keys.ArrowDown) moveY += 1;
    if (keys.a || keys.ArrowLeft) moveX -= 1;
    if (keys.d || keys.ArrowRight) moveX += 1;

    if (moveX || moveY) {
      pointer.active = false;
      const l = Math.hypot(moveX, moveY); moveX /= l; moveY /= l;
      this.vx += moveX * this.accel * dt; this.vy += moveY * this.accel * dt;
    } else if (pointer.active) {
      const dx = pointer.x - this.x, dy = pointer.y - this.y, dist = Math.hypot(dx, dy);
      if (dist > 4) { const s = Math.min(dist * 14, this.maxSpeed * 1.35); this.vx = dx / dist * s; this.vy = dy / dist * s; }
      else { this.vx *= 0.5; this.vy *= 0.5; }
    } else {
      this.vx *= Math.pow(this.friction, dt * 60); this.vy *= Math.pow(this.friction, dt * 60);
    }
    if (!pointer.active) {
      const sp = Math.hypot(this.vx, this.vy);
      if (sp > this.maxSpeed) { this.vx = this.vx / sp * this.maxSpeed; this.vy = this.vy / sp * this.maxSpeed; }
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    const m = this.radius + 6;
    if (this.x < m) { this.x = m; this.vx *= -0.5; } if (this.x > G.width - m) { this.x = G.width - m; this.vx *= -0.5; }
    if (this.y < m) { this.y = m; this.vy *= -0.5; } if (this.y > G.height - m) { this.y = G.height - m; this.vy *= -0.5; }

    if (Math.hypot(this.vx, this.vy) > 25) {
      let diff = Math.atan2(this.vy, this.vx) - this.angle;
      while (diff < -Math.PI) diff += Math.PI * 2; while (diff > Math.PI) diff -= Math.PI * 2;
      this.angle += diff * Math.min(1, dt * 18);
    }
    this.trail.push({ x: this.x, y: this.y, alpha: 1 });
    if (this.trail.length > 20) this.trail.shift();
    for (const t of this.trail) t.alpha -= dt * 3.5;

    if (save.data.equippedTrail === 'sparkle' && Math.hypot(this.vx, this.vy) > 40 && Math.random() < 0.65) {
      const palette = getActivePalette();
      G.particles.push({
        x: this.x + (Math.random() - 0.5) * 14, y: this.y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
        size: 2.5 + Math.random() * 2, color: Math.random() < 0.5 ? palette.primary : '#ffffff',
        alpha: 0.9, decay: 2.6,
      });
    }
  }

  drawShipShape(shapeId, size = 1) {
    ctx.beginPath();
    if (shapeId === 'diamond') {
      ctx.moveTo(16 * size, 0); ctx.lineTo(0, 12 * size); ctx.lineTo(-14 * size, 0); ctx.lineTo(0, -12 * size);
    } else if (shapeId === 'twin') {
      ctx.moveTo(16 * size, 7 * size); ctx.lineTo(2 * size, 3 * size); ctx.lineTo(2 * size, -3 * size);
      ctx.lineTo(16 * size, -7 * size); ctx.lineTo(-12 * size, -12 * size); ctx.lineTo(-8 * size, 0); ctx.lineTo(-12 * size, 12 * size);
    } else if (shapeId === 'hex') {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 3 * i, px = Math.cos(a) * 13 * size, py = Math.sin(a) * 13 * size;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
    } else {
      ctx.moveTo(16 * size, 0); ctx.lineTo(-12 * size, 11 * size); ctx.lineTo(-7 * size, 0); ctx.lineTo(-12 * size, -11 * size);
    }
    ctx.closePath();
  }

  draw() {
    const palette = getActivePalette();
    if (G.feverMode) {
      ctx.save(); ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 16 + Math.sin(G.survivalTime * 18) * 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 2.5; setGlow(22, '#ffe600'); ctx.stroke();
      ctx.restore();
    }
    ctx.save(); ctx.beginPath(); ctx.arc(this.x, this.y, this.grazeRadius, 0, Math.PI * 2);
    ctx.strokeStyle = G.feverMode ? 'rgba(255,230,0,0.16)' : 'rgba(0,243,255,0.08)';
    ctx.lineWidth = 1; ctx.setLineDash([4, 6]); ctx.stroke(); ctx.restore();

    if (this.magnetTimer > 0) {
      ctx.save(); ctx.beginPath(); ctx.arc(this.x, this.y, 130 + Math.sin(G.survivalTime * 10) * 8, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(180,0,255,0.35)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    for (let i = 0; i < this.trail.length; i++) {
      const pt = this.trail[i]; if (pt.alpha <= 0) continue;
      const ratio = i / this.trail.length;
      ctx.save(); ctx.globalAlpha = pt.alpha * 0.38; ctx.fillStyle = palette.primary;
      if (save.data.equippedTrail === 'glitch') {
        ctx.fillRect(pt.x + (Math.random() - 0.5) * 12 - 5, pt.y + (Math.random() - 0.5) * 12 - 2, 10 * ratio, 4);
      } else {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, this.radius * ratio * 0.85, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.angle);
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    setGlow(18, palette.primary);
    this.drawShipShape(save.data.equippedShape, 1);
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = palette.primary; ctx.stroke();
    ctx.beginPath(); ctx.arc(-1, 0, 4, 0, Math.PI * 2); ctx.fillStyle = palette.primary; ctx.fill();
    ctx.restore();

    if (this.hasShield) {
      ctx.save(); ctx.beginPath(); ctx.arc(this.x, this.y, this.radius + 10, 0, Math.PI * 2);
      ctx.strokeStyle = '#00ff88'; ctx.lineWidth = 2.5; setGlow(15, '#00ff88'); ctx.stroke();
      ctx.fillStyle = 'rgba(0,255,136,0.12)'; ctx.fill(); ctx.restore();
    }
  }
}
