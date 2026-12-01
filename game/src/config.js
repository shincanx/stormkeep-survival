// STORMKEEP tuning: every number the game balances on lives here, in one place.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  worldWidth: 2200,
  worldHeight: 1500,
  totalNights: 7,
  // One night lasts this long in seconds: dusk (gather) + night (defend) + dawn (breather).
  nightLengthSec: 90,
  duskSec: 25,
  nightSec: 50,
  dawnSec: 15,
  keeperSpeed: 235,
  keeperRadius: 16,
  keeperHealthMax: 100,
  keeperHungerMax: 100,
  hungerDrainPerSec: 0.55,
  starveDamagePerSec: 2.5,
  fishRestoreHunger: 38,
  hookDamage: 1,
  hookRange: 62,
  hookArc: 1.9,
  hookCooldownSec: 0.38,
  flareCostOil: 1,
  flareDamage: 2,
  flareRadius: 170,
  flareCooldownSec: 6,
  lampFuelMax: 100,
  lampFuelDrainPerSec: 0.9,
  lampRefuelPerOil: 45,
  lampHealthMax: 100,
  lampBaseRadius: 210,
  lampRadiusPerLevel: 70,
  lampUpgradeCostOil: 4,
  lampUpgradeCostScrap: 2,
  lampRepairCostScrap: 2,
  lampRepairAmount: 45,
  barricadeCostWood: 3,
  barricadeHealthMax: 60,
  barricadeMaxLevel: 3,
  drownedHealth: 3,
  drownedSpeed: 62,
  drownedSpeedDark: 92,
  drownedDamage: 8,
  drownedAttackCooldownSec: 1.1,
  gatherTimeSec: 0.9,
  nodesPerDawn: 9,
  // Spawn pacing: base Drowned per night, plus one more each night.
  drownedBasePerNight: 5,
  drownedExtraPerNight: 2,
  // Colours of the storm palette.
  colors: {
    seaDeep: '#0a2536',
    seaShallow: '#12394f',
    rockDark: '#2b3540',
    rockLight: '#46525e',
    sand: '#8a7a5c',
    grass: '#3d5a3a',
    lampGlow: '#ffc46b',
    lampCore: '#ffe9b0',
    drownedSkin: '#9fc4b8',
    drownedEye: '#ff5d47',
    keeperCoat: '#e8a91c',
  },
};

// Named resource kinds, with the colour and label the HUD and world share.
export const RESOURCE_KINDS = {
  wood: { label: 'Driftwood', color: '#b08954', gives: 'wood', amount: 2 },
  oil: { label: 'Oil Barrel', color: '#3f6d8e', gives: 'oil', amount: 1 },
  fish: { label: 'Fish Crate', color: '#c98f4e', gives: 'fish', amount: 2 },
  scrap: { label: 'Scrap Pile', color: '#9aa5ad', gives: 'scrap', amount: 2 },
};

// The three cliff stairs the Drowned climb: name, position, approach direction.
export const STAIRS = [
  { id: 'south', name: 'South Stairs', x: 1100, y: 1330, dirX: 0, dirY: -1 },
  { id: 'west', name: 'West Stairs', x: 190, y: 760, dirX: 1, dirY: 0 },
  { id: 'east', name: 'East Stairs', x: 2010, y: 760, dirX: -1, dirY: 0 },
];

export const LIGHTHOUSE = { x: 1100, y: 560, radius: 64 };
