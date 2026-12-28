// Persistent profile: shard bank, unlocked cosmetics, equipped loadout.
import { STORAGE, SHOP_CATALOG } from './config.js';

const defaults = () => ({
  unlockedShapes: ['arrow'], unlockedColors: ['cyan'], unlockedTrails: ['ribbon'],
  equippedShape: 'arrow', equippedColor: 'cyan', equippedTrail: 'ribbon',
});
let parsed = null;
try { parsed = JSON.parse(localStorage.getItem(STORAGE.save) || 'null'); } catch { parsed = null; }

export const save = {
  totalShards: parseInt(localStorage.getItem(STORAGE.totalShards) || '0', 10),
  data: { ...defaults(), ...(parsed || {}) },
};
export function persistSave() {
  localStorage.setItem(STORAGE.totalShards, String(save.totalShards));
  localStorage.setItem(STORAGE.save, JSON.stringify(save.data));
}
export function getActivePalette() {
  return SHOP_CATALOG.colors.find((c) => c.id === save.data.equippedColor) || SHOP_CATALOG.colors[0];
}
