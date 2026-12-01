// The game's rules and state, with no drawing and no browser in it: the forager,
// the grove's trees, rocks, bushes and grass, the wolves that come at night, the
// campfires and walls the player builds, and the day-night clock that drives it
// all. step() advances one fixed step and returns what happened as bit flags, so
// the caller can react without the world knowing about screens or sound.
//
// One day is a 150 s day and a 90 s night. Gather by day, build a fire before
// dark: wolves keep their distance from firelight and a torch, hunger drains
// faster at night, and the cold bites anyone far from a fire. Survive three
// nights and the dawn is yours.
import {
  CYCLE_SECONDS,
  DAY_SECONDS,
  FIRE,
  FIELD,
  NIGHTS_TO_WIN,
  NODE,
  PARTICLE_POOL,
  PLAYER,
  SCORE,
  TORCH,
  VITALS,
  WOLF,
  COST,
} from './config.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;
export const KIND_TUFT = 3;

export const EVENT_GATHER = 1;
export const EVENT_HIT = 2;
export const EVENT_WOLF_DOWN = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_BUILD = 32;
export const EVENT_CRAFT = 64;
export const EVENT_EAT = 128;
export const EVENT_COOK = 256;
export const EVENT_DAWN = 512;
export const EVENT_FUEL = 1024;

