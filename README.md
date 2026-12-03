# Duskfall Drift — Top-Down Circuit Racer

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Kivye/duskfall-drift-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Kivye/duskfall-drift-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original top-down circuit racer for the make.fun Best Racing Game bounty.
No real cars, tracks, music or names are copied.

## The game

- **3 circuits** — Ember Oval, Serpent Pass, Cinder Hairpin — each a closed
  Catmull-Rom loop with its own corner rhythm.
- **5 laps** against **5 rival drivers** (6 racers total), with live position,
  lap times and a best lap.
- **Layered systems:** driving + drift (SPACE, charges nitro and scores),
  nitro pickups on the racing line (SHIFT to boost), near-miss combos for
  skimming rivals (up to x5), and 3 credits lost to hard barrier hits.
- **HUD:** score centre-top, lap + position left, speed + nitro right,
  credits top-right corner. Finish and game-over screens show the final score.

## Controls

Arrows / WASD drive, SPACE drift, SHIFT nitro, M mute, R restart, 1/2/3 pick
a circuit, ENTER race. Mouse: click a track card on the title screen.

## Play it

```bash
node serve.ts   # then open http://localhost:8080
```

Screenshots are staged from the real simulation (`?shot=start|play|drift|finish`),
driven by the in-game autopilot — see `game/src/shots.js`.

## Hand in

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

License: MIT (see LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
