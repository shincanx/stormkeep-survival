// The keeper and the Drowned: movement, combat, hunger, and the Drowned's climb.
import { CONFIG, LIGHTHOUSE, STAIRS } from './config.js';
import { clamp, dist, angleTo } from './random.js';

export class Keeper {
  constructor() {
    this.x = LIGHTHOUSE.x;
    this.y = LIGHTHOUSE.y + 190;
    this.vx = 0;
    this.vy = 0;
    this.health = CONFIG.keeperHealthMax;
    this.hunger = CONFIG.keeperHungerMax;
    this.facing = -Math.PI / 2;
    this.walkPhase = 0;
    this.moving = false;
    this.swingTimer = 0;
    this.swingCooldown = 0;
    this.flareCooldown = 0;
    this.flareTimer = 0;
    this.flareX = 0;
    this.flareY = 0;
    this.hurtTimer = 0;
    this.gatherTarget = null;
    this.gatherProgress = 0;
    this.inv = { wood: 0, oil: 0, fish: 1, scrap: 0 };
    this.message = '';
    this.messageTimer = 0;
  }

  get alive() { return this.health > 0; }

  say(text, sec) {
    this.message = text;
    this.messageTimer = sec || 2.2;
  }

  update(dt, input, world, onSwing) {
    if (!this.alive) return;
    const mv = input.moveVector();
    this.moving = mv.x !== 0 || mv.y !== 0;
    const speed = CONFIG.keeperSpeed;
    this.vx = mv.x * speed;
    this.vy = mv.y * speed;
    let nx = this.x + this.vx * dt;
    let ny = this.y + this.vy * dt;
    const clamped = world.clampToLand(nx, ny, CONFIG.keeperRadius);
    nx = clamped.x; ny = clamped.y;
    // Rocks block the keeper.
    for (const r of world.rocks) {
      const d = dist(nx, ny, r.x, r.y);
      const min = r.r + CONFIG.keeperRadius - 4;
      if (d < min && d > 0.01) {
        nx = r.x + ((nx - r.x) / d) * min;
        ny = r.y + ((ny - r.y) / d) * min;
      }
    }
    // The lighthouse tower blocks the keeper.
    const dl = dist(nx, ny, LIGHTHOUSE.x, LIGHTHOUSE.y);
    if (dl < LIGHTHOUSE.radius + CONFIG.keeperRadius) {
      const a = angleTo(LIGHTHOUSE.x, LIGHTHOUSE.y, nx, ny);
      nx = LIGHTHOUSE.x + Math.cos(a) * (LIGHTHOUSE.radius + CONFIG.keeperRadius);
      ny = LIGHTHOUSE.y + Math.sin(a) * (LIGHTHOUSE.radius + CONFIG.keeperRadius);
    }
    this.x = nx;
    this.y = ny;
    if (this.moving) this.walkPhase += dt * 11;
    const mouse = input.mouse();
    const cam = this.camera;
    if (cam) {
      const wx = mouse.x + cam.x;
      const wy = mouse.y + cam.y;
      this.facing = angleTo(this.x, this.y, wx, wy);
    }
    if (this.swingCooldown > 0) this.swingCooldown -= dt;
    if (this.swingTimer > 0) this.swingTimer -= dt;
    if (this.flareCooldown > 0) this.flareCooldown -= dt;
    if (this.flareTimer > 0) this.flareTimer -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    // Hunger drains; starving drains health.
    this.hunger = Math.max(0, this.hunger - CONFIG.hungerDrainPerSec * dt);
    if (this.hunger <= 0) this.health = Math.max(0, this.health - CONFIG.starveDamagePerSec * dt);
    // Hook swing on click.
    if (input.wasClicked() && this.swingCooldown <= 0) {
      this.swingTimer = 0.22;
      this.swingCooldown = CONFIG.hookCooldownSec;
      if (onSwing) onSwing();
    }
  }

  tryGather(dt, world) {
    if (!this.gatherTarget || this.gatherTarget.depleted) {
      this.gatherTarget = null;
      this.gatherProgress = 0;
      let best = null;
      let bestD = 70;
      for (const n of world.nodes) {
        if (n.depleted) continue;
        const d = dist(this.x, this.y, n.x, n.y);
        if (d < bestD) { best = n; bestD = d; }
      }
      if (best) { this.gatherTarget = best; this.gatherProgress = 0; }
      return null;
    }
    const d = dist(this.x, this.y, this.gatherTarget.x, this.gatherTarget.y);
    if (d > 80) { this.gatherTarget = null; this.gatherProgress = 0; return null; }
    this.gatherProgress += dt / CONFIG.gatherTimeSec;
    if (this.gatherProgress >= 1) {
      const node = this.gatherTarget;
      node.depleted = true;
      this.gatherTarget = null;
      this.gatherProgress = 0;
      this.inv[node.kind] = (this.inv[node.kind] || 0) + node.amount;
      return node;
    }
    return null;
  }

