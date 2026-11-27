# best-flight-game-20261126-0057
[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/silver-byte/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/silver-byte/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**Skyward Canyon — Ring Flight** is a coastal air rally in a single-prop plane. Depart Saltwater Runway, follow eight gates through a sandstone canyon, then recover at Juniper Strip. Clearing each gate adds four seconds; threading the center earns more points and a better grade. The turquoise hoop is your next gate, and the amber hoops mark the route beyond it.

![A takeoff roll at Saltwater Runway](screenshots/1-takeoff.jpg)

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

Then open http://localhost:8080 in desktop Chrome. You can also open `game/index.html` directly from disk. The game and its artwork are generated locally on Canvas, with no install or internet connection required.

### Optional 3D proof of concept

Add `?engine=3d` to use WebGL with the same controls, flight model, and HUD. Three.js r147 is vendored at [`game/vendor/three.min.js`](game/vendor/three.min.js) from [jsDelivr](https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js); the game loads it locally only when requested. If WebGL is unavailable, the game falls back to Canvas 2D.

- `?engine=3d&autopilot=1&seed=1` flies the full course using the original demo pilot. Press Enter or click to launch a manual flight instead.
- `?engine=3d&shot=chase3d&seed=1` freezes the demo just before Copper Narrows.
- `?engine=3d&shot=skim3d&seed=1` freezes a staged low bank near the east cliff.

<sub>Entered on [make.fun](https://make.fun/?ref=github&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