const KIND_YIELD = ['wood', 'stone', 'berry', 'fiber'];
const KIND_NAME = ['tree', 'rock', 'berry bush', 'grass tuft'];

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const nodes = [];
  const wolves = [];
  const builds = [];
  const fx = [];
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    particles.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, kind: 0, active: false });
  }
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    dirX: 0,
    dirY: 1,
    swing: 0,
    swingKind: 0,
    swingTarget: null,
    invulnerable: 0,
    walkX: null,
    walkY: null,
  };
  const state = {
    player,
    nodes,
    wolves,
    builds,
    fx,
    particles,
    time: 20,
    day: 1,
    health: VITALS.maxHealth,
    hunger: VITALS.maxHunger,
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    crafted: { axe: false, torch: false },
    score: 0,
    over: false,
    won: false,
    winAnnounced: false,
    nightsSurvived: 0,
    wolfTimer: WOLF.spawnInterval,
    message: '',
    messageTtl: 0,
    stats: { gathered: 0, built: 0, wolvesDown: 0, cooked: 0 },
  };

  function say(text, ttl = 3) {
    state.message = text;
    state.messageTtl = ttl;
  }

  function addFx(x, y, text, color) {
    fx.push({ x, y, text, color, ttl: 1.1 });
    if (fx.length > 24) fx.shift();
  }

  function placeNode(kind, x, y, hits) {
    nodes.push({ kind, x, y, hits, maxHits: hits, active: true });
  }

  function scatter(kind, count, hits) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < 400) {
      tries += 1;
      const x = FIELD.margin + 30 + random() * (FIELD.width - 2 * (FIELD.margin + 30));
      const y = FIELD.margin + 30 + random() * (FIELD.height - 2 * (FIELD.margin + 30));
      if (dist(x, y, FIELD.width / 2, FIELD.height / 2) < NODE.spawnClear) continue;
      let clear = true;
      for (const n of nodes) {
        if (dist(x, y, n.x, n.y) < NODE.minGap) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      placeNode(kind, x, y, hits);
      placed += 1;
    }
  }

  function reset() {
    nodes.length = 0;
    wolves.length = 0;
    builds.length = 0;
    fx.length = 0;
    for (const p of particles) p.active = false;
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.dirX = 0;
    player.dirY = 1;
    player.swing = 0;
    player.swingTarget = null;
    player.invulnerable = 0;
    player.walkX = null;
    player.walkY = null;
    state.time = 20;
    state.day = 1;
    state.health = VITALS.maxHealth;
    state.hunger = VITALS.maxHunger;
    state.inventory = { wood: 0, stone: 0, berry: 0, fiber: 0 };
    state.crafted = { axe: false, torch: false };
    state.score = 0;
    state.over = false;
    state.won = false;
    state.winAnnounced = false;
    state.nightsSurvived = 0;
    state.wolfTimer = WOLF.spawnInterval;
    state.message = '';
    state.messageTtl = 0;
    state.stats = { gathered: 0, built: 0, wolvesDown: 0, cooked: 0 };
    scatter(KIND_TREE, NODE.counts.tree, NODE.treeHits);
    scatter(KIND_ROCK, NODE.counts.rock, NODE.rockHits);
    scatter(KIND_BUSH, NODE.counts.bush, NODE.bushHits);
    scatter(KIND_TUFT, NODE.counts.tuft, NODE.tuftHits);
  }

  function isNight() {
    return state.time >= DAY_SECONDS;
  }

  /** 1 in full daylight, about 0.22 in the deep night, ramping at dusk and dawn. */
  function lightLevel() {
    const t = state.time;
    if (t < 138) return 1;
    if (t < 160) return 1 - ((t - 138) / 22) * 0.78;
    if (t < 224) return 0.22;
    if (t < CYCLE_SECONDS) return 0.22 + ((t - 224) / 16) * 0.78;
    return 1;
  }

  function nearestFire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const b of builds) {
      if (b.kind !== 'fire' || b.fuel <= 0) continue;
      const d = dist(x, y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return { build: best, distance: bestD };
  }

  function isWarm(x, y) {
    if (state.crafted.torch) return true;
    const { distance } = nearestFire(x, y);
    return distance < FIRE.warmRadius;
  }

  function nearestNode(x, y, maxD) {
    let best = null;
    let bestD = maxD;
    for (const n of nodes) {
      if (!n.active) continue;
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  function nearestWolf(x, y, maxD) {
    let best = null;
    let bestD = maxD;
    for (const w of wolves) {
      if (!w.active) continue;
      const d = dist(x, y, w.x, w.y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best;
  }

  function canAfford(cost) {
    for (const key of Object.keys(cost)) {
      if (state.inventory[key] < cost[key]) return false;
    }
    return true;
  }

  function pay(cost) {
    for (const key of Object.keys(cost)) state.inventory[key] -= cost[key];
  }

  function freeParticle() {
    for (const p of particles) if (!p.active) return p;
    return particles[0];
  }

  function spawnEmber(x, y) {
    const p = freeParticle();
    p.active = true;
    p.kind = 0;
    p.x = x + (random() - 0.5) * 26;
    p.y = y + (random() - 0.5) * 8;
    p.vx = (random() - 0.5) * 12;
    p.vy = -14 - random() * 22;
    p.life = 0;
    p.maxLife = 0.9 + random() * 0.9;
  }

  function spawnFirefly() {
    const p = freeParticle();
    p.active = true;
    p.kind = 1;
    p.x = FIELD.margin + random() * (FIELD.width - 2 * FIELD.margin);
    p.y = FIELD.margin + random() * (FIELD.height - 2 * FIELD.margin);
    p.vx = (random() - 0.5) * 10;
    p.vy = (random() - 0.5) * 10;
    p.life = 0;
    p.maxLife = 2 + random() * 2;
  }

  function resolveSwing() {
    const target = player.swingTarget;
    player.swingTarget = null;
    if (!target) return 0;
    if (target.type === 'node') {
      const node = target.node;
      if (!node.active) return 0;
      if (dist(player.x, player.y, node.x, node.y) > PLAYER.reach + 26) return 0;
      node.hits -= 1;
      const yieldKey = KIND_YIELD[node.kind];
      state.inventory[yieldKey] += 1;
      state.score += SCORE.gather;
      state.stats.gathered += 1;
      addFx(node.x, node.y - 24, `+1 ${yieldKey}`, '#f2c94c');
      if (node.hits <= 0) {
        node.active = false;
        addFx(node.x, node.y, node.kind === KIND_TREE ? 'Tree felled' : node.kind === KIND_ROCK ? 'Rock mined out' : node.kind === KIND_BUSH ? 'Bush picked clean' : 'Grass gathered', '#e8e0c8');
      }
      return EVENT_GATHER;
    }
    const wolf = target.wolf;
    if (!wolf.active) return 0;
    if (dist(player.x, player.y, wolf.x, wolf.y) > PLAYER.reach + 30) return 0;
    const damage = state.crafted.axe ? PLAYER.attackDamage : PLAYER.shoveDamage;
    wolf.health -= damage;
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    wolf.x += (dx / d) * PLAYER.knockback * 0.4;
    wolf.y += (dy / d) * PLAYER.knockback * 0.4;
    addFx(wolf.x, wolf.y - 22, `-${damage}`, '#ff8a7a');
    if (wolf.health <= 0) {
      wolf.active = false;
      state.score += SCORE.wolfDown;
      state.inventory.fiber += 1;
      state.stats.wolvesDown += 1;
      addFx(wolf.x, wolf.y, 'Wolf driven off  +1 fiber', '#f2c94c');
      return EVENT_WOLF_DOWN;
    }
    return EVENT_GATHER;
  }

  function startSwing(target) {
    player.swing = state.crafted.axe ? PLAYER.swingSecondsAxe : PLAYER.swingSeconds;
    player.swingTarget = target;
  }

  function tryBuild(kind) {
    const cost = kind === 'fire' ? COST.campfire : COST.wall;
    if (!canAfford(cost)) {
      say(kind === 'fire' ? 'Need 5 wood and 3 stone for a campfire.' : 'Need 4 wood for a wall.');
      return 0;
    }
    const bx = player.x + player.dirX * 46;
    const by = player.y + player.dirY * 46;
    if (kind === 'fire') {
      const near = nearestFire(bx, by);
      if (near.build && near.distance < 70) {
        say('Too close to another fire.');
        return 0;
      }
      pay(cost);
      builds.push({ kind: 'fire', x: Math.max(30, Math.min(FIELD.width - 30, bx)), y: Math.max(30, Math.min(FIELD.height - 30, by)), fuel: FIRE.maxFuel, active: true });
    } else {
      pay(cost);
      builds.push({ kind: 'wall', x: Math.max(30, Math.min(FIELD.width - 30, bx)), y: Math.max(30, Math.min(FIELD.height - 30, by)), fuel: 0, active: true });
    }
    state.score += SCORE.build;
    state.stats.built += 1;
    addFx(bx, by - 26, kind === 'fire' ? 'Campfire built' : 'Wall raised', '#ffd23e');
    return EVENT_BUILD;
  }

  function tryCraft(kind) {
    if (kind === 'torch') {
      if (state.crafted.torch) {
        say('Torch already in hand.');
        return 0;
      }
      if (!canAfford(COST.torch)) {
        say('Need 2 wood and 1 fiber for a torch.');
        return 0;
      }
      pay(COST.torch);
      state.crafted.torch = true;
      addFx(player.x, player.y - 30, 'Torch lit', '#ffd23e');
      return EVENT_CRAFT;
    }
    if (state.crafted.axe) {
      say('Axe already crafted.');
      return 0;
    }
    if (!canAfford(COST.axe)) {
      say('Need 2 wood and 2 stone for a stone axe.');
      return 0;
    }
    pay(COST.axe);
    state.crafted.axe = true;
    addFx(player.x, player.y - 30, 'Stone axe crafted', '#ffd23e');
    return EVENT_CRAFT;
  }

  function tryEat() {
    if (state.inventory.berry <= 0) {
      say('No berries. Pick a berry bush.');
      return 0;
    }
    if (state.hunger >= VITALS.maxHunger) {
      say('Already full.');
      return 0;
    }
    state.inventory.berry -= 1;
    state.hunger = Math.min(VITALS.maxHunger, state.hunger + VITALS.berryHunger);
    addFx(player.x, player.y - 30, `+${VITALS.berryHunger} hunger`, '#e8a13c');
    return EVENT_EAT;
  }

  function tryCook() {
    const { distance } = nearestFire(player.x, player.y);
    if (distance > FIRE.cookRadius) {
      say('Cook at a lit campfire: stand close and press C.');
      return 0;
    }
    if (state.inventory.berry <= 0) {
      say('No berries to cook.');
      return 0;
    }
    state.inventory.berry -= 1;
    state.hunger = Math.min(VITALS.maxHunger, state.hunger + VITALS.cookedHunger);
    state.score += SCORE.cook;
    state.stats.cooked += 1;
    addFx(player.x, player.y - 30, `Cooked berry  +${VITALS.cookedHunger}`, '#e8a13c');
    return EVENT_COOK;
  }

  function tryFuel() {
    const near = nearestFire(player.x, player.y);
    if (!near.build || near.distance > FIRE.cookRadius) {
      say('Stand by a campfire to feed it wood (F).');
      return 0;
    }
    if (state.inventory.wood <= 0) {
      say('No wood to feed the fire.');
      return 0;
    }
    if (near.build.fuel >= FIRE.maxFuel) {
      say('The fire is already well fed.');
      return 0;
    }
    state.inventory.wood -= 1;
    near.build.fuel = Math.min(FIRE.maxFuel, near.build.fuel + FIRE.woodFuel);
    addFx(near.build.x, near.build.y - 30, 'Fire fed', '#ffd23e');
    return EVENT_FUEL;
  }

  function spawnWolf() {
    let wolf = null;
    for (const w of wolves) {
      if (!w.active) {
        wolf = w;
        break;
      }
    }
    if (!wolf) {
      if (wolves.length >= WOLF.maxCap) return;
      wolf = { x: 0, y: 0, health: WOLF.health, cooldown: 0, mode: 'hunt', active: true };
      wolves.push(wolf);
    }
    const side = Math.floor(random() * 4);
    if (side === 0) {
      wolf.x = FIELD.margin + random() * (FIELD.width - 2 * FIELD.margin);
      wolf.y = FIELD.margin;
    } else if (side === 1) {
      wolf.x = FIELD.margin + random() * (FIELD.width - 2 * FIELD.margin);
      wolf.y = FIELD.height - FIELD.margin;
    } else if (side === 2) {
      wolf.x = FIELD.margin;
      wolf.y = FIELD.margin + random() * (FIELD.height - 2 * FIELD.margin);
    } else {
      wolf.x = FIELD.width - FIELD.margin;
      wolf.y = FIELD.margin + random() * (FIELD.height - 2 * FIELD.margin);
    }
    if (dist(wolf.x, wolf.y, player.x, player.y) < 380) {
      wolf.x = FIELD.width - wolf.x;
      wolf.y = FIELD.height - wolf.y;
    }
    wolf.health = WOLF.health;
    wolf.cooldown = 0;
    wolf.mode = 'hunt';
    wolf.active = true;
  }

  function stepWolves(dt) {
    const night = isNight();
    let events = 0;
    if (night && !state.over) {
      state.wolfTimer -= dt;
      const cap = Math.min(WOLF.maxCap, WOLF.baseCap + (state.day - 1) * WOLF.perNight);
      let alive = 0;
      for (const w of wolves) if (w.active) alive += 1;
      if (state.wolfTimer <= 0) {
        state.wolfTimer = WOLF.spawnInterval;
        if (alive < cap) spawnWolf();
      }
    }
    for (const wolf of wolves) {
      if (!wolf.active) continue;
      if (wolf.cooldown > 0) wolf.cooldown -= dt;
      if (!night) {
        wolf.mode = 'flee';
        const cx = FIELD.width / 2;
        const cy = FIELD.height / 2;
        const dx = wolf.x - cx;
        const dy = wolf.y - cy;
        const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        wolf.x += (dx / d) * WOLF.fleeSpeed * dt;
        wolf.y += (dy / d) * WOLF.fleeSpeed * dt;
        if (wolf.x < FIELD.margin - 10 || wolf.x > FIELD.width - FIELD.margin + 10 || wolf.y < FIELD.margin - 10 || wolf.y > FIELD.height - FIELD.margin + 10) wolf.active = false;
        continue;
      }
      const d = dist(wolf.x, wolf.y, player.x, player.y);
      const fire = nearestFire(player.x, player.y);
      const keepOut = state.crafted.torch ? Math.max(TORCH.wolfKeepOut, fire.distance < FIRE.wolfKeepOut ? FIRE.wolfKeepOut : 0) : fire.distance < FIRE.wolfKeepOut ? FIRE.wolfKeepOut : 0;
      const blocked = keepOut > 0 && d < keepOut + 24;
      if (blocked) {
        wolf.mode = 'circle';
        const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x) + dt * 0.9;
        const r = keepOut + 26;
        const tx = player.x + Math.cos(angle) * r;
        const ty = player.y + Math.sin(angle) * r;
        wolf.x += (tx - wolf.x) * Math.min(1, dt * 2.2);
        wolf.y += (ty - wolf.y) * Math.min(1, dt * 2.2);
        continue;
      }
      wolf.mode = 'hunt';
      const dx = player.x - wolf.x;
      const dy = player.y - wolf.y;
      const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      wolf.x += (dx / len) * WOLF.speed * dt;
      wolf.y += (dy / len) * WOLF.speed * dt;
      // Walls stop wolves: a wall between wolf and player blocks the approach.
      for (const b of builds) {
        if (b.kind !== 'wall' || !b.active) continue;
        if (dist(wolf.x, wolf.y, b.x, b.y) < 34) {
          wolf.x -= (dx / len) * WOLF.speed * dt;
          wolf.y -= (dy / len) * WOLF.speed * dt;
          break;
        }
      }
      if (d < WOLF.biteRange && wolf.cooldown <= 0 && player.invulnerable <= 0) {
        wolf.cooldown = WOLF.biteCooldown;
        player.invulnerable = PLAYER.biteInvulnerable;
        state.health -= VITALS.biteDamage;
        const kx = (player.x - wolf.x) / len;
        const ky = (player.y - wolf.y) / len;
        player.x = Math.max(FIELD.margin, Math.min(FIELD.width - FIELD.margin, player.x + kx * 26));
        player.y = Math.max(FIELD.margin, Math.min(FIELD.height - FIELD.margin, player.y + ky * 26));
        addFx(player.x, player.y - 30, `-${VITALS.biteDamage}`, '#ff6a5a');
        events |= EVENT_HIT;
      }
    }
    // Wolves keep a little room from each other.
    for (let i = 0; i < wolves.length; i += 1) {
      const a = wolves[i];
      if (!a.active) continue;
      for (let j = i + 1; j < wolves.length; j += 1) {
        const b = wolves[j];
        if (!b.active) continue;
        const d = dist(a.x, a.y, b.x, b.y);
        if (d > 0 && d < 30) {
          const push = (30 - d) / 2;
          const dx = (b.x - a.x) / d;
          const dy = (b.y - a.y) / d;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
    return events;
  }

  function dawn() {
    state.day += 1;
    state.nightsSurvived += 1;
    state.score += SCORE.dawn;
    state.health = Math.min(VITALS.maxHealth, state.health + VITALS.dawnHeal);
    scatter(KIND_BUSH, NODE.dawnBushes, NODE.bushHits);
    scatter(KIND_TUFT, NODE.dawnTufts, NODE.tuftHits);
    say(`Dawn of day ${state.day}. You survived the night.`, 4);
    if (state.nightsSurvived >= NIGHTS_TO_WIN && !state.won) {
      state.won = true;
      state.score += SCORE.win;
    }
    return EVENT_DAWN;
  }

  /**
   * One fixed step. `input` is {mx, my, click, clickHeld, actions}; with
   * `harmless` set (the title screen's backdrop) the clock still runs but hunger,
   * wolves and damage are all paused.
   */
  function step(dt, input, harmless) {
    let events = 0;
    const night = isNight();

    // --- clock and dawn ---
    state.time += dt;
    if (state.time >= CYCLE_SECONDS) {
      state.time -= CYCLE_SECONDS;
      if (!harmless) events |= dawn();
    }

    // --- movement ---
    let mx = input.mx || 0;
    let my = input.my || 0;
    const manual = mx !== 0 || my !== 0;
    if (manual) {
      player.walkX = null;
      player.walkY = null;
    } else if (player.walkX !== null) {
      const dx = player.walkX - player.x;
      const dy = player.walkY - player.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 8) {
        player.walkX = null;
        player.walkY = null;
      } else {
        mx = dx / d;
        my = dy / d;
      }
    }
    const len = Math.sqrt(mx * mx + my * my);
    if (len > 0) {
      mx /= len;
      my /= len;
      player.dirX = mx;
      player.dirY = my;
      player.x = Math.max(FIELD.margin, Math.min(FIELD.width - FIELD.margin, player.x + mx * PLAYER.speed * dt));
      player.y = Math.max(FIELD.margin, Math.min(FIELD.height - FIELD.margin, player.y + my * PLAYER.speed * dt));
    }
    if (player.invulnerable > 0) player.invulnerable -= dt;

    // --- clicks: swing at a node or a wolf near the click, else walk there ---
    if (input.click && player.swing <= 0) {
      const { x, y } = input.click;
      const node = nearestNode(x, y, 46);
      const wolf = nearestWolf(x, y, 46);
      const nodeD = node ? dist(player.x, player.y, node.x, node.y) : Infinity;
      const wolfD = wolf ? dist(player.x, player.y, wolf.x, wolf.y) : Infinity;
      if (node && nodeD <= PLAYER.reach && (nodeD <= wolfD || !wolf)) {
        startSwing({ type: 'node', node });
      } else if (wolf && wolfD <= PLAYER.reach + 10) {
        startSwing({ type: 'wolf', wolf });
      } else {
        player.walkX = Math.max(FIELD.margin, Math.min(FIELD.width - FIELD.margin, x));
        player.walkY = Math.max(FIELD.margin, Math.min(FIELD.height - FIELD.margin, y));
      }
    }
    if (input.clickHeld && player.swing <= 0) {
      const node = nearestNode(player.x, player.y, PLAYER.reach);
      if (node) startSwing({ type: 'node', node });
    }

    // --- one-shot actions ---
    const actions = input.actions || 0;
    if (player.swing <= 0 && actions !== 0) {
      if (actions & 1) {
        const node = nearestNode(player.x, player.y, PLAYER.reach);
        const wolf = nearestWolf(player.x, player.y, PLAYER.reach + 10);
        if (node && (!wolf || dist(player.x, player.y, node.x, node.y) <= dist(player.x, player.y, wolf.x, wolf.y))) startSwing({ type: 'node', node });
        else if (wolf) startSwing({ type: 'wolf', wolf });
      }
    }
    if (actions & 4) events |= tryBuild('fire');
    if (actions & 8) events |= tryBuild('wall');
    if (actions & 16) events |= tryCraft('torch');
    if (actions & 32) events |= tryCraft('axe');
    if (actions & 64) events |= tryEat();
    if (actions & 128) events |= tryCook();
    if (actions & 256) events |= tryFuel();

    // --- swing resolution ---
    if (player.swing > 0) {
      player.swing -= dt;
      if (player.swing <= 0) events |= resolveSwing();
    }

    if (!harmless) {
      // --- vitals ---
      state.hunger = Math.max(0, state.hunger - (night ? VITALS.hungerDrainNight : VITALS.hungerDrainDay) * dt);
      if (state.hunger <= 0) state.health -= VITALS.starveDamage * dt;
      if (night && !isWarm(player.x, player.y)) state.health -= VITALS.coldDamage * dt;
      if (state.hunger > VITALS.regenHungerAbove && state.health > 0 && state.health < VITALS.maxHealth) {
        state.health = Math.min(VITALS.maxHealth, state.health + VITALS.regenPerSecond * dt);
      }
      // --- fires burn down ---
      for (const b of builds) {
        if (b.kind !== 'fire' || !b.active) continue;
        b.fuel -= FIRE.drainPerSecond * dt;
        if (b.fuel <= 0) {
          b.fuel = 0;
          b.active = false;
          addFx(b.x, b.y - 26, 'The fire died', '#b8ab8d');
        }
      }
      // --- wolves ---
      events |= stepWolves(dt);
      // --- win ---
      if (state.won && !state.winAnnounced) {
        state.winAnnounced = true;
        events |= EVENT_WIN;
      }
      // --- death ---
      if (state.health <= 0 && !state.over) {
        state.health = 0;
        state.over = true;
        events |= EVENT_OVER;
      }
    }

    // --- particles: embers over lit fires, fireflies at night ---
    for (const b of builds) {
      if (b.kind === 'fire' && b.active && random() < dt * 22) spawnEmber(b.x, b.y - 8);
    }
    if (night && random() < dt * 6) spawnFirefly();
    for (const p of particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 1) {
        p.vx += (random() - 0.5) * 14 * dt;
        p.vy += (random() - 0.5) * 14 * dt;
      }
    }
    // --- floating texts and hints decay ---
    for (let i = fx.length - 1; i >= 0; i -= 1) {
      fx[i].ttl -= dt;
      fx[i].y -= 14 * dt;
      if (fx[i].ttl <= 0) fx.splice(i, 1);
    }
    if (state.messageTtl > 0) {
      state.messageTtl -= dt;
      if (state.messageTtl <= 0) state.message = '';
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    isNight,
    lightLevel,
    nearestFire,
    nearestNode,
    nearestWolf,
    isWarm,
    KIND_NAME,
  };
}
