# NEON DODGE: OVERDRIVE

A fast-paced neon arena survival game built with HTML5 Canvas and vanilla JavaScript ES modules — no build step, no dependencies. Dodge hazards, chain shard combos, graze enemies for bonus points, survive the Boss every 30 seconds, and spend banked shards in the Hangar on ship cosmetics.

## How to Run

The game uses ES modules, which browsers block over `file://` — serve the folder with any static server:

```bash
npx serve .          # or: python -m http.server 8000
```

Then open the local URL it prints (e.g. `http://localhost:3000`). Visual Studio Code users can right-click `index.html` → **Open with Live Server**.

## Controls

| Action | Input |
| --- | --- |
| Move | Mouse / touch drag, or `WASD` / arrow keys |
| Dash (blink + brief invulnerability, 1.6s cooldown) | `Shift`, `Space`, right-click, or the on-screen DASH button |
| Pause / resume | `P`, `Esc`, or the ❚❚ button |
| Quick start / restart | `Space` or `Enter` (on menu / crash screens) |

## Gameplay

- **Shards & combo** — collect cyan shards to raise your multiplier (up to ×10). Each pickup refreshes the 3.5s combo timer. At ×10, **Overdrive Fever** activates: double score and double shard payouts, golden visuals, and a 174 BPM drum & bass track.
- **Near-miss graze** — skimming a hazard inside your dashed graze ring grants bonus points and combo. Dash *through* hazards safely — you'll graze them instead of dying.
- **Boss Core (every 30s)** — a warning banner plays, then the Boss enters firing spiral bullet volleys and dropping golden shards (worth 2×). Defeat it (or EMP it) for +1,000 points.

### Hazards

| Hazard | Behavior |
| --- | --- |
| Bouncer Orb | Pink spiky orb bouncing around the arena |
| Seeker Mine | Orange dart that steers toward you |
| Laser Beam | Telegraphing warned beam that fires across the arena |
| Pulse Ring | Expanding purple ring from a fixed point |
| Gravity Well | Pulls your ship toward its center |
| Splitter Orb | Orange orb that splits into 3 fast bullets |
| Boss Core | Periodic boss with spiral bullet patterns |

### Power-ups (hexagonal mods)

| Mod | Effect |
| --- | --- |
| `S` Shield | Absorbs the next hit |
| `T` Slow-Mo | 5s of 0.45× time dilation for hazards |
| `M` Magnet | 7s of strong shard attraction |
| `B` EMP Blast | Wipes all hazards on screen and instantly defeats the Boss |

## Hangar / Shop

Shards collected during a run are banked at game over and persist in `localStorage`. Spend them in the **Hangar / Shop** (from the menu or crash screen) on:

- **Ship chassis** — Interceptor Arrow, Diamond Wing, Twin-Prong, Hex Drone
- **Color palettes** — Cyber Cyan, Solar Magenta, Acid Lime, Plasma Gold
- **Trail effects** — Standard Ribbon, Sparkle Dust, Digital Glitch

High score, shard bank, unlocks, equipped cosmetics, and mute preference are all saved locally.

## Music & Sound

All audio is synthesized live with the Web Audio API — no audio files:

- **Menu:** 152 BPM chiptune square-wave theme (starts on first click/keypress, per browser autoplay rules)
- **Gameplay:** 124 BPM synthwave — driving saw bass, pads, retro drums
- **Boss:** 112 BPM darksynth midtempo (also during the warning)
- **Fever:** 174 BPM drum & bass

Every button plays a UI click sound. Use the ♪ AUDIO button (menu) or the speaker button (HUD) to mute.

## Project Structure

```
index.html            Markup: HUD, overlays (menu, how-to, pause, crash, shop)
css/
  style.css           Base styling, HUD, overlays, shop, boss/fever UI
  nyan.css            Opening-menu Nyan Cat background + menu stats
js/
  main.js             Bootstrap: wiring, canvas sizing, music unlock
  game.js             Game flow, spawner director, collisions, render loop
  state.js            Shared game state, canvas, resize, glow helper
  config.js           Tuning values, colors, shop catalog
  audio.js            SFX + adaptive music scheduler
  input.js            Keyboard / mouse / touch input
  hud.js              DOM read-outs (score, combo, dash, boss bar)
  effects.js          Particles, floating text, screen shake, EMP
  save.js             Persistent profile (localStorage)
  shop.js             Hangar/Shop overlay logic
  entities/
    player.js         Ship movement, blink-dash, cosmetics, trails
    items.js          Shards and power-up mods
    hazards.js        Bouncer, Seeker, Laser, PulseRing, GravityWell,
                      SplitterOrb, BossBullet, BossCore
```

## Performance Notes

- Concurrent hazards/projectiles/shards are capped so density can't grow unbounded as score/time increases.
- Glow (`shadowBlur`) is routed through an auto-quality system: if frames average below ~38 FPS, glow, particle counts, and starfield density are reduced automatically.

## Tech

- HTML5 Canvas 2D · vanilla ES modules · Web Audio API · `localStorage`
- Fonts: Orbitron + Rajdhani (Google Fonts)
