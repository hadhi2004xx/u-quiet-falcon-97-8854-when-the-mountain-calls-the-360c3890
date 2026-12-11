# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/hadhi2004xx/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/hadhi2004xx/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original browser ASCII roguelike. One @ adventurer crosses a seeded mountain pass of nine connected regions on keyboard turns. Each seed sets exactly one quest (recover a relic, break a curse, or drive out a beast) with a true clue. Gear found in the pass gates its hazards, and the pack holds four pieces, so swaps are decisions. Every ordinary foe telegraphs its intent (charge lines, shot lines, flanks, channels, swaps, splits) and a forecast panel shows the real numbers behind guard, shove, dash, strike, throw and scroll, so each encounter is a tactical choice. After the objective, the pass changes behind you: avalanche rubble, cracked ice, storm-shortened sight and fresh foes hunt the return. Death is permanent and the run reports its outcome.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. No network, no dependencies, no build step. Add `?seed=ash-bell-42` for a specific mountain.

Controls: WASD / arrows / vi-keys to move (bump to strike), G guard, V shove, Shift+direction dash, F throw stone, Q potion, R storm scroll, E eat, . wait, H help, N new seed. Mouse: click an adjacent tile to move, click yourself to guard; on-screen buttons mirror the keys.

## Structure

- `game/src/data.js` tables: regions, terrain, gear, foes, quests
- `game/src/rng.js` seeded randomness and replay fingerprint
- `game/src/world.js` nine-region pass generation, field of view, reachability
- `game/src/engine.js` turn rules: intents, forecast, hazards, return change, outcomes
- `game/src/render.js` canvas ASCII map, HUD, forecast panel, screens
- `game/src/shots.js` deterministic screenshot states
- `game/src/main.js` browser input and screens
- `main.ts` hand-in program: copies game/ and screenshots/, writes dossier.json
- `tests/playtest.mjs` playtest battery (movement, combat, gear gating, death, win, replay)

```sh
node tests/playtest.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Credits: all ASCII art and code drawn by the maker for this entry; no external asset packs, no libraries. MIT licensed. Screenshots are real renders of the game code, captured with `shots.mjs` from the deterministic states in `game/src/shots.js`.
