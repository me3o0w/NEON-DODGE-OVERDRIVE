// Hazard roster: Bouncer, Seeker, Laser, PulseRing, GravityWell, SplitterOrb,
// plus BossBullet (shared projectile) and the periodic BossCore.
import { G, ctx, setGlow } from '../state.js';
import { audio } from '../audio.js';
import { triggerShake, spawnExplosion, addFloatingText } from '../effects.js';
import { Shard } from './items.js';

function circleHit(p, x, y, r, slack = 3) {
  if (Math.hypot(p.x - x, p.y - y) < p.radius + r - slack) return 'HIT';
  return null;
}
function grazeCheck(h, p, dist, r) {
  if (!h.grazed && dist < p.grazeRadius + r) { h.grazed = true; return 'GRAZE'; }
  return 'NONE';
}

export class BouncerHazard {
  constructor() {
    this.radius = 14 + Math.random() * 6;
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) { this.x = Math.random() * G.width; this.y = -this.radius; }
    else if (edge === 1) { this.x = G.width + this.radius; this.y = Math.random() * G.height; }
    else if (edge === 2) { this.x = Math.random() * G.width; this.y = G.height + this.radius; }
    else { this.x = -this.radius; this.y = Math.random() * G.height; }
    const tx = G.width * (0.25 + Math.random() * 0.5), ty = G.height * (0.25 + Math.random() * 0.5);
    const a = Math.atan2(ty - this.y, tx - this.x);
    const speed = (220 + G.difficultyLevel * 22) * (0.9 + Math.random() * 0.3);
    this.vx = Math.cos(a) * speed; this.vy = Math.sin(a) * speed;
    this.life = 14; this.grazed = false; this.rot = 0;
  }
  update(dt) {
    const d = dt * G.timeScale;
    this.x += this.vx * d; this.y += this.vy * d; this.rot += d * 4; this.life -= d;
    if (this.life < 13) {
      if (this.x < this.radius) { this.x = this.radius; this.vx = Math.abs(this.vx); }
      if (this.x > G.width - this.radius) { this.x = G.width - this.radius; this.vx = -Math.abs(this.vx); }
      if (this.y < this.radius) { this.y = this.radius; this.vy = Math.abs(this.vy); }
      if (this.y > G.height - this.radius) { this.y = G.height - this.radius; this.vy = -Math.abs(this.vy); }
    }
  }
  draw() {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    if (this.life < 1.5) ctx.globalAlpha = Math.max(0, this.life / 1.5);
    setGlow(16, '#ff007f');
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? this.radius : this.radius * 0.65, a = Math.PI / 8 * i;
      i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fillStyle = '#ff007f'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  checkCollision(p) {
    return circleHit(p, this.x, this.y, this.radius) || grazeCheck(this, p, Math.hypot(p.x - this.x, p.y - this.y), this.radius);
  }
}

export class SeekerHazard {
  constructor() {
    this.radius = 12;
    const a = Math.random() * Math.PI * 2, dist = Math.max(G.width, G.height) * 0.6;
    this.x = G.width / 2 + Math.cos(a) * dist; this.y = G.height / 2 + Math.sin(a) * dist;
    this.vx = 0; this.vy = 0; this.speed = 190 + G.difficultyLevel * 16; this.life = 8.5; this.grazed = false;
  }
  update(dt) {
    const d = dt * G.timeScale; this.life -= d;
    if (G.player) {
      const dx = G.player.x - this.x, dy = G.player.y - this.y, dist = Math.hypot(dx, dy) || 1;
      this.vx += (dx / dist * this.speed - this.vx) * 2.4 * d;
      this.vy += (dy / dist * this.speed - this.vy) * 2.4 * d;
    }
    this.x += this.vx * d; this.y += this.vy * d;
  }
  draw() {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(Math.atan2(this.vy, this.vx));
    if (this.life < 1.2) ctx.globalAlpha = Math.max(0, this.life / 1.2);
    setGlow(15, '#ff5500');
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-11, 9); ctx.lineTo(-6, 0); ctx.lineTo(-11, -9); ctx.closePath();
    ctx.fillStyle = '#ff5500'; ctx.fill(); ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  checkCollision(p) {
    return circleHit(p, this.x, this.y, this.radius, 2) || grazeCheck(this, p, Math.hypot(p.x - this.x, p.y - this.y), this.radius);
  }
}

