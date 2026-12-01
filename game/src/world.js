// The island: terrain, the lighthouse lamp, resource nodes, barricades, weather.
import { CONFIG, RESOURCE_KINDS, STAIRS, LIGHTHOUSE } from './config.js';
import { makeRng, rangeRng, clamp, dist } from './random.js';

export class Lamp {
  constructor() {
    this.x = LIGHTHOUSE.x;
    this.y = LIGHTHOUSE.y;
    this.fuel = 80;
    this.health = CONFIG.lampHealthMax;
    this.level = 1;
    this.beamAngle = -Math.PI / 2;
    this.beamSweep = 0;
  }

  get radius() {
    return CONFIG.lampBaseRadius + (this.level - 1) * CONFIG.lampRadiusPerLevel;
  }

  get lit() { return this.fuel > 0 && this.health > 0; }

  get fuelFrac() { return this.fuel / CONFIG.lampFuelMax; }

  update(dt, nightFrac) {
    if (this.lit) this.fuel = Math.max(0, this.fuel - CONFIG.lampFuelDrainPerSec * dt);
    this.beamSweep += dt * 0.35;
    this.beamAngle = -Math.PI / 2 + Math.sin(this.beamSweep) * 0.9;
  }

  refuel(inv) {
    if (inv.oil <= 0 || this.fuel >= CONFIG.lampFuelMax) return false;
    inv.oil -= 1;
    this.fuel = Math.min(CONFIG.lampFuelMax, this.fuel + CONFIG.lampRefuelPerOil);
    return true;
  }

  repair(inv) {
    if (inv.scrap < CONFIG.lampRepairCostScrap || this.health >= CONFIG.lampHealthMax) return false;
    inv.scrap -= CONFIG.lampRepairCostScrap;
    this.health = Math.min(CONFIG.lampHealthMax, this.health + CONFIG.lampRepairAmount);
    return true;
  }

  upgrade(inv) {
    if (this.level >= 3) return false;
    if (inv.oil < CONFIG.lampUpgradeCostOil || inv.scrap < CONFIG.lampUpgradeCostScrap) return false;
    inv.oil -= CONFIG.lampUpgradeCostOil;
    inv.scrap -= CONFIG.lampUpgradeCostScrap;
    this.level += 1;
    return true;
  }
}

export class ResourceNode {
  constructor(kind, x, y, rng) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.amount = RESOURCE_KINDS[kind].amount;
    this.bob = rng() * Math.PI * 2;
    this.depleted = false;
  }
}

export class Barricade {
  constructor(stairId, x, y) {
    this.stairId = stairId;
    this.x = x;
    this.y = y;
    this.health = CONFIG.barricadeHealthMax;
    this.level = 1;
  }

  get alive() { return this.health > 0; }
}

export class World {
  constructor(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.lamp = new Lamp();
    this.nodes = [];
    this.barricades = [];
    this.rocks = [];
    this.pools = [];
    this.tufts = [];
    this.rainDrops = [];
    this.lightning = 0;
    this.lightningTimer = 6 + this.rng() * 8;
    this.time = 0;
    this.wavePhase = 0;
    this.buildRocks();
    this.spawnNodes(true);
    this.buildRain();
  }

  buildRocks() {
    const rng = this.rng;
    for (let i = 0; i < 46; i++) {
      const a = rng() * Math.PI * 2;
      const r = 420 + rng() * 560;
      const x = LIGHTHOUSE.x + Math.cos(a) * r * 1.05;
      const y = LIGHTHOUSE.y + 120 + Math.sin(a) * r * 0.62;
      if (dist(x, y, LIGHTHOUSE.x, LIGHTHOUSE.y) < 150) continue;
      if (this.nearStair(x, y, 130)) continue;
      this.rocks.push({ x, y, r: 12 + rng() * 26 });
    }
    for (let i = 0; i < 7; i++) {
      const a = rng() * Math.PI * 2;
      const r = 380 + rng() * 420;
      this.pools.push({
        x: LIGHTHOUSE.x + Math.cos(a) * r,
        y: LIGHTHOUSE.y + 120 + Math.sin(a) * r * 0.6,
        r: 26 + rng() * 30,
      });
    }
    // Grass tufts and pebbles, placed once so they never flicker.
    for (let i = 0; i < 90; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * 850;
      this.tufts.push({
        x: LIGHTHOUSE.x + Math.cos(a) * r,
        y: LIGHTHOUSE.y + 120 + Math.sin(a) * r * 0.66,
        r: 2 + rng() * 5,
      });
    }
  }

