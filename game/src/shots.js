// Deterministic screenshot staging: each shot sets the same scene every time.
import { CONFIG, STAIRS, LIGHTHOUSE } from './config.js';
import { Drowned } from './creatures.js';
import { makeRng } from './random.js';

// Stage a scene on a live game: fixed seed, fixed clock, fixed actors.
export function stageShot(game, name, seed) {
  const rng = makeRng(seed || 7);
  const world = game.world;
  const keeper = game.keeper;
  game.state = 'playing';
  game.drowned = [];
  game.repelled = name === 'dawn' ? 14 : name === 'night' ? 9 : 3;
  game.score = game.repelled * 40 + (game.night - 1) * 200;
  world.nodes = world.nodes.filter((n) => !n.depleted);
  world.barricades = [];
  keeper.inv = { wood: 6, oil: 4, fish: 3, scrap: 3 };
  keeper.health = 100;
  keeper.hunger = 82;
  keeper.message = '';
  keeper.messageTimer = 0;

  if (name === 'day') {
    // Dusk gathering: the keeper beside driftwood, lamp lit, tower whole in frame.
    game.night = 1;
    game.nightTime = 12;
    keeper.x = LIGHTHOUSE.x + 150;
    keeper.y = LIGHTHOUSE.y + 200;
    keeper.facing = -Math.PI * 0.35;
    world.nodes.push({ kind: 'wood', x: keeper.x + 70, y: keeper.y + 30, amount: 2, bob: 0, depleted: false });
    world.nodes.push({ kind: 'oil', x: keeper.x - 120, y: keeper.y + 90, amount: 1, bob: 1, depleted: false });
    world.nodes.push({ kind: 'fish', x: keeper.x + 210, y: keeper.y - 60, amount: 2, bob: 2, depleted: false });
    world.lamp.fuel = 88;
    world.lamp.health = 100;
  } else if (name === 'build') {
    // Building a barricade on the east stairs, wood in hand.
    game.night = 2;
    game.nightTime = 8;
    const stair = STAIRS[2];
    const spot = world.barricadeSpot(stair);
    keeper.x = spot.x - 130;
    keeper.y = spot.y + 110;
    keeper.facing = Math.atan2(spot.y - keeper.y, spot.x - keeper.x);
    world.buildBarricade(stair, keeper.inv);
    const west = world.barricadeSpot(STAIRS[1]);
    world.barricades.push({ stairId: 'west', x: west.x, y: west.y, health: 42, level: 2, alive: true });
    world.lamp.fuel = 70;
    world.lamp.health = 100;
  } else if (name === 'night') {
    // Night siege at the west stairs: lamp beam, barricade, Drowned climbing in frame.
    game.night = 4;
    game.nightTime = 45;
    keeper.x = 660;
    keeper.y = 830;
    keeper.facing = Math.PI;
    keeper.health = 71;
    keeper.hunger = 54;
    keeper.inv = { wood: 3, oil: 2, fish: 1, scrap: 1 };
    world.lamp.fuel = 46;
    world.lamp.health = 78;
    const west = STAIRS[1];
    const wspot = world.barricadeSpot(west);
    world.barricades.push({ stairId: 'west', x: wspot.x, y: wspot.y, health: 34, level: 1, alive: true });
    for (let i = 0; i < 7; i++) {
      const d = new Drowned(
        west.x - west.dirX * (30 + rng() * 200) + (rng() - 0.5) * 110,
        west.y - west.dirY * (30 + rng() * 120) + (rng() - 0.5) * 130,
        rng, 4,
      );
      game.drowned.push(d);
    }
    game.drowned.push(new Drowned(keeper.x - 170, keeper.y - 60, rng, 4));
    game.drowned.push(new Drowned(keeper.x - 240, keeper.y + 90, rng, 4));
  } else {
    // Dawn after a held night: barricades standing, lamp warm, sea easing.
    game.night = 7;
    game.nightTime = 82;
    keeper.x = LIGHTHOUSE.x - 40;
    keeper.y = LIGHTHOUSE.y + 200;
    keeper.facing = -Math.PI / 2;
    keeper.health = 88;
    keeper.hunger = 66;
    world.lamp.fuel = 62;
    world.lamp.health = 90;
    world.lamp.level = 2;
    for (const s of STAIRS) {
      const spot = world.barricadeSpot(s);
      world.barricades.push({ stairId: s.id, x: spot.x, y: spot.y, health: 60, level: 2, alive: true });
    }
    world.nodes.push({ kind: 'wood', x: keeper.x + 150, y: keeper.y + 60, amount: 2, bob: 0, depleted: false });
    world.nodes.push({ kind: 'fish', x: keeper.x - 160, y: keeper.y + 40, amount: 2, bob: 1, depleted: false });
  }
  game.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, keeper.x - CONFIG.canvasWidth / 2));
  game.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, keeper.y - CONFIG.canvasHeight / 2));
  game.updateCamera(0);
}
