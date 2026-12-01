// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Day and night are painted with the same shapes under
// a different sky and a darkness layer with holes cut for firelight, so the
// campfire is what keeps the night readable. Canvas shapes and text only.
import { FIELD, FONT, PALETTE } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE, KIND_TUFT } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dark = document.createElement('canvas');
  dark.width = FIELD.width;
  dark.height = FIELD.height;
  const darkCtx = dark.getContext('2d');

  // Fixed meadow dressing, seeded once so every run paints the same grove.
  const decorRandom = createRandom(20261130);
  const tufts = [];
  const pebbles = [];
  const flowers = [];
  for (let i = 0; i < 90; i += 1) {
    tufts.push({
      x: FIELD.margin + decorRandom() * (FIELD.width - 2 * FIELD.margin),
      y: FIELD.margin + decorRandom() * (FIELD.height - 2 * FIELD.margin),
      s: 0.7 + decorRandom() * 0.7,
    });
  }
  for (let i = 0; i < 26; i += 1) {
    pebbles.push({
      x: FIELD.margin + decorRandom() * (FIELD.width - 2 * FIELD.margin),
      y: FIELD.margin + decorRandom() * (FIELD.height - 2 * FIELD.margin),
      r: 2 + decorRandom() * 4,
    });
  }
  for (let i = 0; i < 22; i += 1) {
    flowers.push({
      x: FIELD.margin + decorRandom() * (FIELD.width - 2 * FIELD.margin),
      y: FIELD.margin + decorRandom() * (FIELD.height - 2 * FIELD.margin),
      c: ['#e8e0c8', '#d884a8', '#f2c94c'][i % 3],
    });
  }

  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const dayLabel = cachedLabel('Day ');
  const woodLabel = cachedLabel('');
  const stoneLabel = cachedLabel('');
  const berryLabel = cachedLabel('');
  const fiberLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function drawGround(light, t) {
    const ground = mix(PALETTE.groundNight, PALETTE.groundDay, light);
    context.fillStyle = ground;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // A worn dirt clearing where the forager woke up.
    context.fillStyle = mix('#3a2f22', PALETTE.dirt, light);
    context.beginPath();
    context.ellipse(FIELD.width / 2, FIELD.height / 2, 190, 130, 0, 0, Math.PI * 2);
    context.fill();
    for (const p of pebbles) {
      context.fillStyle = mix('#3c4148', '#7d838a', light);
      context.beginPath();
      context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      context.fill();
    }
    for (const f of flowers) {
      context.fillStyle = mix('#5a5142', f.c, light);
      context.beginPath();
      context.arc(f.x, f.y, 3, 0, Math.PI * 2);
      context.fill();
    }
    for (const g of tufts) {
      const sway = Math.sin(t * 1.3 + g.x * 0.05) * 2;
      context.strokeStyle = mix('#2c4a26', '#6f9a4e', light);
      context.lineWidth = 1.6;
      context.beginPath();
      context.moveTo(g.x, g.y);
      context.lineTo(g.x - 3 + sway, g.y - 9 * g.s);
      context.moveTo(g.x + 2, g.y);
      context.lineTo(g.x + 3 + sway, g.y - 8 * g.s);
      context.stroke();
    }
  }

  function drawNode(node, light, t) {
    if (!node.active) return;
    const sway = Math.sin(t * 1.1 + node.x * 0.03) * 2;
    if (node.kind === KIND_TREE) {
      context.fillStyle = mix('#2e1d10', PALETTE.treeTrunk, light);
      context.fillRect(node.x - 5, node.y - 6, 10, 26);
      const leaf = node.hits >= 3 ? PALETTE.treeLeafLight : PALETTE.treeLeaf;
      context.fillStyle = mix('#16280f', leaf, light);
      context.beginPath();
      context.arc(node.x + sway, node.y - 22, 24, 0, Math.PI * 2);
      context.arc(node.x - 14 + sway, node.y - 10, 16, 0, Math.PI * 2);
      context.arc(node.x + 14 + sway, node.y - 10, 16, 0, Math.PI * 2);
      context.fill();
      if (node.hits < node.maxHits) {
        context.fillStyle = mix('#3a2c1c', '#c9a86a', light);
        context.fillRect(node.x - 8, node.y - 2, 4, 10);
        context.fillRect(node.x + 4, node.y - 6, 4, 12);
      }
    } else if (node.kind === KIND_ROCK) {
      context.fillStyle = mix('#3c4148', PALETTE.rock, light);
      context.beginPath();
      context.moveTo(node.x - 20, node.y + 8);
      context.lineTo(node.x - 12, node.y - 12);
      context.lineTo(node.x + 8, node.y - 16);
      context.lineTo(node.x + 20, node.y + 4);
      context.lineTo(node.x + 10, node.y + 12);
      context.closePath();
      context.fill();
      context.fillStyle = mix('#2c3036', PALETTE.rockDark, light);
      context.beginPath();
      context.moveTo(node.x - 12, node.y - 12);
      context.lineTo(node.x + 8, node.y - 16);
      context.lineTo(node.x + 4, node.y - 2);
      context.closePath();
      context.fill();
      if (node.hits < node.maxHits) {
        context.strokeStyle = mix('#22252a', '#e8e0c8', light);
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(node.x - 6, node.y - 8);
        context.lineTo(node.x + 2, node.y + 2);
        context.stroke();
      }
    } else if (node.kind === KIND_BUSH) {
      context.fillStyle = mix('#1d3a1a', PALETTE.bushLeaf, light);
      context.beginPath();
      context.arc(node.x - 12, node.y, 13, 0, Math.PI * 2);
      context.arc(node.x + 12, node.y, 13, 0, Math.PI * 2);
      context.arc(node.x, node.y - 10, 14, 0, Math.PI * 2);
      context.fill();
      if (node.hits > 0) {
        context.fillStyle = PALETTE.berry;
        for (let i = 0; i < node.hits * 2; i += 1) {
          const bx = node.x - 14 + ((i * 11) % 28);
          const by = node.y - 12 + ((i * 7) % 16);
          context.beginPath();
          context.arc(bx, by, 3.4, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else if (node.kind === KIND_TUFT) {
      context.strokeStyle = mix('#6a5f2e', PALETTE.tuft, light);
      context.lineWidth = 2;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.moveTo(node.x + i * 5, node.y + 6);
        context.lineTo(node.x + i * 6 + sway, node.y - 12 - Math.abs(i));
        context.stroke();
      }
    }
  }

  function drawBuild(build, light, t) {
    if (!build.active) return;
    if (build.kind === 'wall') {
      context.fillStyle = mix('#4a3520', PALETTE.wall, light);
      context.fillRect(build.x - 26, build.y - 12, 52, 24);
      context.fillStyle = mix('#33241a', PALETTE.wallTop, light);
      context.fillRect(build.x - 26, build.y - 12, 52, 7);
      context.strokeStyle = mix('#2c1e12', '#6b4e2e', light);
      context.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(build.x + i * 17, build.y - 12);
        context.lineTo(build.x + i * 17, build.y + 12);
        context.stroke();
      }
      return;
    }
    // Campfire: stone ring, logs, a flickering flame sized by its fuel.
    context.fillStyle = mix('#3c4148', PALETTE.rock, light);
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      context.beginPath();
      context.arc(build.x + Math.cos(a) * 20, build.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = mix('#2e1d10', PALETTE.treeTrunk, light);
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(build.x - 12, build.y - 4);
    context.lineTo(build.x + 12, build.y + 4);
    context.moveTo(build.x + 12, build.y - 4);
    context.lineTo(build.x - 12, build.y + 4);
    context.stroke();
    const fuelFrac = Math.max(0.25, build.fuel / 100);
    const flick = 1 + Math.sin(t * 11 + build.x) * 0.12 + Math.sin(t * 23) * 0.06;
    const h = 30 * fuelFrac * flick;
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.ellipse(build.x, build.y - h * 0.4, 13 * fuelFrac, h * 0.62, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.ellipse(build.x, build.y - h * 0.32, 8.5 * fuelFrac, h * 0.45, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.ellipse(build.x, build.y - h * 0.22, 4.5 * fuelFrac, h * 0.28, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawWolf(wolf, player, light, t) {
    const angle = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    const bob = Math.sin(t * 6 + wolf.x * 0.1) * 1.5;
    context.fillStyle = mix('#191b21', PALETTE.wolf, light);
    context.beginPath();
    context.ellipse(wolf.x, wolf.y + bob, 22, 12, 0, 0, Math.PI * 2);
    context.fill();
    const hx = wolf.x + Math.cos(angle) * 20;
    const hy = wolf.y + Math.sin(angle) * 10 + bob;
    context.beginPath();
    context.arc(hx, hy, 10, 0, Math.PI * 2);
    context.fill();
    // Ears.
    context.beginPath();
    context.moveTo(hx - 6, hy - 7);
    context.lineTo(hx - 3, hy - 15);
    context.lineTo(hx, hy - 7);
    context.moveTo(hx + 6, hy - 7);
    context.lineTo(hx + 3, hy - 15);
    context.lineTo(hx, hy - 7);
    context.fill();
    // Tail.
    context.strokeStyle = mix('#191b21', PALETTE.wolfDark, light);
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(wolf.x - Math.cos(angle) * 20, wolf.y + bob);
    context.lineTo(wolf.x - Math.cos(angle) * 32, wolf.y + bob - 6 + Math.sin(t * 4) * 3);
    context.stroke();
    // Eyes: the only warm colour on a wolf, brighter at night.
    const eye = light < 0.6 ? '#ff6a4a' : PALETTE.wolfEye;
    context.fillStyle = eye;
    const ex = Math.cos(angle);
    const ey = Math.sin(angle);
    const px = -ey;
    const py = ex;
    context.beginPath();
    context.arc(hx + ex * 5 + px * 4, hy + ey * 5 + py * 4, 2.2, 0, Math.PI * 2);
    context.arc(hx + ex * 5 - px * 4, hy + ey * 5 - py * 4, 2.2, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlayer(player, crafted, light, t) {
    const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0;
    if (blink) return;
    const x = player.x;
    const y = player.y;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Cloak.
    context.fillStyle = mix('#5e2f12', PALETTE.playerCloak, light);
    context.beginPath();
    context.moveTo(x, y - 18);
    context.lineTo(x - 13, y + 14);
    context.lineTo(x + 13, y + 14);
    context.closePath();
    context.fill();
    // Hood and face.
    context.fillStyle = mix('#401c0c', PALETTE.playerHood, light);
    context.beginPath();
    context.arc(x, y - 16, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerSkin;
    context.beginPath();
    context.arc(x + player.dirX * 3, y - 14 + player.dirY * 2, 5.5, 0, Math.PI * 2);
    context.fill();
    // The swing: an axe arc while gathering or fighting.
    if (player.swing > 0) {
      const total = crafted.axe ? 0.24 : 0.45;
      const frac = 1 - player.swing / total;
      const a = -1.2 + frac * 2.4;
      const hx = x + Math.cos(a) * 24;
      const hy = y - 6 + Math.sin(a) * 24;
      context.strokeStyle = '#c9b458';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, y - 6);
      context.lineTo(hx, hy);
      context.stroke();
      context.fillStyle = '#8d9299';
      context.beginPath();
      context.arc(hx, hy, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(state, light) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const frac = 1 - p.life / p.maxLife;
      if (p.kind === 0) {
        context.fillStyle = `rgba(255, ${Math.round(140 + 60 * frac)}, 40, ${0.85 * frac})`;
        context.beginPath();
        context.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        context.fill();
      } else {
        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(p.life * 3));
        context.fillStyle = `rgba(190, 255, 150, ${0.7 * pulse})`;
        context.beginPath();
        context.arc(p.x, p.y, 2, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawFx(state) {
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.font = `600 17px ${FONT}`;
    for (const f of state.fx) {
      context.globalAlpha = Math.min(1, f.ttl);
      context.fillStyle = f.color;
      context.fillText(f.text, f.x, f.y);
    }
    context.globalAlpha = 1;
  }

  function drawDarkness(world) {
    const light = world.lightLevel();
    const alpha = Math.min(0.72, (1 - light) * 0.78);
    if (alpha <= 0.01) return;
    darkCtx.setTransform(1, 0, 0, 1, 0, 0);
    darkCtx.globalCompositeOperation = 'source-over';
    darkCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    darkCtx.fillStyle = `rgba(5, 8, 20, ${alpha})`;
    darkCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    darkCtx.globalCompositeOperation = 'destination-out';
    const state = world.state;
    function hole(x, y, r) {
      const g = darkCtx.createRadialGradient(x, y, r * 0.25, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(x, y, r, 0, Math.PI * 2);
      darkCtx.fill();
    }
    for (const b of state.builds) {
      if (b.kind === 'fire' && b.active) hole(b.x, b.y, 175);
    }
    if (state.crafted.torch) hole(state.player.x, state.player.y, 130);
    hole(state.player.x, state.player.y, 62);
    context.drawImage(dark, 0, 0);
  }

  function drawBar(x, y, w, h, frac, color, label) {
    context.fillStyle = PALETTE.barBack;
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4);
    text(label, x + 8, y + h / 2 + 1, 15, '#ffffff', 'left', 'middle');
  }

  function drawHud(world, best) {
    const state = world.state;
    const night = world.isNight();
    context.fillStyle = PALETTE.hudPanel;
    context.fillRect(0, 0, FIELD.width, 64);
    drawBar(16, 14, 220, 20, state.health / 100, PALETTE.barHealth, `HP ${Math.ceil(state.health)}`);
    drawBar(16, 38, 220, 20, state.hunger / 100, PALETTE.barHunger, `Hunger ${Math.ceil(state.hunger)}`);
    const clockText = night ? 'NIGHT' : 'DAY';
    text(dayLabel(state.day), FIELD.width / 2 - 130, 32, 24, PALETTE.hudText, 'left', 'middle');
    text(clockText, FIELD.width / 2 + 10, 32, 24, night ? '#9ab4e8' : PALETTE.gold, 'left', 'middle');
    // A small sun/moon dial for the day's progress.
    const frac = state.time / 240;
    context.strokeStyle = PALETTE.hudMuted;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(FIELD.width / 2 + 130, 32, 15, Math.PI, 0);
    context.stroke();
    const ax = FIELD.width / 2 + 130 + Math.cos(Math.PI + frac * Math.PI) * 15;
    const ay = 32 + Math.sin(Math.PI + frac * Math.PI) * 15;
    context.fillStyle = night ? '#e8e6d2' : PALETTE.gold;
    context.beginPath();
    context.arc(ax, ay, 6, 0, Math.PI * 2);
    context.fill();
    text(scoreLabel(state.score), FIELD.width - 16, 22, 22, PALETTE.hudText, 'right', 'middle');
    text(bestLabel(best), FIELD.width - 16, 48, 16, PALETTE.hudMuted, 'right', 'middle');

    // Inventory strip and build hints along the bottom.
    const inv = state.inventory;
    context.fillStyle = PALETTE.hudPanel;
    context.fillRect(0, FIELD.height - 58, FIELD.width, 58);
    const slots = [
      ['Wood', inv.wood, '#8a6b45'],
      ['Stone', inv.stone, '#8d9299'],
      ['Berry', inv.berry, '#d8445e'],
      ['Fiber', inv.fiber, '#c9b458'],
    ];
    let sx = 16;
    const labels = [woodLabel, stoneLabel, berryLabel, fiberLabel];
    for (let i = 0; i < slots.length; i += 1) {
      const [name, count, color] = slots[i];
      context.fillStyle = 'rgba(255,255,255,0.08)';
      context.fillRect(sx, FIELD.height - 48, 118, 38);
      context.fillStyle = color;
      context.fillRect(sx + 10, FIELD.height - 38, 16, 16);
      text(name, sx + 34, FIELD.height - 34, 15, PALETTE.hudText, 'left', 'middle');
      text(labels[i](count), sx + 34, FIELD.height - 16, 14, PALETTE.hudMuted, 'left', 'middle');
      sx += 128;
    }
    const hints = state.crafted.axe
      ? '1 Campfire (5W 3S) · 2 Wall (4W) · 3 Torch · Q Eat berry · C Cook at fire · F Feed fire'
      : '1 Campfire (5W 3S) · 2 Wall (4W) · 3 Torch (2W 1F) · 4 Stone axe (2W 2S) · Q Eat · C Cook · F Feed fire';
    text(hints, FIELD.width - 16, FIELD.height - 20, 15, PALETTE.hudMuted, 'right', 'middle');
    const near = world.nearestFire(state.player.x, state.player.y);
    if (near.build && near.distance < 120) {
      text(`Campfire fuel ${Math.ceil(near.build.fuel)}`, 560, FIELD.height - 20, 15, PALETTE.gold, 'left', 'middle');
    }
    if (state.message) {
      text(state.message, FIELD.width / 2, FIELD.height - 74, 18, PALETTE.gold, 'center', 'middle');
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 700;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    text(title, FIELD.width / 2, y + 66, 46, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * 32, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.gold, 'center');
  }

  /** Paint one frame: the sky and field, then the HUD or a panel for the screen. */
  function draw(world, screen, best) {
    const state = world.state;
    const t = state.time + state.day * 240;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const light = world.lightLevel();
    drawGround(light, t);
    for (const node of state.nodes) drawNode(node, light, t);
    for (const build of state.builds) drawBuild(build, light, t);
    for (const wolf of state.wolves) if (wolf.active) drawWolf(wolf, state.player, light, t);
    drawPlayer(state.player, state.crafted, light, t);
    drawParticles(state, light);
    drawFx(state);
    drawDarkness(world);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERWOOD', [
        'A forager, a grove, three nights.',
        'Gather wood, stone, berries and fiber by day.',
        'Build a campfire before dark — wolves fear its light.',
        'Move with WASD or arrows, click to gather, 1-4 to build.',
      ], best > 0 ? `Best ${best} · Press Space or click to play` : 'Press Space or click to play', '#c96a2e');
      return;
    }
    drawHud(world, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The grove waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_WIN) {
      drawPanel('Dawn of the Third Day', [
        `You survived all three nights. Score ${state.score}.`,
        `Gathered ${state.stats.gathered} · built ${state.stats.built} · wolves driven off ${state.stats.wolvesDown}.`,
        'The grove is yours now — keep playing as long as you like.',
      ], 'Press Space to keep surviving', '#f2c94c');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The grove claims you', [
        `Score ${state.score} · Best ${best}`,
        `Days survived: ${state.day - 1} · gathered ${state.stats.gathered} · built ${state.stats.built}.`,
        state.health <= 0 && state.hunger <= 0 ? 'Hunger left you too weak to run.' : 'The night was stronger this time.',
      ], 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
