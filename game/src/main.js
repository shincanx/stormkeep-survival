// STORMKEEP — survive 7 storm nights as keeper of a cliff lighthouse.
// Game loop, night phases, waves, combat resolution, camera, and the self-test.
import { CONFIG, STAIRS, LIGHTHOUSE } from './config.js';
import { makeRng, clamp, dist, angleTo } from './random.js';
import { World } from './world.js';
import { Keeper, Drowned, spawnWave } from './creatures.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { SoundEngine } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 7);
const AUTOTEST = params.get('autotest') === '1';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.rng = makeRng(SEED);
    this.world = new World(SEED);
    this.keeper = new Keeper();
    this.input = new Input(canvas);
    this.renderer = new Renderer(canvas);
    this.sound = new SoundEngine();
    this.world.onThunder = () => this.sound.thunder(0);
    this.camera = { x: 0, y: 0 };
    this.state = SHOT ? 'playing' : 'title';
    this.night = 1;
    this.nightTime = 0;
    this.drowned = [];
    this.repelled = 0;
    this.score = 0;
    this.spawnedThisNight = 0;
    this.toSpawnThisNight = 0;
    this.spawnTimer = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.overReason = '';
    this.lastTime = 0;
    this.frame = 0;
    this.testLog = [];
    this.testDone = false;
    this.keeper.camera = this.camera;
    this.updateCamera(0);
    if (SHOT) stageShot(this, SHOT, SEED);
    if (AUTOTEST) this.startAutotest();
  }

  get phase() {
    if (this.nightTime < CONFIG.duskSec) return 'dusk';
    if (this.nightTime < CONFIG.duskSec + CONFIG.nightSec) return 'night';
    return 'dawn';
  }

  get nightFrac() {
    return clamp(this.nightTime / CONFIG.nightLengthSec, 0, 1);
  }

  phaseLabel() {
    if (this.phase === 'dusk') return 'Dusk';
    if (this.phase === 'night') return 'Night';
    return 'Dawn';
  }

  updateCamera(dt) {
    const k = this.keeper;
    const tx = clamp(k.x - CONFIG.canvasWidth / 2, 0, CONFIG.worldWidth - CONFIG.canvasWidth);
    const ty = clamp(k.y - CONFIG.canvasHeight / 2, 0, CONFIG.worldHeight - CONFIG.canvasHeight);
    if (dt === 0) {
      this.camera.x = tx;
      this.camera.y = ty;
    } else {
      this.camera.x += (tx - this.camera.x) * Math.min(1, dt * 5);
      this.camera.y += (ty - this.camera.y) * Math.min(1, dt * 5);
    }
  }

  startAutotest() {
    // Scripted play near the south stairs: walk, gather, build, fight — then report.
    this.state = 'playing';
    this.testScript = [
      { until: 60, keys: ['d', 's'], note: 'walk to node' },
      { until: 180, keys: ['e'], note: 'gather hold' },
      { until: 220, keys: ['1'], note: 'build barricade' },
      { until: 260, keys: ['r'], note: 'refuel lamp' },
      { until: 300, keys: ['q'], note: 'eat fish' },
      { until: 340, keys: [], click: true, note: 'hook swing' },
      { until: 400, keys: [' '], note: 'flare' },
      { until: 460, keys: [], note: 'idle' },
    ];
    this.testStep = 0;
    // Stand by the south stairs with a node and a Drowned in reach, and oil in hand.
    const k = this.keeper;
    k.x = 1100;
    k.y = 1100;
    k.inv = { wood: 1, oil: 2, fish: 1, scrap: 2 };
    k.hunger = 60;
    this.world.nodes.push({ kind: 'wood', x: k.x + 150, y: k.y + 150, amount: 2, bob: 0, depleted: false });
    this.drowned.push(new Drowned(k.x + 260, k.y + 60, this.rng, 1));
    this.updateCamera(0);
  }

  autotestInput() {
    const step = this.testScript[this.testStep];
    if (!step) return { keys: new Set(), pressedKeys: new Set(), mouseX: 640, mouseY: 360, clicked: false };
    const keys = new Set(step.keys);
    // A press fires once, on the step's first frame — like a real key tap, not a hold.
    const pressedKeys = (this.stepStartFrame !== undefined && this.frame === this.stepStartFrame)
      ? new Set(step.keys)
      : new Set();
    const clicked = !!step.click;
    // Aim the mouse at the nearest living Drowned so the hook can reach it.
    let mx = 640;
    let my = 360;
    let best = null;
    let bestD = Infinity;
    for (const d of this.drowned) {
      if (!d.alive) continue;
      const dd = dist(this.keeper.x, this.keeper.y, d.x, d.y);
      if (dd < bestD) { best = d; bestD = dd; }
    }
    if (best) {
      mx = best.x - this.camera.x;
      my = best.y - this.camera.y;
    }
    return { keys, pressedKeys, mouseX: mx, mouseY: my, clicked };
  }

  finishAutotest() {
    const k = this.keeper;
    const result = {
      frames: this.frame,
      state: this.state,
      keeperPos: [Math.round(k.x), Math.round(k.y)],
      health: Math.round(k.health),
      hunger: Math.round(k.hunger),
      inv: k.inv,
      lampFuel: Math.round(this.world.lamp.fuel),
      lampHealth: Math.round(this.world.lamp.health),
      barricades: this.world.barricades.filter((b) => b.alive).length,
      drownedAlive: this.drowned.filter((d) => d.alive).length,
      drownedTotal: this.drowned.length,
      drownedHealth: this.drowned.map((d) => d.health),
      swings: this.swings || 0,
      swingHits: this.swingHits || 0,
      flares: this.flares || 0,
      flareHits: this.flareHits || 0,
      repelled: this.repelled,
      night: this.night,
      phase: this.phase,
      nodesLeft: this.world.nodes.filter((n) => !n.depleted).length,
      log: this.testLog,
    };
    const el = document.getElementById('test-result');
    if (el) el.textContent = JSON.stringify(result);
    window.__stormkeepTest = result;
    this.testDone = true;
  }

  beginNight(night) {
    this.night = night;
    this.nightTime = 0;
    this.spawnedThisNight = 0;
    this.toSpawnThisNight = CONFIG.drownedBasePerNight + (night - 1) * CONFIG.drownedExtraPerNight;
    this.spawnTimer = 4;
    this.bannerText = night === 1 ? 'NIGHT 1 — the storm rolls in' : 'NIGHT ' + night + ' — hold the light';
    this.bannerTimer = 3;
    this.sound.setStormIntensity(0.4 + night * 0.07);
  }

  endNight() {
    this.score += 200 + this.night * 50;
    this.bannerText = 'DAWN — night ' + this.night + ' held';
    this.bannerTimer = 3;
    this.world.spawnNodes(false);
    for (const d of this.drowned) {
      if (d.alive) { d.health = 0; this.repelled += 1; this.score += 40; }
    }
    this.drowned = this.drowned.filter((d) => d.alive);
  }

  update(dt) {
    this.frame += 1;
    if (AUTOTEST && !this.testDone) {
      const step = this.testScript[this.testStep];
      if (step && this.frame >= step.until) {
        this.testLog.push(step.note + ' @f' + this.frame);
        this.testStep += 1;
        this.stepStartFrame = this.frame;
      }
      this.input.setScripted(this.autotestInput());
      if (this.frame >= 480) this.finishAutotest();
    }
    if (this.state !== 'playing') return;
    const prevPhase = this.phase;
    this.nightTime += dt;
    // Phase changes: nightfall spawns the wave plan, dawn ends the night.
    if (prevPhase === 'dusk' && this.phase === 'night') {
      this.bannerText = 'NIGHTFALL — they climb the stairs';
      this.bannerTimer = 3;
      this.spawnTimer = 2;
    }
    if (prevPhase === 'night' && this.phase === 'dawn') this.endNight();
    if (this.nightTime >= CONFIG.nightLengthSec) {
      if (this.night >= CONFIG.totalNights) {
        this.state = 'win';
        this.score += 500;
        return;
      }
      this.beginNight(this.night + 1);
    }
    // Spawn the night's Drowned in small groups through the night.
    if (this.phase === 'night' && this.spawnedThisNight < this.toSpawnThisNight) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const group = Math.min(3, this.toSpawnThisNight - this.spawnedThisNight);
        this.drowned.push(...spawnWave(this.world, this.night, group, this.rng));
        this.spawnedThisNight += group;
        this.spawnTimer = 7 + this.rng() * 4;
      }
    }
    this.world.update(dt, this.phase);
    this.keeper.update(dt, this.input, this.world, () => this.sound.swing());
    // Gathering (hold E near a node).
    if (this.input.down('e')) {
      const got = this.keeper.tryGather(dt, this.world);
      if (got) {
        this.sound.pickup();
        this.score += 10;
        this.keeper.say('+' + got.amount + ' ' + got.kind.toUpperCase());
      }
    } else {
      this.keeper.gatherTarget = null;
      this.keeper.gatherProgress = 0;
    }
    // Build keys, once per press.
    if (this.input.pressed('1')) this.tryBuild();
    if (this.input.pressed('2')) this.tryRepairLamp();
    if (this.input.pressed('3')) this.tryUpgradeLamp();
    if (this.input.pressed('r')) this.tryRefuel();
    if (this.input.pressed('q')) this.tryEat();
    if (this.input.pressed('m')) this.sound.setMuted(!this.sound.muted);
    if (this.input.pressed(' ')) this.tryFlare();
    if (this.input.pressed('p')) this.state = 'paused';
    // Hook swing hits Drowned in the arc in front of the keeper.
    if (this.keeper.swingTimer > 0.16) this.resolveSwing();
    // Flare pushes back and burns Drowned in its radius.
    if (this.keeper.flareTimer > 0.34) this.resolveFlare();
    for (const d of this.drowned) d.update(dt, this);
    this.drowned = this.drowned.filter((d) => d.alive);
    this.updateCamera(dt);
    // Lamp death or keeper death ends the run.
    if (this.world.lamp.health <= 0) {
      this.state = 'over';
      this.overReason = 'The Drowned tore the lamp from its tower.';
    } else if (!this.keeper.alive) {
      this.state = 'over';
      this.overReason = this.keeper.hunger <= 0
        ? 'Hunger took the keeper before the storm did.'
        : 'The Drowned dragged the keeper into the sea.';
    }
    this.input.endFrame();
  }

  resolveSwing() {
    const k = this.keeper;
    this.swings = (this.swings || 0) + 1;
    for (const d of this.drowned) {
      if (!d.alive) continue;
      const dd = dist(k.x, k.y, d.x, d.y);
      if (dd > CONFIG.hookRange + d.radius) continue;
      const a = angleTo(k.x, k.y, d.x, d.y);
      let diff = Math.abs(a - k.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > CONFIG.hookArc) continue;
      this.swingHits = (this.swingHits || 0) + 1;
      d.takeHit(CONFIG.hookDamage, k.x, k.y);
      this.sound.hit();
      if (!d.alive) {
        this.repelled += 1;
        this.score += 40;
        this.sound.drownedDie();
      }
    }
    // Mark the swing as resolved so it does not hit twice.
    this.keeper.swingTimer = 0.15;
  }

  tryFlare() {
    const k = this.keeper;
    if (k.flareCooldown > 0) return;
    if (k.inv.oil < CONFIG.flareCostOil) {
      k.say('No oil for a flare!');
      return;
    }
    k.inv.oil -= CONFIG.flareCostOil;
    k.flareCooldown = CONFIG.flareCooldownSec;
    k.flareTimer = 0.4;
    k.flareX = k.x;
    k.flareY = k.y;
    this.sound.flare();
  }

  resolveFlare() {
    const k = this.keeper;
    this.flares = (this.flares || 0) + 1;
    for (const d of this.drowned) {
      if (!d.alive) continue;
      if (dist(k.x, k.y, d.x, d.y) > CONFIG.flareRadius) continue;
      this.flareHits = (this.flareHits || 0) + 1;
      d.takeHit(CONFIG.flareDamage, k.x, k.y);
      if (!d.alive) {
        this.repelled += 1;
        this.score += 40;
        this.sound.drownedDie();
      }
    }
    this.keeper.flareTimer = 0.33;
  }

  tryBuild() {
    const k = this.keeper;
    const stair = this.world.nearestStair(k.x, k.y, 260);
    if (!stair) {
      k.say('No stair nearby — build at the cliff stairs!');
      return;
    }
    const result = this.world.buildBarricade(stair, k.inv);
    if (result === 'built') {
      k.say('Barricade raised on the ' + stair.name + '!');
      this.sound.build();
      this.score += 25;
    } else if (result === 'reinforced') {
      k.say('Barricade reinforced!');
      this.sound.build();
      this.score += 25;
    } else if (result === 'need-wood') {
      k.say('Need 3 wood for a barricade.');
    } else {
      k.say('That barricade is already at its strongest.');
    }
  }

  tryRepairLamp() {
    const k = this.keeper;
    if (dist(k.x, k.y, this.world.lamp.x, this.world.lamp.y) > 260) {
      k.say('Get closer to the lighthouse to repair it.');
      return;
    }
    if (this.world.lamp.repair(k.inv)) {
      k.say('Lamp repaired.');
      this.sound.build();
    } else {
      k.say('Need 2 scrap — or the lamp is already sound.');
    }
  }

  tryUpgradeLamp() {
    const k = this.keeper;
    if (dist(k.x, k.y, this.world.lamp.x, this.world.lamp.y) > 260) {
      k.say('Get closer to the lighthouse to upgrade it.');
      return;
    }
    if (this.world.lamp.upgrade(k.inv)) {
      k.say('Lamp upgraded — the light reaches further!');
      this.sound.build();
      this.score += 50;
    } else {
      k.say('Need 4 oil + 2 scrap to upgrade the lamp.');
    }
  }

  tryRefuel() {
    const k = this.keeper;
    if (this.world.lamp.refuel(k.inv)) {
      k.say('Lamp refuelled.');
      this.sound.pickup();
    } else {
      k.say('Need oil — or the lamp is already full.');
    }
  }

  tryEat() {
    const k = this.keeper;
    if (k.eatFish()) {
      k.say('Ate dried fish. +' + CONFIG.fishRestoreHunger + ' hunger.');
      this.sound.eat();
    } else {
      k.say('No fish — or already full.');
    }
  }

  onKeeperHurt() { this.sound.hurt(); }
  onBarricadeHit() { this.sound.hit(); }
  onLampHit() { this.sound.hurt(); }

  loop(t) {
    const dt = Math.min(0.05, (t - this.lastTime) / 1000 || 0.016);
    this.lastTime = t;
    if (this.state === 'title' && (this.input.wasClicked() || this.input.pressed('enter') || this.input.pressed(' '))) {
      this.sound.ensure();
      this.sound.resume();
      this.state = 'playing';
      this.beginNight(1);
    } else if (this.state === 'paused' && this.input.pressed('p')) {
      this.state = 'playing';
    } else if ((this.state === 'over' || this.state === 'win') && this.input.pressed('r')) {
      this.restart();
    }
    if (this.state !== 'title' || SHOT) this.update(dt);
    this.renderer.draw(this);
    this.input.endFrame();
    requestAnimationFrame((tt) => this.loop(tt));
  }

  restart() {
    const canvas = this.canvas;
    const fresh = new Game(canvas);
    Object.assign(this, fresh);
    this.input = fresh.input;
    this.state = 'playing';
    this.beginNight(1);
  }

  start() {
    requestAnimationFrame((t) => {
      this.lastTime = t;
      this.loop(t);
    });
  }
}

window.addEventListener('error', (e) => {
  const el = document.getElementById('test-result');
  if (el) el.textContent = JSON.stringify({ error: String(e.message), file: e.filename, line: e.lineno });
  window.__stormkeepError = String(e.message);
});

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__stormkeep = game;
game.start();
