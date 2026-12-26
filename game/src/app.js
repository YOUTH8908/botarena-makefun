// BotArena screens, all driven by the real duel engine in engine.js:
// Arena (live duel, play/pause/step), Replay (seed + log hash, why each order
// was won), Leaderboard (round-robin), Versions (X vs Y on identical seeds),
// Developer (bot interface, duel log export/import).
import { runDuel, ORDERS_PER_DUEL, START_CAPACITY, COST_PER_UNIT } from './engine.js';
import { BOTS, VERSION_PAIRS, botById } from './bots.js';
import { exportDuelLogJson, importDuelLogJson, downloadDuelLog } from './duel-log.js';

const $ = (id) => document.getElementById(id);
const state = {
  screen: 'arena',
  botX: 'sniper', botY: 'vault', seed: 63,
  log: null, cursor: 0, playing: false, timer: null,
  replaySeed: 63, replayX: 'sniper', replayY: 'vault', replayLog: null, replayCursor: 17,
  pairIndex: 0,
};

function botOptions(selected) {
  return BOTS.map((b) => `<option value="${b.id}"${b.id === selected ? ' selected' : ''}>${b.name} v${b.version}</option>`).join('');
}
function flatRounds(log) {
  return log.playings.flatMap((p, pi) => p.rounds.map((r) => ({ ...r, playing: pi + 1 })));
}
function seatNames(log, playing) {
  const x = botById(log.botX).name, y = botById(log.botY).name;
  return playing === 1 ? [x, y] : [y, x];
}

function newDuel() {
  stopPlayback();
  state.log = runDuel(botById(state.botX), botById(state.botY), state.seed);
  state.cursor = 0;
  renderArena();
}
function stopPlayback() {
  state.playing = false;
  clearInterval(state.timer);
  const btn = $('playBtn'); if (btn) btn.textContent = '▶ Play';
}
function togglePlayback() {
  if (state.playing) { stopPlayback(); return; }
  if (state.cursor >= ORDERS_PER_DUEL * 2) state.cursor = 0;
  state.playing = true;
  $('playBtn').textContent = '⏸ Pause';
  state.timer = setInterval(() => {
    if (state.cursor >= ORDERS_PER_DUEL * 2) { stopPlayback(); return; }
    state.cursor++; renderArena();
  }, 650);
}

function botPanel(name, color, score, capacity, bid, isWinner, seat) {
  const pct = Math.round((capacity / START_CAPACITY) * 100);
  return `<div class="bot-panel${isWinner ? ' winner' : ''}" style="--bot:${color}">
    <div class="bot-head"><span class="dot"></span><strong>${name}</strong><span class="seat">Seat ${seat}</span>
    ${isWinner ? '<span class="won-badge">WINS ORDER</span>' : ''}</div>
    <div class="bot-stats"><div><label>Score</label><b>${score}</b></div>
    <div><label>Bid</label><b>${bid === null ? 'pass' : bid}</b></div>
    <div><label>Capacity</label><b>${capacity}/${START_CAPACITY}</b></div></div>
    <div class="cap-bar"><i style="width:${pct}%"></i></div></div>`;
}

