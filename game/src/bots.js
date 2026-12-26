// The bot interface: a bot is { id, name, version, blurb, bid(view) } where bid
// receives only the visible state (order size, ceiling, own capacity, scores,
// orders left) and returns an integer bid or null to pass. Deterministic only.
import { COST_PER_UNIT, makeSeededRandom } from './engine.js';

function clampBid(view, wanted) {
  const floor = view.cost + 1;
  if (view.capacityLeft < view.order.size || floor > view.order.ceiling) return null;
  return Math.max(floor, Math.min(view.order.ceiling, Math.round(wanted)));
}

export const BOTS = [
  {
    id: 'sprint', name: 'Sprint', version: '1.0', color: '#ffb454',
    blurb: 'Snaps up small orders at cost+2; bids 62% of ceiling on big ones.',
    bid: (view) => (view.order.size <= 2 ? clampBid(view, view.cost + 2) : clampBid(view, view.order.ceiling * 0.62)),
  },
  {
    id: 'marge', name: 'Marge', version: '1.0', color: '#7ee0a3',
    blurb: 'Bids for margin: 78% of the ceiling or passes on thin orders.',
    bid: (view) => (view.order.ceiling - view.cost < 4 ? null : clampBid(view, view.order.ceiling * 0.78)),
  },
  {
    id: 'taktik', name: 'Taktik', version: '2.1', color: '#6ec3ff',
    blurb: 'Bids 70% of ceiling, but only when profit per capacity unit clears a bar that drops as orders run out.',
    bid(view) {
      const bid = clampBid(view, view.order.ceiling * 0.7);
      if (bid === null) return null;
      const profitPerUnit = (bid - view.cost) / view.order.size;
      const bar = view.ordersLeft > 18 ? 2.6 : view.ordersLeft > 8 ? 1.8 : 0.5;
      return profitPerUnit >= bar ? bid : null;
    },
  },
  {
    id: 'zufall-fix', name: 'Zufall-fix', version: '1.0', color: '#e58fff',
    blurb: 'Seeded pseudo-random bids; same seed, same bids, every time.',
    bid(view) {
      const random = makeSeededRandom(view.seed * 97 + view.playing * 131 + view.turn * 17 + view.capacityLeft);
      return clampBid(view, view.cost + 1 + random() * (view.order.ceiling - view.cost - 1));
    },
  },
  {
    id: 'sniper', name: 'Sniper', version: '1.3', color: '#ff7a7a',
    blurb: 'Waits for fat ceilings, then undercuts hard.',
    bid: (view) => (view.order.ceiling - view.cost < 9 && view.ordersLeft > 6
      ? null : clampBid(view, view.cost + Math.max(1, (view.order.ceiling - view.cost) * 0.3))),
  },
  {
    id: 'vault', name: 'Vault', version: '0.9', color: '#ffe27a',
    blurb: 'Never bids below cost+4; banks capacity for the endgame.',
    bid(view) {
      if (view.order.ceiling < view.cost + 4) return null;
      return clampBid(view, view.ordersLeft <= 5 ? view.cost + 2 : view.cost + 4);
    },
  },
];

// Version pairs for the comparison screen: same bot, two releases.
export const VERSION_PAIRS = [
  { label: 'Taktik 1.0 → 2.1', older: { ...BOTS[2], id: 'taktik-1.0', version: '1.0', bid: (v) => clampBid(v, v.cost + (v.order.ceiling - v.cost) * 0.45) }, newer: BOTS[2] },
  { label: 'Marge 0.8 → 1.0', older: { ...BOTS[1], id: 'marge-0.8', version: '0.8', bid: (v) => clampBid(v, v.order.ceiling * 0.9) }, newer: BOTS[1] },
  { label: 'Sprint 0.5 → 1.0', older: { ...BOTS[0], id: 'sprint-0.5', version: '0.5', bid: (v) => clampBid(v, v.cost + 3) }, newer: BOTS[0] },
];

export function botById(id) {
  return BOTS.find((bot) => bot.id === id) ?? BOTS[0];
}
