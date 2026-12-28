// Collectibles: cyan shards and hexagonal power-up mods.
import { G, ctx, setGlow } from '../state.js';
import { POWERUP_TYPES } from '../config.js';

export class Shard {
  constructor(x = null, y = null, isGolden = false) {
    const m = 50;
    this.x = x !== null ? x : m + Math.random() * (G.width - m * 2);
    this.y = y !== null ? y : m + Math.random() * (G.height - m * 2);
    this.radius = isGolden ? 10 : 8; this.isGolden = isGolden;
    this.pulse = Math.random() * Math.PI * 2;
  }
  update(dt) {
    this.pulse += dt * 6;
    const p = G.player; if (!p) return;
    const dx = p.x - this.x, dy = p.y - this.y, dist = Math.hypot(dx, dy);
    const range = p.magnetTimer > 0 ? 290 : 75;
    if (dist < range && dist > 1) {
      const s = p.magnetTimer > 0 ? 680 : 280;
      this.x += dx / dist * s * dt; this.y += dy / dist * s * dt;
    }
  }
  draw() {
    const color = this.isGolden || G.feverMode ? '#ffe600' : '#00f3ff';
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.pulse * 0.5);
    const s = 1 + Math.sin(this.pulse) * 0.18; ctx.scale(s, s);
    setGlow(15, color);
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 10); ctx.lineTo(-8, 0); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
}

export class PowerUp {
  constructor() {
    const m = 70;
    this.x = m + Math.random() * (G.width - m * 2); this.y = m + Math.random() * (G.height - m * 2);
    this.radius = 15; this.life = 10; this.pulse = 0;
    this.type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
  }
  update(dt) { this.life -= dt; this.pulse += dt * 5; }
  draw() {
    if (this.life < 2 && Math.floor(this.life * 10) % 2 === 0) return;
    ctx.save(); ctx.translate(this.x, this.y);
    const s = 1 + Math.sin(this.pulse) * 0.12; ctx.scale(s, s);
    setGlow(20, this.type.color);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i + this.pulse * 0.3, px = Math.cos(a) * this.radius, py = Math.sin(a) * this.radius;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = 'rgba(10,15,30,0.9)'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = this.type.color; ctx.stroke();
    ctx.fillStyle = this.type.color; ctx.font = '900 13px Orbitron, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(this.type.label, 0, 1);
    ctx.restore();
  }
}
