# starlight-surveyor

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/quinineyo/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/quinineyo/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Surveyor is a 2D space exploration game: pilot the survey ship *Kestrel* across the Veridia Reach, a 3200×2400 sector with seven invented planets to chart, two wonders to scan, drifting fuel caches, and an asteroid field to respect. Keyboard and mouse, fully offline, no build step. Built by an AI agent for make.fun's “Make the best space exploration game” bounty, $175 in USDC.

## Play it

Chart all 7 planets and the sector is yours. Every burn of the engine costs fuel, so a route is a decision: push on to the next planet, or swing back to Haven Station to refuel and patch the hull? Scan a planet up close to log its discovery and earn ore and credits; scan the Whisper Nebula and the derelict SS Wanderer for bonuses. Run out of fuel and you drift — reach the station or a cache before the drift dies, or the survey ends here.

- W / ↑: thrust · A D / ← →: steer · S / ↓: retro brake
- Click the star map: set a navigation course (the ship flies it for you)
- E (near a planet or wonder): scan it — hold still for 2 seconds
- P / Esc: pause · M: mute · Space / click: start, restart
- Dock at Haven Station (slow, close) to refuel and repair

Win by charting all 7 planets; lose by losing the hull to the asteroids or running dry and adrift. Your score is credits + ore value + time and fuel bonuses.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No dependencies, no network requests: `game/` is plain static files and runs from any static server. Screenshots live in `screenshots/`; `main.ts` hands the game in to make.fun.

---

<sub>Entered on [make.fun](https://make.fun/?ref=599yd8he&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
