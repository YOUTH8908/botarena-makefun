// Duel log export and import: a full duel as JSON. Importing a log re-runs the
// engine from its seed and bots and verifies the hash, so a shared log is proof.
import { runDuel, hashDuelLog } from './engine.js';
import { botById } from './bots.js';

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

export function importDuelLogJson(text) {
  const parsed = JSON.parse(text);
  if (parsed.game !== 'botarena' || !Number.isInteger(parsed.seed)) {
    throw new Error('Not a BotArena duel log.');
  }
  const rerun = runDuel(botById(parsed.botX), botById(parsed.botY), parsed.seed);
  return { log: rerun, hashMatches: rerun.hash === parsed.hash && hashDuelLog(parsed) === parsed.hash };
}

export function downloadDuelLog(log) {
  const blob = new Blob([exportDuelLogJson(log)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `botarena-seed-${log.seed}-${log.hash}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}
