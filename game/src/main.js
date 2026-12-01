// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, the dawn victory, and game over.
//
// ?seed=N fixes the grove's layout. ?shot=start|gather|night|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BUILD,
  EVENT_COOK,
  EVENT_DAWN,
  EVENT_EAT,
  EVENT_FUEL,
  EVENT_GATHER,
  EVENT_HIT,
  EVENT_OVER,
  EVENT_WIN,
  EVENT_WOLF_DOWN,
  createWorld,
} from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import {
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_WIN,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Client pixels on the fullscreen canvas to field pixels, undoing the fit. */
function toField(clientX, clientY) {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const offsetX = (window.innerWidth - FIELD.width * scale) / 2;
  const offsetY = (window.innerHeight - FIELD.height * scale) / 2;
  return { x: (clientX - offsetX) / scale, y: (clientY - offsetY) / scale };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, toField);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, build a fire before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.over();
    announce(`The grove claims you. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function react(events) {
    if (events & EVENT_GATHER) audio.pickup();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_COOK) audio.cook();
    if (events & EVENT_FUEL) audio.build();
    if (events & EVENT_HIT) {
      audio.bite();
      announce(world.state.health <= 20 ? `A wolf bit you. ${Math.ceil(world.state.health)} health left.` : 'A wolf bit you.');
    }
    if (events & EVENT_WOLF_DOWN) audio.wolfDown();
    if (events & EVENT_DAWN) {
      audio.dawn();
      announce(`Dawn of day ${world.state.day}.`);
    }
    if (events & EVENT_WIN) {
      screen = SCREEN_WIN;
      audio.win();
      announce('Dawn of the third day. You survived.');
    }
    if (events & EVENT_OVER) endGame();
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, click: null, clickHeld: false, actions: 0 }, true);
      return;
    }
    const move = input.move();
    const click = input.takeClick();
    const events = world.step(STEP, {
      mx: move.x,
      my: move.y,
      click,
      clickHeld: input.clickHeld(),
      actions,
    }, false);
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', (event) => {
    audio.unlock();
    if (event.code === 'KeyM') {
      const muted = audio.toggleMuted();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  });

  announce('Emberwood. Press Space or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
