// Keyboard and mouse input. Held keys give a movement direction; one-shot presses
// (confirm, pause, build, eat, cook, craft) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.
// A mouse click is a gather / attack order at the clicked field point.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BUILD_FIRE = 4;
export const ACTION_BUILD_WALL = 8;
export const ACTION_CRAFT_TORCH = 16;
export const ACTION_CRAFT_AXE = 32;
export const ACTION_EAT = 64;
export const ACTION_COOK = 128;
export const ACTION_FUEL = 256;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target, toField) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let click = null;
  let heldClick = false;

  function keyDown(event) {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'Digit1' || event.code === 'Numpad1') {
      if (!event.repeat) actions |= ACTION_BUILD_FIRE;
    } else if (event.code === 'Digit2' || event.code === 'Numpad2') {
      if (!event.repeat) actions |= ACTION_BUILD_WALL;
    } else if (event.code === 'Digit3' || event.code === 'Numpad3') {
      if (!event.repeat) actions |= ACTION_CRAFT_TORCH;
    } else if (event.code === 'Digit4' || event.code === 'Numpad4') {
      if (!event.repeat) actions |= ACTION_CRAFT_AXE;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (event.code === 'KeyC') {
      if (!event.repeat) actions |= ACTION_COOK;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_FUEL;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else return;
    event.preventDefault();
  }

  function keyUp(event) {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  }

  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    heldClick = false;
  });

  target.addEventListener('pointerdown', (event) => {
    heldClick = true;
    click = toField(event.clientX, event.clientY);
  });
  target.addEventListener('pointerup', () => {
    heldClick = false;
  });
  target.addEventListener('pointermove', (event) => {
    if (heldClick) click = toField(event.clientX, event.clientY);
  });

  return {
    /** Movement direction as {x, y}, each -1, 0 or 1, normalised by the caller. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click's field point, or null; holding the button keeps ordering. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    clickHeld() {
      return heldClick;
    },
  };
}
