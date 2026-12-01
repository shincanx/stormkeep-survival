// All drawing: the storm island, the lamp's light, the creatures, the HUD, the screens.
import { CONFIG, RESOURCE_KINDS, STAIRS, LIGHTHOUSE } from './config.js';
import { clamp, dist } from './random.js';

export function phaseTint(phase, nightFrac) {
  // Dusk is amber, night is deep blue, dawn is rose-gold.
  if (phase === 'dusk') return { sky: 'rgba(46,32,58,0.42)', sun: '#ff9a4d' };
  if (phase === 'night') return { sky: 'rgba(6,12,34,0.62)', sun: '#cdd8ff' };
  return { sky: 'rgba(58,30,44,0.30)', sun: '#ffd27a' };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(game) {
    const ctx = this.ctx;
    const cam = game.camera;
    ctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    this.drawSea(ctx, game);
    this.drawIsland(ctx, game);
    this.drawPools(ctx, game);
    this.drawStairs(ctx, game);
    this.drawNodes(ctx, game);
    this.drawBarricades(ctx, game);
    this.drawLighthouse(ctx, game);
    this.drawDrowned(ctx, game);
    this.drawKeeper(ctx, game);
    this.drawRainWorld(ctx, game);
    ctx.restore();
    this.drawLighting(ctx, game);
    this.drawRainScreen(ctx, game);
    this.drawHUD(ctx, game);
    if (game.state === 'title') this.drawTitle(ctx, game);
    if (game.state === 'over') this.drawGameOver(ctx, game);
    if (game.state === 'win') this.drawVictory(ctx, game);
    if (game.state === 'paused') this.drawPaused(ctx, game);
  }

  drawSea(ctx, game) {
    const w = game.world;
    ctx.fillStyle = CONFIG.colors.seaDeep;
    ctx.fillRect(game.camera.x - 40, game.camera.y - 40, CONFIG.canvasWidth + 80, CONFIG.canvasHeight + 80);
    // Animated wave rings around the island.
    ctx.strokeStyle = 'rgba(120,190,220,0.20)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const t = ((w.wavePhase * 0.25 + i * 0.25) % 1);
      ctx.beginPath();
      ctx.ellipse(LIGHTHOUSE.x, LIGHTHOUSE.y + 120, 1080 + t * 90, 720 + t * 60, 0, 0, Math.PI * 2);
      ctx.globalAlpha = 0.25 * (1 - t);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(160,220,240,0.10)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + w.wavePhase * 0.12;
      ctx.beginPath();
      ctx.arc(LIGHTHOUSE.x + Math.cos(a) * 1150, LIGHTHOUSE.y + 120 + Math.sin(a) * 780, 16 + 7 * Math.sin(w.wavePhase + i), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawIsland(ctx, game) {
    const w = game.world;
    // Sand beach ring, then grass rock plateau.
    ctx.fillStyle = CONFIG.colors.sand;
    ctx.beginPath();
    ctx.ellipse(LIGHTHOUSE.x, LIGHTHOUSE.y + 120, 1080, 720, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#54704a';
    ctx.beginPath();
    ctx.ellipse(LIGHTHOUSE.x, LIGHTHOUSE.y + 120, 980, 640, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CONFIG.colors.rockDark;
    ctx.beginPath();
    ctx.ellipse(LIGHTHOUSE.x, LIGHTHOUSE.y + 120, 880, 560, 0, 0, Math.PI * 2);
    ctx.fill();
    // Grass tufts and pebbles for texture (placed once in the world).
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (const t of w.tufts) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const rock of w.rocks) {
      ctx.fillStyle = CONFIG.colors.rockLight;
      ctx.beginPath();
      ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.arc(rock.x - rock.r * 0.25, rock.y - rock.r * 0.3, rock.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPools(ctx, game) {
    for (const p of game.world.pools) {
      ctx.fillStyle = 'rgba(70,140,170,0.55)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,235,250,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 0.7, p.r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawStairs(ctx, game) {
    for (const s of STAIRS) {
      // Stone steps descending from the cliff into the sea.
      for (let i = 0; i < 4; i++) {
        const x = s.x - s.dirX * i * 26;
        const y = s.y - s.dirY * i * 26;
        ctx.fillStyle = i % 2 ? '#5a646e' : '#4a545e';
        ctx.fillRect(x - 34, y - 12, 68, 24);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 34, y - 12, 68, 24);
      }
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.name.toUpperCase(), s.x + s.dirX * 30, s.y - s.dirY * 10 - 44);
    }
  }

  drawNodes(ctx, game) {
    for (const n of game.world.nodes) {
      if (n.depleted) continue;
      const bob = Math.sin(n.bob) * 3;
      const kind = RESOURCE_KINDS[n.kind];
      ctx.save();
      ctx.translate(n.x, n.y + bob);
      if (n.kind === 'wood') {
        ctx.fillStyle = kind.color;
        ctx.fillRect(-16, -6, 32, 12);
        ctx.fillStyle = '#8a6a3e';
        ctx.fillRect(-12, -9, 24, 6);
      } else if (n.kind === 'oil') {
        ctx.fillStyle = kind.color;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd27a';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('OIL', 0, 5);
      } else if (n.kind === 'fish') {
        ctx.fillStyle = kind.color;
        ctx.fillRect(-15, -11, 30, 22);
        ctx.fillStyle = '#e8c88a';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('FISH', 0, 4);
      } else {
        ctx.fillStyle = kind.color;
        ctx.beginPath();
        ctx.moveTo(0, -13); ctx.lineTo(13, 8); ctx.lineTo(-13, 8); ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.stroke();
      // Gather prompt ring when the keeper is near.
      const k = game.keeper;
      if (dist(k.x, k.y, n.x, n.y) < 80) {
        ctx.strokeStyle = '#ffe9b0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k.gatherProgress);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('E — GATHER', 0, -30);
      }
      ctx.restore();
    }
  }

  drawBarricades(ctx, game) {
    for (const b of game.world.barricades) {
      if (!b.alive) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(-34, -20, 68, 40);
      ctx.fillStyle = '#9a743f';
      for (let i = -1; i <= 1; i++) ctx.fillRect(-34 + i * 24, -20, 6, 40);
      ctx.fillStyle = '#5d4426';
      ctx.fillRect(-36, -24, 72, 8);
      ctx.fillRect(-36, 12, 72, 8);
      // Health pips show the level and the damage.
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < b.level ? '#ffc46b' : 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.arc(-20 + i * 20, 30, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawLighthouse(ctx, game) {
    const lamp = game.world.lamp;
    const x = LIGHTHOUSE.x;
    const y = LIGHTHOUSE.y;
    // Tower: striped stone, gallery, lamp room.
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.moveTo(x - 46, y + 70);
    ctx.lineTo(x - 30, y - 60);
    ctx.lineTo(x + 30, y - 60);
    ctx.lineTo(x + 46, y + 70);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b03a2e';
    ctx.fillRect(x - 38, y + 30, 76, 18);
    ctx.fillRect(x - 33, y - 18, 66, 16);
    ctx.fillStyle = '#2b3540';
    ctx.fillRect(x - 40, y - 78, 80, 20);
    // Lamp room glass: bright when lit, dark glass when dead.
    ctx.fillStyle = lamp.lit ? CONFIG.colors.lampCore : '#22303c';
    ctx.fillRect(x - 26, y - 108, 52, 30);
    ctx.strokeStyle = '#2b3540';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 26, y - 108, 52, 30);
    ctx.fillStyle = '#2b3540';
    ctx.beginPath();
    ctx.moveTo(x - 32, y - 108); ctx.lineTo(x, y - 132); ctx.lineTo(x + 32, y - 108);
    ctx.closePath();
    ctx.fill();
    // Door and lamp health bar.
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(x - 12, y + 38, 24, 32);
    const lw = 90;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - lw / 2, y + 82, lw, 8);
    ctx.fillStyle = lamp.health > 40 ? '#7fd08a' : '#e05d47';
    ctx.fillRect(x - lw / 2, y + 82, lw * (lamp.health / CONFIG.lampHealthMax), 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LAMP  Lv' + lamp.level, x, y + 106);
  }

  drawDrowned(ctx, game) {
    for (const d of game.drowned) {
      if (!d.alive) continue;
      ctx.save();
      ctx.translate(d.x, d.y);
      const bob = Math.sin(d.walkPhase) * 2;
      ctx.translate(0, bob);
      // Pale shambling body, seaweed hair, glowing eyes.
      ctx.fillStyle = d.flash > 0 ? '#ffffff' : CONFIG.colors.drownedSkin;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d7a5a';
      ctx.beginPath();
      ctx.arc(0, -12, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = CONFIG.colors.drownedEye;
      ctx.beginPath();
      ctx.arc(-4, -13, 2.5, 0, Math.PI * 2);
      ctx.arc(4, -13, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Reaching arms toward the keeper.
      ctx.strokeStyle = d.flash > 0 ? '#ffffff' : CONFIG.colors.drownedSkin;
      ctx.lineWidth = 5;
      const a = Math.atan2(game.keeper.y - d.y, game.keeper.x - d.x);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
      ctx.stroke();
      // Health pips.
      for (let i = 0; i < d.health; i++) {
        ctx.fillStyle = '#ff5d47';
        ctx.beginPath();
        ctx.arc(-10 + i * 10, -26, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawKeeper(ctx, game) {
    const k = game.keeper;
    if (!k.alive) return;
    ctx.save();
    ctx.translate(k.x, k.y);
    if (k.hurtTimer > 0 && Math.floor(k.hurtTimer * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    // Shadow, yellow oilskin coat, hood, boat hook.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = k.moving ? Math.sin(k.walkPhase) * 2 : 0;
    ctx.translate(0, bob);
    ctx.fillStyle = CONFIG.colors.keeperCoat;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c98f1b';
    ctx.beginPath();
    ctx.arc(0, -6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(0, -7, 5, 0, Math.PI * 2);
    ctx.fill();
    // Boat hook points at the mouse; it sweeps when swinging.
    const swing = k.swingTimer > 0 ? Math.sin((0.22 - k.swingTimer) / 0.22 * Math.PI) * 1.1 : 0;
    const ha = k.facing + swing;
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(k.facing) * 10, Math.sin(k.facing) * 10);
    ctx.lineTo(Math.cos(ha) * 34, Math.sin(ha) * 34);
    ctx.stroke();
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.arc(Math.cos(ha) * 36, Math.sin(ha) * 36, 4, 0, Math.PI * 2);
    ctx.fill();
    // Flare burst.
    if (k.flareTimer > 0) {
      ctx.fillStyle = 'rgba(255,200,110,' + (k.flareTimer * 2.4) + ')';
      ctx.beginPath();
      ctx.arc(0, 0, 40 + (0.4 - k.flareTimer) * 120, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawRainWorld(ctx, game) {
    // Rain is drawn in screen space, not world space; see drawRainScreen.
  }

  drawLighting(ctx, game) {
    const lamp = game.world.lamp;
    const tint = phaseTint(game.phase, game.nightFrac);
    // Night darkness over everything, cut by the lamp's glow and the beam.
    ctx.fillStyle = tint.sky;
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    if (lamp.lit) {
      const cam = game.camera;
      const lx = lamp.x - cam.x;
      const ly = lamp.y - cam.y;
      const g = ctx.createRadialGradient(lx, ly, 20, lx, ly, lamp.radius * 1.6);
      g.addColorStop(0, 'rgba(255,196,107,0.55)');
      g.addColorStop(0.5, 'rgba(255,170,80,0.18)');
      g.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
      // Sweeping beam.
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(lamp.beamAngle);
      const beam = ctx.createLinearGradient(0, 0, lamp.radius * 1.9, 0);
      beam.addColorStop(0, 'rgba(255,220,140,0.5)');
      beam.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(lamp.radius * 1.9, -46);
      ctx.lineTo(lamp.radius * 1.9, 46);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Lightning flash whites out the dark for a beat.
    if (game.world.lightning > 0) {
      ctx.fillStyle = 'rgba(220,230,255,' + (game.world.lightning * 2.2) + ')';
      ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    }
  }

  drawRainScreen(ctx, game) {
    ctx.strokeStyle = 'rgba(180,205,230,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of game.world.rainDrops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 3, d.y + d.len);
    }
    ctx.stroke();
  }

  drawHUD(ctx, game) {
    const k = game.keeper;
    const lamp = game.world.lamp;
    ctx.save();
    // Top bar.
    ctx.fillStyle = 'rgba(8,18,28,0.82)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, 64);
    ctx.fillStyle = '#e8e2d4';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STORMKEEP', 16, 28);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#9fc4d8';
    ctx.fillText('Night ' + game.night + ' / ' + CONFIG.totalNights + '  •  ' + game.phaseLabel(), 16, 50);
    this.bar(ctx, 250, 16, 170, 16, k.health / CONFIG.keeperHealthMax, '#e05d47', 'HEALTH ' + Math.ceil(k.health));
    this.bar(ctx, 250, 40, 170, 12, k.hunger / CONFIG.keeperHungerMax, '#e8a91c', 'HUNGER ' + Math.ceil(k.hunger));
    this.bar(ctx, 450, 16, 170, 16, lamp.fuelFrac, lamp.lit ? '#ffc46b' : '#5d6a75', 'LAMP ' + Math.ceil(lamp.fuel) + (lamp.lit ? '' : ' — DARK'));
    this.bar(ctx, 450, 40, 170, 12, lamp.health / CONFIG.lampHealthMax, '#7fd08a', 'TOWER ' + Math.ceil(lamp.health));
    // Inventory.
    const inv = k.inv;
    const items = [
      ['WOOD', inv.wood, '#b08954'],
      ['OIL', inv.oil, '#3f6d8e'],
      ['FISH', inv.fish, '#c98f4e'],
      ['SCRAP', inv.scrap, '#9aa5ad'],
    ];
    let ix = 660;
    ctx.font = 'bold 15px sans-serif';
    for (const [label, count, color] of items) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(ix, 10, 86, 44);
      ctx.fillStyle = color;
      ctx.fillRect(ix + 8, 18, 12, 12);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(label, ix + 26, 29);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('×' + count, ix + 26, 48);
      ctx.font = 'bold 15px sans-serif';
      ix += 94;
    }
    // Drowned repelled + score.
    ctx.fillStyle = '#9fc4d8';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Drowned repelled: ' + game.repelled, CONFIG.canvasWidth - 16, 28);
    ctx.fillText('Score: ' + game.score, CONFIG.canvasWidth - 16, 50);
    // Bottom build bar.
    ctx.fillStyle = 'rgba(8,18,28,0.82)';
    ctx.fillRect(0, CONFIG.canvasHeight - 52, CONFIG.canvasWidth, 52);
    ctx.fillStyle = '#e8e2d4';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('[1] Barricade  3 wood    [2] Repair lamp  2 scrap    [3] Upgrade lamp  4 oil + 2 scrap    [R] Refuel lamp  1 oil    [Q] Eat fish    [Space] Flare  1 oil    [E] Gather    Click: hook swing', 16, CONFIG.canvasHeight - 20);
    // Keeper message line.
    if (k.messageTimer > 0) {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(k.message, CONFIG.canvasWidth / 2, 92);
    }
    // Phase banner at nightfall and dawn.
    if (game.bannerTimer > 0) {
      ctx.globalAlpha = clamp(game.bannerTimer, 0, 1);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(game.bannerText, CONFIG.canvasWidth / 2, 150);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  bar(ctx, x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 3);
  }

  drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(5,12,22,0.72)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STORMKEEP', CONFIG.canvasWidth / 2, 210);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText('Survive 7 storm nights as keeper of the cliff lighthouse.', CONFIG.canvasWidth / 2, 260);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#cfe3ee';
    const lines = [
      'Gather driftwood, oil, fish and scrap by day — the sea brings something new each dawn.',
      'Burn oil to keep the lamp alive: its light is the only thing the Drowned fear.',
      'Build barricades on the cliff stairs. Repair the tower. Eat when hunger bites.',
      'WASD move  •  mouse + click: boat hook  •  E gather  •  1/2/3 build  •  R refuel  •  Q eat  •  Space flare',
    ];
    lines.forEach((l, i) => ctx.fillText(l, CONFIG.canvasWidth / 2, 310 + i * 28));
    ctx.fillStyle = '#ffc46b';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Click to begin — Night 1', CONFIG.canvasWidth / 2, 470);
  }

  drawGameOver(ctx, game) {
    ctx.fillStyle = 'rgba(10,6,10,0.78)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    ctx.fillStyle = '#ff8d7a';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE LIGHT WENT OUT', CONFIG.canvasWidth / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(game.overReason, CONFIG.canvasWidth / 2, 350);
    ctx.fillText('You held the light for ' + (game.night - 1) + ' nights. Score: ' + game.score, CONFIG.canvasWidth / 2, 385);
    ctx.fillStyle = '#ffc46b';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press R to try again', CONFIG.canvasWidth / 2, 440);
  }

  drawVictory(ctx, game) {
    ctx.fillStyle = 'rgba(8,20,16,0.72)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE STORM BREAKS', CONFIG.canvasWidth / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText('Seven nights held. The Drowned sink back into the sea, and dawn is yours.', CONFIG.canvasWidth / 2, 350);
    ctx.fillText('Drowned repelled: ' + game.repelled + '   •   Score: ' + game.score, CONFIG.canvasWidth / 2, 385);
    ctx.fillStyle = '#ffc46b';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press R to keep again', CONFIG.canvasWidth / 2, 440);
  }

  drawPaused(ctx, game) {
    ctx.fillStyle = 'rgba(5,12,22,0.6)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', CONFIG.canvasWidth / 2, 360);
  }
}