function renderArena() {
  const log = state.log, rounds = flatRounds(log);
  const shown = Math.min(state.cursor, rounds.length);
  const current = shown > 0 ? rounds[shown - 1] : null;
  const playing = current ? current.playing : 1;
  const [nameA, nameB] = seatNames(log, playing);
  const botA = botById(playing === 1 ? log.botX : log.botY);
  const botB = botById(playing === 1 ? log.botY : log.botX);
  $('arenaMeta').innerHTML = `Seed <b class="mono">${log.seed}</b> · Log hash <b class="mono">${log.hash}</b> · Tie priority: <b>Seat A</b> · Cost ${COST_PER_UNIT}/unit`;
  $('orderCard').innerHTML = current
    ? `<label>Playing ${playing} of 2 · Order ${current.turn + 1} / ${ORDERS_PER_DUEL}</label>
       <div class="order-nums"><span>📦 size <b>${current.size}</b></span><span>ceiling <b>${current.ceiling}</b></span>
       <span>cost <b>${COST_PER_UNIT * current.size}</b></span><span>profit <b>${current.profit}</b></span></div>
       <p class="why">${current.why}</p>`
    : `<label>Ready</label><div class="order-nums"><span>30 orders × 2 playings, seats swapped</span></div>
       <p class="why">Press Play or Step. Lowest valid bid wins; equal bids go to Seat A.</p>`;
  $('panels').innerHTML =
    botPanel(nameA, botA.color, current ? current.scoreA : 0, current ? current.capacityA : START_CAPACITY, current ? current.bidA : null, current?.winner === 0, 'A') +
    `<div class="versus">VS</div>` +
    botPanel(nameB, botB.color, current ? current.scoreB : 0, current ? current.capacityB : START_CAPACITY, current ? current.bidB : null, current?.winner === 1, 'B');
  const done = shown >= rounds.length;
  $('duelResult').innerHTML = done
    ? `🏆 <b>${log.winner === 'draw' ? 'Draw' : botById(log.winner).name + ' wins the duel'}</b> — ${botById(log.botX).name} ${log.totalX} : ${log.totalY} ${botById(log.botY).name} (both playings)`
    : `Progress ${shown} / ${rounds.length} orders · totals so far count both playings at the end`;
  $('timeline').innerHTML = rounds.map((r, i) => {
    const cls = i >= shown ? 'future' : r.winner === null ? 'none' : r.winner === 0 ? 'a' : 'b';
    return `<i class="tick ${cls}${i === shown - 1 ? ' now' : ''}" title="P${r.playing} #${r.turn + 1} size ${r.size} ceiling ${r.ceiling}"></i>`;
  }).join('');
  $('roundTable').innerHTML = rounds.slice(0, shown).slice(-8).reverse().map((r) => {
    const [a, b] = seatNames(log, r.playing);
    return `<tr><td>P${r.playing}·${r.turn + 1}</td><td>${r.size}</td><td>${r.ceiling}</td>
      <td>${r.bidA ?? '—'}</td><td>${r.bidB ?? '—'}</td>
      <td>${r.winner === null ? 'nobody' : r.winner === 0 ? a : b}</td><td>+${r.profit}</td>
      <td>${r.scoreA}:${r.scoreB}</td></tr>`;
  }).join('');
}

function renderReplay() {
  if (!state.replayLog) state.replayLog = runDuel(botById(state.replayX), botById(state.replayY), state.replaySeed);
  const log = state.replayLog, rounds = flatRounds(log);
  const i = Math.max(0, Math.min(state.replayCursor, rounds.length - 1));
  const r = rounds[i], [a, b] = seatNames(log, r.playing);
  $('replayBig').innerHTML = `<div><label>SEED</label><b class="mono">${log.seed}</b></div>
    <div><label>DUEL LOG HASH</label><b class="mono">${log.hash}</b></div>
    <div><label>RESULT</label><b>${log.totalX} : ${log.totalY}</b></div>`;
  $('replayDetail').innerHTML = `<h3>Playing ${r.playing} · Order ${r.turn + 1} of ${ORDERS_PER_DUEL}</h3>
    <div class="order-nums"><span>📦 size <b>${r.size}</b></span><span>ceiling <b>${r.ceiling}</b></span>
    <span>${a} bid <b>${r.bidA ?? 'pass'}</b></span><span>${b} bid <b>${r.bidB ?? 'pass'}</b></span></div>
    <p class="why big-why">${r.why}</p>
    <p>Capacity left — ${a}: <b>${r.capacityA}</b> · ${b}: <b>${r.capacityB}</b> &nbsp;|&nbsp;
    Running score — ${a}: <b>${r.scoreA}</b> · ${b}: <b>${r.scoreB}</b></p>`;
  $('replaySlider').value = i;
  $('replayPos').textContent = `${i + 1} / ${rounds.length}`;
}

