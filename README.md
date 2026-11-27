# best-flight-game-20261126-0057
[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/silver-byte/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/silver-byte/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**Skyward Canyon — Ring Flight** is a coastal air rally in a single-prop plane. Depart Saltwater Runway, follow eight gates through a sandstone canyon, then recover at Juniper Strip. Clearing each gate adds four seconds; threading the center earns more points and a better grade. The turquoise hoop is your next gate, and the amber hoops mark the route beyond it.

![Chasing Copper Narrows in the 3D canyon](screenshots/1-chase.jpg)

| Control | Action |
| --- | --- |
| Enter or click | Start a flight |
| W / S | Increase / decrease throttle |
| ↑ / ↓ | Raise / lower the nose |
| A / D or ← / → | Bank and turn |
| Hold left mouse and move | Steer pitch and bank relative to the center reticle |
| C | Swap chase and instrument cockpit views |
| M | Toggle synthesized engine and gate sounds (off by default) |
| R | Start a fresh sortie |

Hold **W** until you reach **36 m/s**, then pitch up to lift off. Let go of the pitch and bank controls to return toward level flight. For recovery, line up with the runway, keep the wings level, and cross the gate below **24 m** at **30–49 m/s**, or touch down gently on the strip within that speed range.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome, or open `game/index.html` directly from disk. The default renderer uses WebGL with Three.js r147 [vendored locally](game/vendor/three.min.js), so no install or internet connection is required. Use `?engine=2d` for the original Canvas renderer; the game also falls back to it automatically if WebGL is unavailable. Both renderers share the flight model, controls, HUD, and cockpit instruments.

### Demo and screenshots

Use `?autopilot=1&seed=1` to watch a full sortie. Press Enter or click to take over with a fresh manual flight. Add `?light=dusk` to fly the 3D course at dusk.

The four 1280 × 720 screenshots use the deterministic stages in [`shots.json`](shots.json): [1-chase.jpg](screenshots/1-chase.jpg) at Copper Narrows, [2-canyon.jpg](screenshots/2-canyon.jpg) skimming the east cliff at dusk, [3-cockpit.jpg](screenshots/3-cockpit.jpg) approaching Split Mesa, and [4-finish.jpg](screenshots/4-finish.jpg) touching down at Juniper Strip.

<sub>Entered on [make.fun](https://make.fun/?ref=github&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
