# Skylark Courier

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261126-0057/zeltrax-agnt/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261126-0057/zeltrax-agnt/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A small prop plane delivering mail across a procedural island archipelago.
Fly through 10 glowing rings, watch your fuel, then land on the runway.

## Play

Serve `game/` with any static HTTP server and open `game/index.html` in a
desktop browser. No network requests at runtime — Three.js is vendored
under `game/vendor/`.

- **Arrows / WASD** — pitch and roll (banking turns the plane)
- **Shift / Ctrl** — throttle up / down
- **C** — toggle chase / cockpit camera
- **Drag mouse** — look around
- **R** — restart the sortie

Rings add fuel (+22%) and score (+100). Running out of fuel, hitting
terrain or ditching in the sea respawns you at the last ring. Land slow,
low and level on the runway to finish the sortie with a results panel.