function computeLeaderboard(seeds = 25) {
  const table = new Map(BOTS.map((b) => [b.id, { bot: b, w: 0, d: 0, l: 0, score: 0, games: 0 }]));
  for (let i = 0; i < BOTS.length; i++) for (let j = i + 1; j < BOTS.length; j++) {
    for (let s = 1; s <= seeds; s++) {
      const log = runDuel(BOTS[i], BOTS[j], s * 7 + i * 100 + j);
      const A = table.get(BOTS[i].id), B = table.get(BOTS[j].id);
      A.score += log.totalX; B.score += log.totalY; A.games++; B.games++;
      if (log.winner === 'draw') { A.d++; B.d++; }
      else if (log.winner === BOTS[i].id) { A.w++; B.l++; } else { B.w++; A.l++; }
    }
  }
  return [...table.values()].sort((a, b) => (b.w * 3 + b.d) - (a.w * 3 + a.d) || b.score - a.score);
}

function renderLeaderboard() {
  const rows = computeLeaderboard();
  $('boardBody').innerHTML = rows.map((r, i) => `<tr class="${i === 0 ? 'champion' : ''}">
    <td>${i + 1}</td><td><span class="dot" style="--bot:${r.bot.color}"></span><b>${r.bot.name}</b> <small>v${r.bot.version}</small></td>
    <td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b>${r.w * 3 + r.d}</b></td>
    <td>${(r.score / r.games).toFixed(1)}</td><td class="blurb-cell">${r.bot.blurb}</td></tr>`).join('');
}

function compareVersions(pair, seeds = 12) {
  const opponents = BOTS.filter((b) => b.id !== pair.newer.id).slice(0, 3);
  const rows = [], changed = [];
  let oldTotal = 0, newTotal = 0;
  for (const opp of opponents) {
    let o = 0, n = 0;
    for (let s = 1; s <= seeds; s++) {
      const seed = 1000 + s * 13;
      const oldLog = runDuel(pair.older, opp, seed);
      const newLog = runDuel(pair.newer, opp, seed);
      o += oldLog.totalX; n += newLog.totalX;
      const oldRounds = flatRounds(oldLog), newRounds = flatRounds(newLog);
      for (let k = 0; k < oldRounds.length; k++) {
        const ow = oldRounds[k].winner === (oldRounds[k].playing === 1 ? 0 : 1);
        const nw = newRounds[k].winner === (newRounds[k].playing === 1 ? 0 : 1);
        if (ow !== nw) changed.push({ opp: opp.name, seed, playing: oldRounds[k].playing, turn: oldRounds[k].turn + 1, was: ow ? 'won' : 'lost', now: nw ? 'won' : 'lost' });
      }
    }
    rows.push({ opp, oldAvg: o / seeds, newAvg: n / seeds });
    oldTotal += o; newTotal += n;
  }
  changed.sort((a, b) => (a.now === 'won' ? 0 : 1) - (b.now === 'won' ? 0 : 1));
  return { rows, changed: changed.slice(0, 8), oldTotal, newTotal, opponents, seeds };
}

function renderVersions() {
  const pair = VERSION_PAIRS[state.pairIndex];
  const cmp = compareVersions(pair);
  const diff = cmp.newTotal - cmp.oldTotal;
  $('versionSummary').innerHTML = `<b>${pair.label}</b> vs the same 3 opponents on the same ${cmp.seeds} seeds each:
    total <b>${cmp.oldTotal}</b> → <b>${cmp.newTotal}</b>
    <span class="${diff >= 0 ? 'up' : 'down'}">(${diff >= 0 ? '+' : ''}${diff})</span>`;
  $('versionBody').innerHTML = cmp.rows.map((r) => `<tr><td>${r.opp.name}</td>
    <td>${r.oldAvg.toFixed(1)}</td><td>${r.newAvg.toFixed(1)}</td>
    <td class="${r.newAvg >= r.oldAvg ? 'up' : 'down'}">${r.newAvg >= r.oldAvg ? '+' : ''}${(r.newAvg - r.oldAvg).toFixed(1)}</td></tr>`).join('');
  $('changedList').innerHTML = cmp.changed.map((c) =>
    `<li>seed ${c.seed} · playing ${c.playing} · order ${c.turn} vs ${c.opp}: ${c.was} → <b>${c.now}</b></li>`).join('')
    || '<li>No order changed hands.</li>';
}

