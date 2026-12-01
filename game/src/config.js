// Emberwood: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. A full day is a 150 s day and a 90 s night.

export const FIELD = { width: 1280, height: 720, margin: 28 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const DAY_SECONDS = 150;
export const NIGHT_SECONDS = 90;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;
/** How many nights survived before the dawn victory. */
export const NIGHTS_TO_WIN = 3;

export const PLAYER = {
  radius: 16,
  speed: 178,
  reach: 78,
  swingSeconds: 0.45,
  swingSecondsAxe: 0.24,
  attackDamage: 12,
  shoveDamage: 4,
  knockback: 90,
  biteInvulnerable: 0.9,
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainDay: 0.22,
  hungerDrainNight: 0.38,
  starveDamage: 2.2,
  coldDamage: 0.55,
  regenPerSecond: 1.6,
  regenHungerAbove: 55,
  dawnHeal: 12,
  biteDamage: 14,
  berryHunger: 9,
  cookedHunger: 24,
};

export const NODE = {
  treeHits: 3,
  rockHits: 3,
  bushHits: 3,
  tuftHits: 1,
  counts: { tree: 9, rock: 5, bush: 8, tuft: 9 },
  dawnBushes: 3,
  dawnTufts: 3,
  minGap: 74,
  spawnClear: 130,
};

export const COST = {
  campfire: { wood: 5, stone: 3 },
  wall: { wood: 4 },
  torch: { wood: 2, fiber: 1 },
  axe: { wood: 2, stone: 2 },
};

export const FIRE = {
  lightRadius: 165,
  wolfKeepOut: 132,
  warmRadius: 165,
  cookRadius: 100,
  maxFuel: 100,
  drainPerSecond: 100 / 240,
  woodFuel: 50,
};

export const TORCH = { lightRadius: 120, wolfKeepOut: 92 };

export const WOLF = {
  radius: 15,
  speed: 148,
  health: 30,
  biteRange: 30,
  biteCooldown: 1.2,
  spawnInterval: 17,
  baseCap: 2,
  perNight: 1,
  maxCap: 6,
  fleeSpeed: 210,
};

export const SCORE = {
  gather: 1,
  wolfDown: 10,
  dawn: 25,
  build: 5,
  cook: 2,
  win: 100,
};

/** How many falling embers / fireflies drift at once; the pool is allocated once, at boot. */
export const PARTICLE_POOL = 90;

export const PALETTE = {
  backdrop: '#0d0f14',
  skyDay: '#8fc3e8',
  skyDusk: '#e8875a',
  skyNight: '#101a33',
  groundDay: '#5d8a48',
  groundNight: '#233d2b',
  dirt: '#7a5c3e',
  treeTrunk: '#5a3d24',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#4c9a3f',
  rock: '#8d9299',
  rockDark: '#6b7076',
  bushLeaf: '#3a7d33',
  berry: '#d8445e',
  tuft: '#c9b458',
  playerCloak: '#c96a2e',
  playerHood: '#8a3d1c',
  playerSkin: '#e8b88a',
  wolf: '#3c3f4a',
  wolfDark: '#2a2c34',
  wolfEye: '#ff5340',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e8481f',
  wall: '#8a6b45',
  wallTop: '#a8875e',
  hudPanel: 'rgba(12, 16, 22, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#b8ab8d',
  barHealth: '#d8443c',
  barHunger: '#e8a13c',
  barBack: 'rgba(0, 0, 0, 0.45)',
  panel: '#1c222c',
  panelEdge: '#3a4454',
  text: '#f2ead8',
  muted: '#a99e83',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberwood.best';
