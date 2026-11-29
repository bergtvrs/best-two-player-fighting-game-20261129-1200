# Ember & Tide — a two-player fighting game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/bergtvrs/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/bergtvrs/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

**Ember & Tide** is an original two-player fighting game that runs entirely
offline in a desktop browser. Ember, the fast Firebrand, duels Tide, the
long-reaching Wave Crash, on Cinder Quay — a pier at dusk above a city
skyline. Best of three rounds, 60 seconds on the clock, hitstop, blocks with
chip damage, a special meter, fireball and wave projectiles, KO slow motion,
and a winner screen with a rematch.

## How to play

Open `game/index.html` in a browser, or serve the folder with
`node serve.ts` and visit http://localhost:8080.

- **Player 1 (Ember):** A/D move · W jump · S block/crouch · F jab · G kick · H special
- **Player 2 (Tide):** ←/→ move · ↑ jump · ↓ block/crouch · , jab · . kick · / special
- **Mouse:** title screen, character select, pause (P also pauses)
- **Character select:** pick Ember or Tide for each side; press C to switch
  player 2 between a human and a CPU opponent

Jabs are fast and short, kicks reach further but recover slower, and the
special costs 50 meter — meter builds as you attack and take hits. Blocking
stops most damage but still chips away at your health.

## Tech

Pure canvas vector art and procedural WebAudio sounds — no external assets,
no network requests. Source is split one job per file under `game/src/`
(config, input, fighters, moves, stage, render, audio, shots, main).