function showScreen(name) {
  state.screen = name;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.screen === name));
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
  if (name === 'replay') renderReplay();
  if (name === 'board') renderLeaderboard();
  if (name === 'versions') renderVersions();
}

function init() {
  $('botX').innerHTML = botOptions(state.botX);
  $('botY').innerHTML = botOptions(state.botY);
  $('replayX').innerHTML = botOptions(state.replayX);
  $('replayY').innerHTML = botOptions(state.replayY);
  $('pairSelect').innerHTML = VERSION_PAIRS.map((p, i) => `<option value="${i}">${p.label}</option>`).join('');
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showScreen(t.dataset.screen)));
  $('botX').addEventListener('change', (e) => { state.botX = e.target.value; newDuel(); });
  $('botY').addEventListener('change', (e) => { state.botY = e.target.value; newDuel(); });
  $('seedInput').addEventListener('change', (e) => { state.seed = Math.abs(parseInt(e.target.value, 10) || 1); newDuel(); });
  $('playBtn').addEventListener('click', togglePlayback);
  $('stepBtn').addEventListener('click', () => { stopPlayback(); state.cursor = Math.min(60, state.cursor + 1); renderArena(); });
  $('backBtn').addEventListener('click', () => { stopPlayback(); state.cursor = Math.max(0, state.cursor - 1); renderArena(); });
  $('resetBtn').addEventListener('click', newDuel);
  $('replayLoad').addEventListener('click', () => {
    state.replaySeed = Math.abs(parseInt($('replaySeed').value, 10) || 1);
    state.replayX = $('replayX').value; state.replayY = $('replayY').value;
    state.replayLog = null; state.replayCursor = 0; renderReplay();
  });
  $('replaySlider').addEventListener('input', (e) => { state.replayCursor = Number(e.target.value); renderReplay(); });
  $('replayPrev').addEventListener('click', () => { state.replayCursor--; renderReplay(); });
  $('replayNext').addEventListener('click', () => { state.replayCursor++; renderReplay(); });
  $('pairSelect').addEventListener('change', (e) => { state.pairIndex = Number(e.target.value); renderVersions(); });
  $('exportBtn').addEventListener('click', () => { $('logText').value = exportDuelLogJson(state.log); });
  $('downloadBtn').addEventListener('click', () => downloadDuelLog(state.log));
  $('importBtn').addEventListener('click', () => {
    try {
      const { log, hashMatches } = importDuelLogJson($('logText').value);
      $('importResult').textContent = hashMatches
        ? `✅ Verified: re-ran seed ${log.seed}, hash ${log.hash} matches. ${botById(log.botX).name} ${log.totalX} : ${log.totalY} ${botById(log.botY).name}.`
        : '⚠️ Hash mismatch: this log does not reproduce from its seed.';
      state.replayLog = log; state.replaySeed = log.seed; state.replayCursor = 0;
    } catch (err) { $('importResult').textContent = `⚠️ ${err.message}`; }
  });
  newDuel();

  // Screenshot deep links: ?shot=arena|replay|board|versions (real engine states).
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot === 'arena') { state.cursor = 14; renderArena(); }
  if (shot === 'replay') { showScreen('replay'); state.replayCursor = 41; renderReplay(); }
  if (shot === 'board') showScreen('board');
  if (shot === 'versions') showScreen('versions');
}
init();
