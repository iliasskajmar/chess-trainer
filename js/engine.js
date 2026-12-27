// Talks UCI to Stockfish. `port` is a Worker, or anything with postMessage and onmessage.
import { winPct } from './coach.js';

export function createEngine(port) {
  let onLine = () => {}, fail = () => {}, dead = null, tail = Promise.resolve();
  port.onmessage = e => onLine(e.data);
  port.onerror = () => { dead = new Error('The chess engine could not start. Reload the page to try again.'); fail(dead); };
  port.postMessage('uci');

  function search({ startFen, moves = [], options = {}, go, signal }) {
    const job = tail.then(() => new Promise((resolve, reject) => {
      if (dead) throw dead;
      signal?.throwIfAborted();
      fail = reject;
      const lines = [], stop = () => port.postMessage('stop');
      signal?.addEventListener('abort', stop);
      onLine = text => {
        const m = /multipv (\d+) score (cp|mate) (-?\d+)(?! (?:upper|lower)bound).*? pv (.+)/.exec(text);
        if (m) lines[m[1] - 1] = { score: { [m[2]]: +m[3] }, pv: m[4].trim().split(' ') };
        else if (/score (cp|mate) 0$/.test(text.trim())) lines[0] = { score: / mate 0/.test(text) ? { mate: 0 } : { cp: 0 }, pv: [] };
        else if (text.startsWith('bestmove')) {
          onLine = () => {};
          signal?.removeEventListener('abort', stop);
          signal?.aborted ? reject(signal.reason) : resolve({ best: text.split(' ')[1], lines: lines.filter(Boolean) });
        }
      };
      const all = { MultiPV: 1, UCI_LimitStrength: false, ...options };
      for (const [k, v] of Object.entries(all)) port.postMessage(`setoption name ${k} value ${v}`);
      port.postMessage(`position fen ${startFen}${moves.length ? ' moves ' + moves.join(' ') : ''}`);
      port.postMessage(`go ${go}`);
    }));
    tail = job.catch(() => {});
    return job;
  }

  return {
    // The best line; with multipv 2 it also carries the second best as .alt.
    async analyse(fen, signal, multipv = 1, go = 'depth 14') {
      const { lines } = await search({ startFen: fen, go, signal, options: { MultiPV: multipv } });
      if (!lines[0]) throw new Error('The chess engine gave no answer for this position.');
      return { ...lines[0], alt: lines[1] };
    },
    // The four best moves, best first.
    async choices(fen, signal) {
      const { lines } = await search({ startFen: fen, go: 'depth 14 movetime 1200', signal, options: { MultiPV: 4 } });
      if (!lines[0]) throw new Error('The chess engine gave no answer for this position.');
      return lines;
    },
    async opponentMove({ startFen, moves, opp, signal }) {
      if (opp >= 1320)
        return (await search({ startFen, moves, go: 'movetime 300', signal, options: { UCI_LimitStrength: true, UCI_Elo: Math.min(opp, 3190) } })).best;
      const { best, lines } = await search({ startFen, moves, go: 'depth 8', signal, options: { MultiPV: 40 } });
      return pickMove(lines, opp) ?? best;
    },
  };
}

// Analyses many positions with several engines at once. `engines` lists functions fen => Promise.
// Neighbouring positions stay on one engine, `run` at a time and the last one first, because it remembers what it just looked at.
export async function analyseAll(fens, engines, onDone = () => {}, run = 8) {
  const lines = [];
  let next = 0, done = 0;
  const one = async (engine, i) => { lines[i] = await engine(fens[i]); onDone(++done); };
  await Promise.all(engines.map(async (engine, k) => {
    try {
      while (next < fens.length) {
        const from = next;
        next += run;
        for (let i = Math.min(from + run, fens.length) - 1; i >= from; i--) await one(engine, i);
      }
    } catch (e) { if (k === 0 || e.name === 'AbortError') throw e; } // a helper that fails leaves its work to the first engine
  }));
  for (let i = 0; i < fens.length; i++) if (!lines[i]) await one(engines[0], i);
  return lines;
}

// Below Stockfish's weakest setting: mostly sensible moves, plus blunders that get likelier at lower levels.
export function pickMove(lines, opp, rand = Math.random) {
  if (rand() < 0.04 + (1320 - opp) / 2000) return lines[Math.floor(rand() * lines.length)].pv[0];
  const top = winPct(lines[0].score);
  const weights = lines.map(l => Math.exp((winPct(l.score) - top) / 4));
  let r = rand() * weights.reduce((a, b) => a + b, 0);
  return lines.find((l, i) => (r -= weights[i]) <= 0)?.pv[0];
}
