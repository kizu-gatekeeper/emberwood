// The screenshot scenes behind ?shot=start|gather|night|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a simple
// autopilot (walk to the nearest thing worth gathering, chop it, build a fire
// before dark, stand in its light at night, eat when hungry), so the frame is
// what a short game really looks like and the same seed always gives the same
// frame. The end scene plays until the third dawn or until the grove wins.
import { DAY_SECONDS, FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const GATHER_SECONDS = 48;
const NIGHT_TARGET_TIME = 205;
const END_LIMIT_SECONDS = 780;
const BUILD_SPOT = { x: FIELD.width / 2, y: FIELD.height / 2 + 110 };

/** What the autopilot wants the player to do this step. */
function autopilot(world) {
  const state = world.state;
  const player = state.player;
  const inv = state.inventory;
  const night = world.isNight();

  function moveToward(x, y) {
    const dx = x - player.x;
    const dy = y - player.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 6) return { mx: 0, my: 0 };
    return { mx: dx / d, my: dy / d };
  }

  function gatherInput() {
    const node = world.nearestNode(player.x, player.y, PLAYER.reach);
    if (node) return { mx: 0, my: 0, click: { x: node.x, y: node.y }, clickHeld: true, actions: 0 };
    const near = world.nearestNode(player.x, player.y, 420);
    if (near) return { ...moveToward(near.x, near.y), click: null, clickHeld: false, actions: 0 };
    return { mx: 0, my: 0, click: null, clickHeld: false, actions: 0 };
  }

  // Hungry and carrying berries: eat, cooked at a fire, raw anywhere.
  if (state.hunger < 45 && inv.berry > 0) {
    const fire = world.nearestFire(player.x, player.y);
    if (fire.build && fire.distance < 100) return { mx: 0, my: 0, click: null, clickHeld: false, actions: 128 };
    return { mx: 0, my: 0, click: null, clickHeld: false, actions: 64 };
  }
  // An axe as soon as it can be afforded: every later chop is twice as fast.
  if (!state.crafted.axe && inv.wood >= 2 && inv.stone >= 2) {
    return { mx: 0, my: 0, click: null, clickHeld: false, actions: 32 };
  }
  // A torch before the first dusk, while there is still light to gather by.
  if (!state.crafted.torch && !night && state.time > 100 && inv.wood >= 2 && inv.fiber >= 1) {
    return { mx: 0, my: 0, click: null, clickHeld: false, actions: 16 };
  }
  // At night the only safe place is the firelight.
  if (night) {
    const fire = world.nearestFire(player.x, player.y);
    if (fire.build) {
      const d = Math.sqrt((player.x - fire.build.x) ** 2 + (player.y - fire.build.y) ** 2);
      if (d > 46) return { ...moveToward(fire.build.x, fire.build.y + 30), click: null, clickHeld: false, actions: 0 };
      if (inv.wood > 0 && fire.build.fuel < 60) return { mx: 0, my: 0, click: null, clickHeld: false, actions: 256 };
      return { mx: 0, my: 0, click: null, clickHeld: false, actions: 0 };
    }
    const wolf = world.nearestWolf(player.x, player.y, 400);
    if (wolf) {
      const dx = player.x - wolf.x;
      const dy = player.y - wolf.y;
      const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      return { mx: dx / d, my: dy / d, click: null, clickHeld: false, actions: 0 };
    }
    return { mx: 0, my: 0, click: null, clickHeld: false, actions: 0 };
  }
  // By day: build the campfire first, at the clearing's heart, then gather.
  const fire = world.nearestFire(player.x, player.y);
  if (!fire.build && inv.wood >= 5 && inv.stone >= 3) {
    const d = Math.sqrt((player.x - BUILD_SPOT.x) ** 2 + (player.y - BUILD_SPOT.y) ** 2);
    if (d > 24) return { ...moveToward(BUILD_SPOT.x, BUILD_SPOT.y), click: null, clickHeld: false, actions: 0 };
    return { mx: 0, my: 0, click: null, clickHeld: false, actions: 4 };
  }
  return gatherInput();
}

/**
 * Set `world` to the named scene (start, gather, night or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'gather' && name !== 'night' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { mx: 0, my: 0, click: null, clickHeld: false, actions: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'gather' ? GATHER_SECONDS : name === 'night' ? NIGHT_TARGET_TIME : END_LIMIT_SECONDS;
  let screen = SCREEN_PLAY;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world), false);
    if (events & EVENT_WIN) {
      screen = SCREEN_WIN;
      break;
    }
    if (events & EVENT_OVER) {
      screen = SCREEN_OVER;
      break;
    }
    if (name === 'night' && world.state.time > DAY_SECONDS + 45) break;
  }
  const over = world.state.over;
  const won = world.state.won;
  if (over) screen = SCREEN_OVER;
  else if (won) screen = SCREEN_WIN;
  return { screen, best: world.state.score };
}
