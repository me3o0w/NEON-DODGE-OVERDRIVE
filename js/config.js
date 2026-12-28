// Shared tuning values, lookup tables, and the Hangar/Shop catalog.
export const COLORS = { cyan: '#00f3ff', pink: '#ff007f', yellow: '#ffe600', green: '#00ff88', blue: '#00b8ff', purple: '#c800ff', orange: '#ff5500' };
export const STORAGE = {
  highScore: 'neon_dodge_highscore', muted: 'neon_dodge_muted',
  totalShards: 'neon_dodge_total_shards', save: 'neon_dodge_save',
};
export const TUNING = {
  comboWindow: 3.5, comboStep: 0.2, comboMax: 10,
  dashCooldown: 1.6, dashDistance: 125, dashInvuln: 0.25,
  slowMoScale: 0.45, slowMoDuration: 5, magnetDuration: 7,
  bossInterval: 30, bossWarnTime: 1.6,
};
export const POWERUP_TYPES = [
  { id: 'SHIELD', color: COLORS.green, label: 'S' },
  { id: 'SLOWMO', color: COLORS.blue, label: 'T' },
  { id: 'MAGNET', color: COLORS.purple, label: 'M' },
  { id: 'BLAST', color: COLORS.yellow, label: 'B' },
];
export const SHOP_CATALOG = {
  shapes: [
    { id: 'arrow', name: 'Interceptor Arrow', cost: 0 },
    { id: 'diamond', name: 'Diamond Wing', cost: 50 },
    { id: 'twin', name: 'Twin-Prong', cost: 120 },
    { id: 'hex', name: 'Hex Drone', cost: 220 },
  ],
  colors: [
    { id: 'cyan', name: 'Cyber Cyan', cost: 0, primary: '#00f3ff', secondary: '#00b8ff' },
    { id: 'magenta', name: 'Solar Magenta', cost: 60, primary: '#ff007f', secondary: '#ff4d9e' },
    { id: 'lime', name: 'Acid Lime', cost: 120, primary: '#39ff14', secondary: '#00cc66' },
    { id: 'gold', name: 'Plasma Gold', cost: 250, primary: '#ffe600', secondary: '#ff9900' },
  ],
  trails: [
    { id: 'ribbon', name: 'Standard Ribbon', cost: 0 },
    { id: 'sparkle', name: 'Sparkle Dust', cost: 80 },
    { id: 'glitch', name: 'Digital Glitch', cost: 160 },
  ],
};
