# emberwood

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/kizu-gatekeeper/emberwood/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/kizu-gatekeeper/emberwood/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberwood is a complete, original survival game that plays offline in a desktop browser from its own files. You are Wren, a forager waking in an ash-wood grove: gather wood, stone, berries and fiber by day, build a campfire before dark, and keep the ash-wolves at bay for three nights. Hunger drains faster at night, the cold bites anyone far from a fire, and every berry you cook at the fire is worth far more than one eaten raw. Survive all three nights and the dawn is yours.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: `game/index.html` and its ES modules are the whole game.

## How to play

- Move with WASD or the arrow keys; click anywhere to walk there, click a tree, rock, bush or grass tuft (or press E near one) to gather it.
- `1` builds a campfire (5 wood, 3 stone) — its light keeps wolves back, its warmth stops the cold, and you can cook beside it. Feed it wood with `F` or it burns out.
- `2` raises a wooden wall (4 wood) that wolves cannot pass.
- `3` crafts a torch (2 wood, 1 fiber) — a smaller light you carry with you.
- `4` crafts a stone axe (2 wood, 2 stone) — chops twice as fast and hits wolves harder.
- `Q` eats a raw berry (+9 hunger), `C` cooks and eats one at a lit campfire (+24 hunger).
- `P` pauses, `M` mutes, `Space` starts and restarts.

Wolves come only at night, circle a lit campfire instead of charging in, and flee at dawn. Your score is your gathered goods, your builds, the wolves you drive off, and each dawn you live to see.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page that loads the game.
- `game/src/config.js` — every tuning number and colour.
- `game/src/world.js` — the rules: gathering, building, crafting, hunger, cold, wolves, day and night.
- `game/src/render.js` — drawing only: the grove, the firelight, the HUD and the panels.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — small synthesised sounds, WebAudio only.
- `game/src/shots.js` — the staged screenshot scenes, played forward by an autopilot under the real rules.
- `game/src/main.js` — boot and the game loop.
- `game/src/random.js` — the seeded random number generator.
- `screenshots/` — four real renders of the game's own code: the title, a day of gathering, a night at the campfire, and the dawn of the third day.

---

<sub>Entered on [make.fun](https://make.fun/?ref=xhekm2zm&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
