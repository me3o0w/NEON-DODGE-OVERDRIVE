// Web Audio synthesizer: SFX plus an adaptive procedural music engine.
//   MENU  — 152 BPM chiptune (square-wave Nyan-style bounce)
//   GAME  — 124 BPM synthwave/outrun (saw bass, pads, retro drums)
//   BOSS  — 112 BPM darksynth midtempo (also during the boss warning)
//   FEVER — 174 BPM drum & bass (x10 combo)
// The GAME family crossfades instantly: scheduler checks boss/fever each step.
import { STORAGE } from './config.js';
import { G, STATE } from './state.js';

const BPM = { MENU: 152, GAME: 124, BOSS: 112, FEVER: 174 };
// Chord roots per bar (Hz): menu C–Am–F–G, game Am–F–C–G, boss Am–Am–F–E♭.
const PROG = {
  MENU: [130.81, 110.00, 87.31, 98.00],
  GAME: [110.00, 87.31, 130.81, 98.00],
  BOSS: [110.00, 110.00, 87.31, 77.78],
  FEVER: [110.00, 110.00, 130.81, 98.00],
};
const MINOR = [1, 6 / 5, 3 / 2, 2, 12 / 5, 3]; // root, ♭3, 5, 8ve, … for arp sparkle

class CyberAudio {
  constructor() {
    this.ctx = null; this.initialized = false;
    this.muted = localStorage.getItem(STORAGE.muted) === '1';
    this.musicMode = 'NONE'; // MENU | GAME | NONE (GAME resolves to GAME/BOSS/FEVER)
    this.schedulerTimer = null; this.step = 0; this.nextTime = 0; this.effMode = null;
    this.noiseBuffer = null;
  }
  init() {
    if (this.initialized) { if (this.ctx?.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.initialized = true;
    } catch { console.warn('Web Audio API not supported'); }
  }
  setMuted(v) {
    this.muted = v;
    localStorage.setItem(STORAGE.muted, v ? '1' : '0');
    if (v) this.stopAllMusic();
    else if (this.initialized) { this.ctx?.resume(); G.state === STATE.PLAYING ? this.startGameMusic() : this.startMenuMusic(); }
    return this.muted;
  }
  toggleMute() { return this.setMuted(!this.muted); }

  // ---------- music transport / scheduler ----------
  effectiveMode() {
    if (this.musicMode === 'MENU') return 'MENU';
    if (this.musicMode === 'GAME') {
      if (G.activeBoss || G.bossWarnTimer > 0) return 'BOSS';
      if (G.feverMode) return 'FEVER';
      return 'GAME';
    }
    return null;
  }
  startMenuMusic() { this.musicMode = 'MENU'; this._begin(); }
  startGameMusic() { this.musicMode = 'GAME'; this._begin(); }
  stopAllMusic() {
    if (this.schedulerTimer) { clearInterval(this.schedulerTimer); this.schedulerTimer = null; }
    this.musicMode = 'NONE'; this.effMode = null; this.step = 0;
  }
  _begin() {
    if (this.muted || !this.ctx) return;
    this.step = 0; this.effMode = null; this.nextTime = this.ctx.currentTime + 0.06;
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    this.schedulerTimer = setInterval(() => this.tick(), 25);
  }
  tick() {
    if (!this.ctx || this.muted) return;
    if (this.nextTime < this.ctx.currentTime - 0.1) this.nextTime = this.ctx.currentTime + 0.05;
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const mode = this.effectiveMode();
      if (!mode) return;
      if (mode !== this.effMode) { this.effMode = mode; this.step = 0; } // intensity switch lands on a downbeat
      this.scheduleStep(mode, this.step, this.nextTime);
      this.nextTime += 60 / BPM[mode] / 4; // 16th notes
      this.step++;
    }
  }
  scheduleStep(mode, step, t) {
    const s16 = step % 16, bar = Math.floor(step / 16) % 4;
    const root = PROG[mode][bar], stepDur = 60 / BPM[mode] / 4;
    if (mode === 'MENU') this.playMenuStep(s16, bar, root, t, stepDur);
    else if (mode === 'GAME') this.playGameStep(s16, bar, root, t, stepDur);
    else if (mode === 'BOSS') this.playBossStep(s16, bar, root, t, stepDur);
    else this.playFeverStep(s16, bar, root, t, stepDur);
  }
  // Chiptune: bouncy square arp on 8ths, octave bass, key-click hats, fake kick.
  playMenuStep(s, bar, root, t, d) {
    const arp8 = [2, 3, 4, 3, 2, 3, 4, 5, 4, 3, 2, 3, 5, 4, 3, 2]; // chord-tone indices (x root)
    const tones = [1, 5 / 4, 3 / 2, 2, 5 / 2, 3];
    if (s % 2 === 0) {
      const f = root * 2 * tones[arp8[Math.floor(s / 2) + bar * 2] % tones.length] / 1;
      this.toneAt(f, 'square', t, d * 0.92, 0.055);
      if (s % 4 === 0) this.toneAt(root * (s % 8 === 0 ? 1 : 2), 'square', t, d * 1.8, 0.05);
    }
    if (s % 4 === 0) this.toneAt(120, 'sine', t, 0.09, 0.12, 45);
    if (s % 4 === 2) this.noiseAt(t, 0.03, 0.035, 'highpass', 6000);
    if (s === 0) this.toneAt(root / 2, 'triangle', t, d * 14, 0.06); // warm skirt bass
  }
  // Synthwave: driving 8th saw bass, pad per bar, four-on-floor kick, offbeat hats.
  playGameStep(s, bar, root, t, d) {
    if (s % 2 === 0) {
      const oct = (s % 8 === 6) ? 2 : 1;
      this.toneAt(root * oct, 'sawtooth', t, d * 1.7, 0.085, null, 700);
    }
    if (s % 4 === 0) this.toneAt(120, 'sine', t, 0.11, 0.20, 42);
    if (s % 4 === 2) this.noiseAt(t, 0.04, 0.045, 'highpass', 7000);
    if (s === 0) {
      for (const m of [1, MINOR[1], MINOR[2]]) this.toneAt(root * 2 * m, 'triangle', t, d * 15, 0.028, null, 1800);
      if (bar % 2 === 0) this.toneAt(root * 4, 'square', t, d * 3, 0.022); // sparse lead ping
    }
  }
  // Darksynth: half-time kick, heavy snare, pitch-dropping saw bass, alarm stab.
  playBossStep(s, bar, root, t, d) {
    if (s === 0 || s === 8 || s === 10) this.toneAt(110, 'sine', t, 0.13, 0.24, 38);
    if (s === 4 || s === 12) this.noiseAt(t, 0.14, 0.13, 'bandpass', 1800);
    if (s % 2 === 0) {
      const f = root * (s % 8 === 6 ? 1.5 : 1);
      this.toneAt(f, 'sawtooth', t, d * 1.9, 0.11, f * 0.5, 900); // gritty pitch-drop
    }
    if (s % 4 === 2) this.noiseAt(t, 0.05, 0.05, 'highpass', 6500);
    if (s === 0) {
      this.toneAt(root * 4, 'sawtooth', t, d * 10, 0.035, root * 3.4, 2400);
      this.toneAt(root * 4 * 1.8, 'sawtooth', t, d * 10, 0.025, null, 2400);
    }
  }
  // DnB: 2-step kick/snare, hats every step, detuned reese bass, sparkle arp.
  playFeverStep(s, bar, root, t, d) {
    if (s === 0 || s === 10) this.toneAt(125, 'sine', t, 0.1, 0.22, 44);
    if (s === 4 || s === 12) this.noiseAt(t, 0.11, 0.12, 'bandpass', 1900);
    this.noiseAt(t, s % 4 === 2 ? 0.05 : 0.025, s % 2 ? 0.028 : 0.05, 'highpass', 7500);
    if ([0, 3, 6, 10, 12].includes(s)) {
      const f = root * (s === 6 ? 1.5 : 1);
      this.toneAt(f, 'sawtooth', t, d * 2.4, 0.06, f * 0.72, 1100);
      this.toneAt(f * 1.006, 'sawtooth', t, d * 2.4, 0.06, f * 0.72, 1100); // detuned pair = reese-ish
    }
    const sparkle = [2, 3, 4, 5, 4, 3, 2, 3][s % 8];
    this.toneAt(root * 2 * MINOR[sparkle % MINOR.length], 'square', t, d * 0.9, 0.032);
  }

