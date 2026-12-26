// BotArena duel engine: sealed-bid delivery orders, exactly as the brief states.
// 30 orders (size 1-5, ceiling 8-28), each bot starts each playing with 24 capacity,
// cost is 3 points per capacity unit, a bid is valid only above cost and at or below
// the ceiling with capacity to spare, the lowest valid bid wins and earns bid - cost,
// equal bids go to seat A (fixed priority, shown in the UI), and every order sequence
// is played twice with the seats swapped. Same seed + same bots = same duel log.
export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_PRIORITY_SEAT = 'A';

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export function ordersFromSeed(seed) {
  const random = makeSeededRandom(seed * 2654435761);
  return Array.from({ length: ORDERS_PER_DUEL }, (_, index) => ({
    index,
    size: 1 + Math.floor(random() * 5),
    ceiling: 8 + Math.floor(random() * 21),
  }));
}

export function isValidBid(bid, order, capacityLeft) {
  return Number.isInteger(bid)
    && bid > COST_PER_UNIT * order.size
    && bid <= order.ceiling
    && capacityLeft >= order.size;
}

function playOneSequence(orders, seatA, seatB, seed, playing) {
  const seats = [
    { bot: seatA, capacity: START_CAPACITY, score: 0 },
    { bot: seatB, capacity: START_CAPACITY, score: 0 },
  ];
  const rounds = orders.map((order, turn) => {
    const bids = seats.map((seat, seatIndex) => {
      const view = {
        order, turn, ordersLeft: ORDERS_PER_DUEL - turn,
        capacityLeft: seat.capacity, score: seat.score,
        opponentCapacityLeft: seats[1 - seatIndex].capacity,
        opponentScore: seats[1 - seatIndex].score,
        cost: COST_PER_UNIT * order.size, seed, playing,
      };
      const bid = seat.bot.bid(view);
      return isValidBid(bid, order, seat.capacity) ? bid : null;
    });
    let winner = null;
    if (bids[0] !== null && bids[1] !== null) winner = bids[0] <= bids[1] ? 0 : 1;
    else if (bids[0] !== null) winner = 0;
    else if (bids[1] !== null) winner = 1;
    let profit = 0;
    if (winner !== null) {
      profit = bids[winner] - COST_PER_UNIT * order.size;
      seats[winner].capacity -= order.size;
      seats[winner].score += profit;
    }
    return {
      turn, size: order.size, ceiling: order.ceiling,
      bidA: bids[0], bidB: bids[1], winner, profit,
      capacityA: seats[0].capacity, capacityB: seats[1].capacity,
      scoreA: seats[0].score, scoreB: seats[1].score,
      why: explainRound(order, bids, winner),
    };
  });
  return { rounds, scoreA: seats[0].score, scoreB: seats[1].score };
}

export function explainRound(order, bids, winner) {
  const cost = COST_PER_UNIT * order.size;
  if (winner === null) return `No valid bid (cost ${cost}, ceiling ${order.ceiling}) — order unfilled.`;
  const name = winner === 0 ? 'Seat A' : 'Seat B';
  if (bids[0] !== null && bids[0] === bids[1]) return `Equal bids ${bids[0]} — seat A priority wins for ${name}.`;
  const other = bids[1 - winner];
  if (other === null) return `Only ${name} bid validly (${bids[winner]} > cost ${cost}).`;
  return `${name} bid lower (${bids[winner]} < ${other}) and earns ${bids[winner] - cost}.`;
}

// A duel: the same 30 orders played twice, seats swapped in the second playing.
// Bot X sits in seat A first, then seat B. Totals decide; equal totals draw.
export function runDuel(botX, botY, seed) {
  const orders = ordersFromSeed(seed);
  const first = playOneSequence(orders, botX, botY, seed, 1);
  const second = playOneSequence(orders, botY, botX, seed, 2);
  const totalX = first.scoreA + second.scoreB;
  const totalY = first.scoreB + second.scoreA;
  const log = {
    game: 'botarena', version: 1, seed,
    botX: botX.id, botY: botY.id, tiePriority: TIE_PRIORITY_SEAT,
    orders, playings: [first, second], totalX, totalY,
    winner: totalX === totalY ? 'draw' : totalX > totalY ? botX.id : botY.id,
  };
  log.hash = hashDuelLog(log);
  return log;
}

export function hashDuelLog(log) {
  const text = JSON.stringify({ ...log, hash: undefined });
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ text.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).slice(0, 12);
}