  eatFish() {
    if (this.inv.fish <= 0) return false;
    if (this.hunger >= CONFIG.keeperHungerMax) return false;
    this.inv.fish -= 1;
    this.hunger = Math.min(CONFIG.keeperHungerMax, this.hunger + CONFIG.fishRestoreHunger);
    return true;
  }

  takeDamage(amount) {
    if (this.hurtTimer > 0) return;
    this.health = Math.max(0, this.health - amount);
    this.hurtTimer = 0.6;
  }
}

export class Drowned {
  constructor(x, y, rng, night) {
    this.x = x;
    this.y = y;
    this.health = CONFIG.drownedHealth + (night >= 5 ? 1 : 0);
    this.speed = CONFIG.drownedSpeed + night * 4 + rng() * 14;
    this.radius = 15;
    this.attackCooldown = 0;
    this.wobble = rng() * Math.PI * 2;
    this.walkPhase = rng() * 10;
    this.stagger = 0;
    this.flash = 0;
    this.state = 'climb';
    this.targetBarricade = null;
    this.seed = rng();
  }

  get alive() { return this.health > 0; }

  update(dt, game) {
    if (!this.alive) return;
    const keeper = game.keeper;
    const world = game.world;
    this.wobble += dt * 2.2;
    this.walkPhase += dt * 7;
    if (this.stagger > 0) this.stagger -= dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    const lampOn = world.lamp.lit;
    const speed = this.stagger > 0 ? this.speed * 0.25 : this.speed * (lampOn ? 1 : 1.45);
    // Pick a target: the nearest living barricade in the way, else the keeper.
    let tx = keeper.x;
    let ty = keeper.y;
    let target = 'keeper';
    let nearestB = null;
    let nearestBD = 130;
    for (const b of world.barricades) {
      if (!b.alive) continue;
      const d = dist(this.x, this.y, b.x, b.y);
      if (d < nearestBD) { nearestB = b; nearestBD = d; }
    }
    if (nearestB && dist(this.x, this.y, keeper.x, keeper.y) > nearestBD + 40) {
      tx = nearestB.x; ty = nearestB.y; target = 'barricade';
      this.targetBarricade = nearestB;
    } else {
      this.targetBarricade = null;
    }
    // The lamp's light pushes the Drowned back while they are inside its glow.
    const lampD = dist(this.x, this.y, world.lamp.x, world.lamp.y);
    const inLight = lampOn && lampD < world.lamp.radius;
    const d = dist(this.x, this.y, tx, ty);
    if (d > 26) {
      const a = angleTo(this.x, this.y, tx, ty);
      let mx = Math.cos(a) * speed;
      let my = Math.sin(a) * speed;
      if (inLight) { mx -= Math.cos(a) * speed * 1.7; my -= Math.sin(a) * speed * 1.7; }
      mx += Math.cos(this.wobble) * 12;
      my += Math.sin(this.wobble) * 12;
      this.x += mx * dt;
      this.y += my * dt;
      const c = world.clampToLand(this.x, this.y, this.radius);
      this.x = c.x; this.y = c.y;
    } else if (this.attackCooldown <= 0) {
      this.attackCooldown = CONFIG.drownedAttackCooldownSec;
      if (target === 'keeper') {
        keeper.takeDamage(CONFIG.drownedDamage);
        game.onKeeperHurt();
      } else if (this.targetBarricade) {
        this.targetBarricade.health -= 14;
        game.onBarricadeHit(this.targetBarricade);
      }
    }
    // A Drowned that reaches the lighthouse base claws at the lamp itself.
    const dl = dist(this.x, this.y, world.lamp.x, world.lamp.y);
    if (dl < LIGHTHOUSE.radius + 26 && this.attackCooldown <= 0 && target === 'keeper') {
      this.attackCooldown = CONFIG.drownedAttackCooldownSec * 1.4;
      world.lamp.health = Math.max(0, world.lamp.health - 9);
      game.onLampHit();
    }
  }

  takeHit(damage, fromX, fromY) {
    this.health -= damage;
    this.flash = 0.18;
    this.stagger = 0.35;
    const a = angleTo(fromX, fromY, this.x, this.y);
    this.x += Math.cos(a) * 22;
    this.y += Math.sin(a) * 22;
  }
}

// Spawn a wave of Drowned at the sea edge, climbing the stairs.
export function spawnWave(world, night, count, rng) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const s = STAIRS[Math.floor(rng() * STAIRS.length)];
    const jx = (rng() - 0.5) * 120;
    const jy = (rng() - 0.5) * 60;
    out.push(new Drowned(s.x - s.dirX * 60 + jx, s.y - s.dirY * 60 + jy, rng, night));
  }
  return out;
}