  nearStair(x, y, d) {
    return STAIRS.some((s) => dist(x, y, s.x, s.y) < d);
  }

  // Nodes wash up on the beach ring: the shore band around the island edge.
  spawnNodes(first) {
    const rng = this.rng;
    const kinds = ['wood', 'wood', 'wood', 'oil', 'oil', 'fish', 'fish', 'scrap', 'scrap'];
    this.nodes = this.nodes.filter((n) => !n.depleted);
    const target = first ? 10 : CONFIG.nodesPerDawn;
    for (let i = this.nodes.length; i < target; i++) {
      const kind = kinds[Math.floor(rng() * kinds.length)];
      const a = rng() * Math.PI * 2;
      const rr = 560 + rng() * 260;
      const x = clamp(LIGHTHOUSE.x + Math.cos(a) * rr * 1.15, 90, CONFIG.worldWidth - 90);
      const y = clamp(LIGHTHOUSE.y + 120 + Math.sin(a) * rr * 0.72, 90, CONFIG.worldHeight - 90);
      if (dist(x, y, LIGHTHOUSE.x, LIGHTHOUSE.y) < 170) continue;
      if (this.nearStair(x, y, 90)) continue;
      this.nodes.push(new ResourceNode(kind, x, y, rng));
    }
  }

  buildRain() {
    for (let i = 0; i < 160; i++) {
      this.rainDrops.push({
        x: Math.random() * CONFIG.canvasWidth,
        y: Math.random() * CONFIG.canvasHeight,
        len: 10 + Math.random() * 14,
        speed: 520 + Math.random() * 260,
      });
    }
  }

  // A barricade stands at a stair gap, between the sea and the lighthouse.
  barricadeSpot(stair) {
    return {
      x: stair.x + stair.dirX * 95,
      y: stair.y + stair.dirY * 95,
    };
  }

  barricadeAt(stairId) {
    return this.barricades.find((b) => b.stairId === stairId && b.alive);
  }

  buildBarricade(stair, inv) {
    const existing = this.barricadeAt(stair.id);
    if (existing) {
      if (existing.level >= CONFIG.barricadeMaxLevel) return 'maxed';
      if (inv.wood < CONFIG.barricadeCostWood) return 'need-wood';
      inv.wood -= CONFIG.barricadeCostWood;
      existing.level += 1;
      existing.health = CONFIG.barricadeHealthMax;
      return 'reinforced';
    }
    if (inv.wood < CONFIG.barricadeCostWood) return 'need-wood';
    inv.wood -= CONFIG.barricadeCostWood;
    const spot = this.barricadeSpot(stair);
    this.barricades.push(new Barricade(stair.id, spot.x, spot.y));
    return 'built';
  }

  nearestStair(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const s of STAIRS) {
      const d = dist(x, y, s.x, s.y);
      if (d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  // The island is an ellipse; outside it is sea. The keeper stays on land.
  onLand(x, y) {
    const dx = (x - LIGHTHOUSE.x) / 1080;
    const dy = (y - (LIGHTHOUSE.y + 120)) / 720;
    return dx * dx + dy * dy <= 1;
  }

  clampToLand(x, y, radius) {
    if (this.onLand(x, y)) return { x, y };
    const cx = LIGHTHOUSE.x;
    const cy = LIGHTHOUSE.y + 120;
    let dx = (x - cx) / 1080;
    let dy = (y - cy) / 720;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const shrink = 0.995;
    return { x: cx + dx * 1080 * shrink, y: cy + dy * 720 * shrink };
  }

  update(dt, phase) {
    this.time += dt;
    this.wavePhase += dt * 0.9;
    this.lamp.update(dt, phase);
    // Lightning: a flash, then a rumble a moment later.
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightning = 0.22;
      this.lightningTimer = 7 + this.rng() * 11;
      this.pendingThunder = 0.4 + this.rng() * 0.8;
    }
    if (this.lightning > 0) this.lightning -= dt;
    if (this.pendingThunder !== undefined) {
      this.pendingThunder -= dt;
      if (this.pendingThunder <= 0) {
        this.pendingThunder = undefined;
        if (this.onThunder) this.onThunder();
      }
    }
    for (const d of this.rainDrops) {
      d.y += d.speed * dt;
      d.x -= d.speed * 0.18 * dt;
      if (d.y > CONFIG.canvasHeight + 20) {
        d.y = -20;
        d.x = Math.random() * (CONFIG.canvasWidth + 100);
      }
      if (d.x < -20) d.x = CONFIG.canvasWidth + 10;
    }
    for (const n of this.nodes) n.bob += dt * 2;
  }
}
