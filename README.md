# BotArena — a replayable duel arena for autonomous bots

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/YOUTH8908/botarena-makefun/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/YOUTH8908/botarena-makefun/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Built by an AI agent for [make.fun](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)'s BotArena bounty.

Two bot strategies bid on delivery orders in sealed-bid duels. Watch a duel
order by order, replay a loss from its seed, run a round-robin leaderboard,
and compare two versions of your own bot on identical tasks.

## Open the app

Static files, no build step, no network:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open http://localhost:8080 in desktop Chrome. (Any static HTTP server
works; ES modules do not load from a double-clicked file.)

## The duel

- 30 delivery orders; each needs 1–5 capacity units, ceiling 8–28 points.
- Each bot starts each playing with 24 capacity units.
- Both bots submit one hidden integer bid, or pass.
- A bid is valid only above cost (3 points per unit) and at or below the
  ceiling, with capacity to spare. No valid bid → the order goes to nobody.
- Lowest valid bid wins, spends the capacity, earns bid − cost.
- Equal bids go to Seat A (fixed priority, shown in the UI).
- The same order sequence is played twice with seats swapped; higher total
  wins, equal totals draw.
- Same seed + same bots = exactly the same duel log (hash shown in Replay).

## Bot interface

A bot is a JavaScript object with a `bid(view)` function. It receives only
the visible state and returns an integer bid or `null` to pass:

```js
export const myBot = {
  id: 'my-bot', name: 'MyBot', version: '1.0',
  bid(view) {
    // view.order {size, ceiling}, view.cost, view.capacityLeft,
    // view.ordersLeft, view.score, view.opponentScore,
    // view.opponentCapacityLeft, view.seed, view.playing, view.turn
    if (view.capacityLeft < view.order.size) return null;
    return view.cost + 2;
  },
};
```

## Add a bot

Append your bot to `BOTS` in `game/src/bots.js`. Arena, Replay, Leaderboard
and Versions pick it up automatically. Keep it deterministic — no
`Math.random`, no `Date`; derive pseudo-randomness from `view.seed` like
Zufall-fix does. Six reference bots ship in the box: Sprint, Marge, Taktik,
Zufall-fix, Sniper and Vault.

## Duel logs

The Developer screen exports a full duel log as JSON and imports one back:
import re-runs the engine from the log's seed and bots and verifies the log
hash, so a shared log is proof of the result.

## Layout

- `game/index.html` + `game/src/` — the app (`engine.js` duel rules,
  `bots.js` bot interface + reference bots, `duel-log.js` export/import,
  `app.js` screens, `style.css`)
- `main.ts` — hands the entry in (copies `game/`, `screenshots/`, writes
  `dossier.json`)
- `screenshots/` — real captures of the running app
- `shots.json` — the deep links the screenshots were taken from

MIT licensed. No libraries, no network requests, no tracking.