  // ---------- low-level voices ----------
  toneAt(freq, type, t, duration, vol, slideFreq = null, filterFreq = null) {
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(Math.max(freq, 1), t);
    if (slideFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(slideFreq, 1), t + duration);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    if (filterFreq) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filterFreq;
      osc.connect(f); f.connect(gain);
    } else osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + duration + 0.02);
  }
  noiseAt(t, duration, vol, filterType = 'highpass', freq = 6000) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(f); f.connect(gain); gain.connect(this.ctx.destination);
    src.start(t, Math.random() * 0.4); src.stop(t + duration + 0.02);
  }
  playTone(freq, type, duration, vol = 0.15, slideFreq = null) {
    if (this.muted || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.toneAt(freq, type, this.ctx.currentTime, duration, vol, slideFreq);
  }

  // ---------- SFX ----------
  playShard(combo) { const f = 520 + Math.min(combo * 65, 800); this.playTone(f, 'sine', 0.14, 0.14, f * 1.35); }
  playGraze() { this.playTone(900, 'triangle', 0.12, 0.12, 1600); }
  playPowerup() {
    this.playTone(440, 'sine', 0.2, 0.15, 660);
    setTimeout(() => this.playTone(660, 'sine', 0.25, 0.15, 880), 60);
    setTimeout(() => this.playTone(880, 'triangle', 0.35, 0.18, 1320), 120);
  }
  playDash() { this.playTone(360, 'triangle', 0.16, 0.22, 1280); this.playTone(180, 'sine', 0.18, 0.14, 620); }
  playFeverBeat(step) {
    if (this.muted || !this.ctx) return;
    const notes = [110, 146.8, 164.8, 196], f = notes[step % notes.length];
    this.playTone(f, 'sawtooth', 0.08, 0.06, f * 0.85);
  }
  playBossWarn() { this.playTone(140, 'sawtooth', 0.4, 0.16, 95); setTimeout(() => this.playTone(110, 'sawtooth', 0.4, 0.16, 75), 240); }
  playBossDefeat() { this.playTone(520, 'triangle', 0.3, 0.2, 1040); setTimeout(() => this.playTone(260, 'sawtooth', 0.55, 0.25, 65), 100); }
  playLaserCharge() { this.playTone(180, 'sawtooth', 0.45, 0.06, 420); }
  playLaserFire() { this.playTone(680, 'sawtooth', 0.25, 0.16, 110); }
  playShockwave() { this.playTone(220, 'sine', 0.55, 0.28, 45); this.playTone(440, 'triangle', 0.4, 0.18, 90); }
  playShieldBreak() { this.playTone(320, 'square', 0.3, 0.2, 95); }
  playCrash() { this.playTone(150, 'sawtooth', 0.65, 0.3, 30); this.playTone(90, 'square', 0.7, 0.25, 25); }
  playPause() { this.playTone(600, 'sine', 0.12, 0.1, 400); }
  playClick() { this.playTone(740, 'square', 0.06, 0.10, 1180); this.playTone(1560, 'sine', 0.05, 0.06, 1560); }
}
export const audio = new CyberAudio();