export class LaserHazard {
  constructor() {
    this.warnTime = Math.max(0.75, 1.25 - G.difficultyLevel * 0.04);
    this.activeTime = 0.35; this.timer = 0; this.state = 'WARN';
    this.life = this.warnTime + this.activeTime; this.grazed = false; this.beamWidth = 26;
    const tx = G.player ? G.player.x + (Math.random() - 0.5) * 140 : G.width / 2;
    const ty = G.player ? G.player.y + (Math.random() - 0.5) * 140 : G.height / 2;
    const a = Math.random() * Math.PI, diag = Math.hypot(G.width, G.height);
    this.x1 = tx - Math.cos(a) * diag; this.y1 = ty - Math.sin(a) * diag;
    this.x2 = tx + Math.cos(a) * diag; this.y2 = ty + Math.sin(a) * diag;
    audio.playLaserCharge();
  }
  update(dt) {
    const d = dt * G.timeScale; this.timer += d; this.life -= d;
    if (this.state === 'WARN' && this.timer >= this.warnTime) { this.state = 'FIRE'; audio.playLaserFire(); triggerShake(0.18, 8); }
  }
  draw() {
    ctx.save();
    if (this.state === 'WARN') {
      const pr = this.timer / this.warnTime;
      ctx.beginPath(); ctx.moveTo(this.x1, this.y1); ctx.lineTo(this.x2, this.y2);
      ctx.strokeStyle = `rgba(255,0,85,${0.25 + pr * 0.55})`; ctx.lineWidth = 2 + pr * 3; ctx.setLineDash([12, 12]); ctx.stroke();
    } else {
      const fade = Math.max(0, this.life / this.activeTime);
      setGlow(25, '#ff0055');
      ctx.beginPath(); ctx.moveTo(this.x1, this.y1); ctx.lineTo(this.x2, this.y2);
      ctx.strokeStyle = `rgba(255,0,85,${fade})`; ctx.lineWidth = this.beamWidth * fade; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(this.x1, this.y1); ctx.lineTo(this.x2, this.y2);
      ctx.strokeStyle = `rgba(255,255,255,${fade})`; ctx.lineWidth = this.beamWidth * 0.4 * fade; ctx.stroke();
    }
    ctx.restore();
  }
  checkCollision(p) {
    if (this.state !== 'FIRE') return 'NONE';
    const C = this.x2 - this.x1, D = this.y2 - this.y1, lenSq = C * C + D * D;
    const param = lenSq ? ((p.x - this.x1) * C + (p.y - this.y1) * D) / lenSq : -1;
    const dist = Math.hypot(p.x - (this.x1 + param * C), p.y - (this.y1 + param * D));
    const half = this.beamWidth * 0.45;
    if (dist < p.radius + half) return 'HIT';
    return grazeCheck(this, p, dist, half);
  }
}

