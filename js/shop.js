// Hangar/Shop overlay: spend banked shards on ship shapes, colors, trails.
import { G } from './state.js';
import { SHOP_CATALOG } from './config.js';
import { save, persistSave } from './save.js';
import { audio } from './audio.js';
import { updateMenuStats } from './hud.js';

const $ = (id) => document.getElementById(id);
let returnTo = 'start';

export function openShop(from) {
  returnTo = from;
  G.shopOpen = true;
  $('start-screen').classList.add('hidden');
  $('gameover-screen').classList.add('hidden');
  $('shop-screen').classList.remove('hidden');
  renderShop();
}
export function closeShop() {
  G.shopOpen = false;
  $('shop-screen').classList.add('hidden');
  $(returnTo === 'gameover' ? 'gameover-screen' : 'start-screen').classList.remove('hidden');
}
function buildGrid(containerId, items, unlockedArr, equippedKey, isColor = false) {
  const container = $(containerId);
  container.innerHTML = '';
  for (const item of items) {
    const isUnlocked = unlockedArr.includes(item.id);
    const isEquipped = save.data[equippedKey] === item.id;
    const el = document.createElement('div');
    el.className = `shop-item ${isEquipped ? 'equipped' : ''}`;
    const status = isEquipped
      ? `<span class="shop-item-status status-equipped">EQUIPPED</span>`
      : isUnlocked
        ? `<span class="shop-item-status status-equip">EQUIP</span>`
        : `<span class="shop-item-status status-buy">◆ ${item.cost}</span>`;
    el.innerHTML = `
      ${isColor ? `<div class="shop-swatch" style="background:${item.primary}; box-shadow:0 0 12px ${item.primary};"></div>` : ''}
      <div class="shop-item-name">${item.name}</div>${status}`;
    el.addEventListener('click', () => {
      audio.init();
      if (isUnlocked) { save.data[equippedKey] = item.id; audio.playShard(3); }
      else if (save.totalShards >= item.cost) {
        save.totalShards -= item.cost; unlockedArr.push(item.id);
        save.data[equippedKey] = item.id; audio.playPowerup();
      } else audio.playShieldBreak();
      persistSave(); updateMenuStats(); renderShop();
    });
    container.appendChild(el);
  }
}
export function renderShop() {
  $('shop-shard-count').textContent = save.totalShards.toLocaleString();
  buildGrid('shop-shapes-grid', SHOP_CATALOG.shapes, save.data.unlockedShapes, 'equippedShape');
  buildGrid('shop-colors-grid', SHOP_CATALOG.colors, save.data.unlockedColors, 'equippedColor', true);
  buildGrid('shop-trails-grid', SHOP_CATALOG.trails, save.data.unlockedTrails, 'equippedTrail');
}