export class PulseRingHazard {
  constructor() {
    let tries = 0; // bounded: an unbounded retry here can freeze the tab on small screens
    do { this.x = 80 + Math.random() * (G.width - 160); this.y = 80 + Math.random() * (G.height - 160); }
    while (G.player && Math.hypot(this.x - G.player.x, this.y - G.player.y) < 160 && ++tries < 20);
    this.radius = 10; this.maxRadius = 240 + Math.random() * 100;
    this.expandSpeed = 140 + G.difficultyLevel * 10;
    this.life = this.maxRadius / this.expandSpeed; this.grazed = false;
  }
  update(dt) { const d = dt * G.timeScale; this.radius += this.expandSpeed * d; this.life -= d; }
  draw() {
    const alpha = Math.max(0, 1 - this.radius / this.maxRadius);
    ctx.save(); ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(180,0,255,${alpha * 0.9})`; ctx.lineWidth = 6;
    setGlow(15, '#b400ff'); ctx.stroke(); ctx.restore();
  }
  checkCollision(p) {
    const diff = Math.abs(Math.hypot(p.x - this.x, p.y - this.y) - this.radius);
    if (diff < p.radius + 3) return 'HIT';
    return grazeCheck(this, p, diff, 5);
  }
}

export class GravityWellHazard {
  constructor() {
    this.x = 120 + Math.random() * (G.width - 240); this.y = 120 + Math.random() * (G.height - 240);
    this.radius = 22; this.pullRadius = 175; this.life = 7.5; this.rot = 0; this.grazed = false;
  }
  update(dt) {
    const d = dt * G.timeScale; this.life -= d; this.rot += d * 4.5;
    const p = G.player;
    if (p && !p.invulnTimer) {
      const dx = this.x - p.x, dy = this.y - p.y, dist = Math.hypot(dx, dy);
      if (dist < this.pullRadius && dist > 12) {
        const pull = (1 - dist / this.pullRadius) * 260;
        p.vx += dx / dist * pull * d * 4; p.vy += dy / dist * pull * d * 4;
      }
    }
  }
  draw() {
    ctx.save(); ctx.translate(this.x, this.y);
    ctx.globalAlpha = this.life < 1.2 ? Math.max(0, this.life / 1.2) : 1;
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, this.pullRadius);
    grad.addColorStop(0, 'rgba(138,43,226,0.55)'); grad.addColorStop(0.5, 'rgba(75,0,130,0.18)'); grad.addColorStop(1, 'rgba(75,0,130,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, this.pullRadius, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(this.rot); ctx.strokeStyle = '#b400ff'; ctx.lineWidth = 2; ctx.setLineDash([14, 18]);
    ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]); ctx.beginPath(); ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#090014'; ctx.fill(); ctx.strokeStyle = '#d966ff'; ctx.lineWidth = 2.5;
    setGlow(16, '#b400ff'); ctx.stroke();
    ctx.restore();
  }
  checkCollision(p) {
    return circleHit(p, this.x, this.y, this.radius, 4) || grazeCheck(this, p, Math.hypot(p.x - this.x, p.y - this.y), this.radius);
  }
}

export class BossBullet {
  constructor(x, y, vx, vy, color = '#ff0055') {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.radius = 7; this.color = color; this.life = 6; this.grazed = false;
  }
  update(dt) {
    const d = dt * G.timeScale;
    this.x += this.vx * d; this.y += this.vy * d; this.life -= d;
    if (this.x < -30 || this.x > G.width + 30 || this.y < -30 || this.y > G.height + 30) this.life = 0;
  }
  draw() {
    ctx.save(); ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color; setGlow(12, this.color); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  }
  checkCollision(p) {
    return circleHit(p, this.x, this.y, this.radius, 2) || grazeCheck(this, p, Math.hypot(p.x - this.x, p.y - this.y), this.radius);
  }
}

export class SplitterOrbHazard {
  constructor() {
    this.radius = 16; this.x = Math.random() * (G.width - 80) + 40; this.y = -20;
    const a = Math.PI * 0.25 + Math.random() * Math.PI * 0.5;
    const speed = 185 + G.difficultyLevel * 12;
    this.vx = Math.cos(a) * speed; this.vy = Math.sin(a) * speed;
    this.splitTimer = 2.8; this.life = 10; this.grazed = false; this.hasSplit = false;
  }
  update(dt) {
    const d = dt * G.timeScale;
    this.x += this.vx * d; this.y += this.vy * d; this.splitTimer -= d; this.life -= d;
    if (this.x < this.radius || this.x > G.width - this.radius) this.vx *= -1;
    if (this.y > G.height - this.radius) this.vy *= -1;
    if (this.splitTimer <= 0 && !this.hasSplit) {
      this.hasSplit = true; this.life = 0;
      spawnExplosion(this.x, this.y, '#ff8800', 14);
      for (let i = 0; i < 3; i++) {
        const a = Math.PI * 2 / 3 * i + Math.random() * 0.4;
        G.hazards.push(new BossBullet(this.x, this.y, Math.cos(a) * 320, Math.sin(a) * 320, '#ff8800'));
      }
    }
  }
  draw() {
    ctx.save(); ctx.translate(this.x, this.y); setGlow(16, '#ff8800');
    ctx.beginPath(); ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#ff8800'; ctx.fill(); ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
  checkCollision(p) {
    return circleHit(p, this.x, this.y, this.radius) || grazeCheck(this, p, Math.hypot(p.x - this.x, p.y - this.y), this.radius);
  }
}

export class BossCore {
  constructor() {
    this.x = G.width / 2; this.y = -60;
    this.targetY = Math.min(130, G.height * 0.22);
    this.radius = 44; this.maxLife = 13; this.life = this.maxLife;
    this.rot = 0; this.fireTimer = 0.8; this.shardTimer = 2.6; this.spiralAngle = 0;
  }
  update(dt) {
    const d = dt * G.timeScale; this.life -= d; this.rot += d * 1.4;
    this.y += (this.targetY - this.y) * Math.min(1, d * 3.5);
    this.x = G.width / 2 + Math.sin(G.survivalTime * 1.2) * Math.min(180, G.width * 0.25);
    this.fireTimer -= d;
    if (this.fireTimer <= 0) {
      const count = 8, speed = 225 + G.difficultyLevel * 12;
      for (let i = 0; i < count; i++) {
        if (G.hazards.length >= 90) break; // cap projectiles: boss volleys otherwise pile up and lag
        const a = this.spiralAngle + Math.PI * 2 / count * i;
        G.hazards.push(new BossBullet(this.x, this.y, Math.cos(a) * speed, Math.sin(a) * speed, '#ff0055'));
      }
      this.spiralAngle += 0.35;
      this.fireTimer = Math.max(0.55, 0.9 - G.difficultyLevel * 0.04);
    }
    this.shardTimer -= d;
    if (this.shardTimer <= 0) {
      for (let i = 0; i < 3; i++) { if (G.shards.length < 12) G.shards.push(new Shard(this.x + (Math.random() - 0.5) * 90, this.y + 70 + Math.random() * 50, true)); }
      this.shardTimer = 3.2;
    }
  }
  draw() {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    setGlow(28, '#ff0055');
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i, px = Math.cos(a) * this.radius, py = Math.sin(a) * this.radius;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = 'rgba(30,0,18,0.9)'; ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#ff0055'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 16 + Math.sin(G.survivalTime * 10) * 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe600'; ctx.fill();
    ctx.restore();
  }
  defeatBonus() {
    audio.playBossDefeat(); triggerShake(0.45, 20);
    spawnExplosion(this.x, this.y, '#ffe600', 38);
    spawnExplosion(this.x, this.y, '#ff0055', 30);
    G.score += 1000;
    addFloatingText(this.x, this.y, 'BOSS DEFEATED +1000!', '#ffe600');
    for (let i = 0; i < 6; i++) {
      if (G.shards.length < 12) G.shards.push(new Shard(this.x + (Math.random() - 0.5) * 140, this.y + (Math.random() - 0.5) * 100, true));
    }
  }
}
