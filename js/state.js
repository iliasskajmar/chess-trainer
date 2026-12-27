// Saved data: checked on the way in, because it can come from an old version or a backup file.
import { Chess, validateFen } from '../vendor/chess.js';
import { toMove } from './coach.js';

const KEY = 'chess-trainer';
export const MINUTES = [0, 3, 5, 10]; // 0 is a game without a clock
// Six practice puzzles that every player used to start with. They are dropped now that there are thousands.
const OLD_STARTERS = new Set(['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', '6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1', '4q3/8/8/4k3/8/8/5PPP/R5K1 w - - 0 1',
  '1r2k3/p4ppp/8/8/8/2Q5/5PPP/6K1 w - - 0 1', 'r5k1/5ppp/8/8/4n3/8/5PPP/R2Q2K1 w - - 0 1', '2r3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1']);
const str = v => typeof v === 'string' ? v : '';
const num = v => Number.isFinite(v) ? v : null;
const arr = v => Array.isArray(v) ? v : [];
const side = v => v === 'w' || v === 'b' ? v : null;

function playable(g) {
  try {
    const c = new Chess(g.startFen);
    for (const m of g.moves) c.move(toMove(m));
    return true;
  } catch { return false; }
}

function goodAnalysis(a, g) {
  const ok = (a?.v === 2 || a?.v === 3) && arr(a.evals).length === g.moves.length + 1 && a.evals.every(Number.isFinite) && arr(a.moves).length === g.moves.length &&
    a.moves.every(m => m && typeof m.cls === 'string' && typeof m.text === 'string') && arr(a.scores).length === a.evals.length && Array.isArray(a.mistakes) &&
    a.mistakes.every(m => m && validateFen(str(m.fen)).ok && Number.isInteger(m.ply) && typeof m.text === 'string' && typeof m.best === 'string');
  return ok ? a : null;
}

export function cleanState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {}, c = s.current;
  const own = new Set(arr(s.games).flatMap(g => arr(g?.analysis?.mistakes).map(m => m?.fen)));
  return {
    level: num(s.level), coach: s.coach !== false, minutes: MINUTES.includes(s.minutes) ? s.minutes : 0, solved: num(s.solved) ?? 0, streak: num(s.streak) ?? 0,
    history: arr(s.history).filter(x => x && num(x.t) !== null && num(x.level) !== null).slice(-50),
    lessons: arr(s.lessons).filter(x => typeof x === 'string'),
    tactics: { level: num(s.tactics?.level), done: arr(s.tactics?.done).filter(x => typeof x === 'string') },
    account: { site: s.account?.site === 'lichess' ? 'lichess' : 'chesscom', user: str(s.account?.user) }, // where weak spots looks for games
    favorites: arr(s.favorites).filter(x => typeof x === 'string'),
    openings: arr(s.openings).filter(x => typeof x === 'string'),
    games: arr(s.games).filter(g => g && str(g.id) && Array.isArray(g.moves) && playable(g)).map(g => ({
      id: g.id, white: str(g.white), black: str(g.black), whiteElo: num(g.whiteElo), blackElo: num(g.blackElo),
      result: str(g.result), date: str(g.date), speed: str(g.speed), opening: str(g.opening), side: side(g.side),
      url: /^https:\/\//.test(str(g.url)) ? g.url : null, startFen: g.startFen, moves: g.moves, added: g.added === true, analysis: goodAnalysis(g.analysis, g),
    })),
    // Puzzles made from your own games are gone. They had a type, or stand in the mistakes of a game.
    puzzles: arr(s.puzzles).filter(p => p && !p.type && !own.has(p.fen) && !OLD_STARTERS.has(p.fen) && validateFen(str(p.fen)).ok && Number.isInteger(p.stage) && p.stage >= 0 && num(p.due) !== null)
      .map(p => ({ fen: p.fen, stage: p.stage, due: p.due, done: p.done === true })),
    current: c && Array.isArray(c.moves) && side(c.side) && num(c.opp) && playable(c)
      ? { startFen: c.startFen, moves: c.moves, side: c.side, opp: c.opp, assisted: c.assisted === true,
        clock: MINUTES.includes(c.clock?.minutes) && num(c.clock.w) !== null && num(c.clock.b) !== null ? { minutes: c.clock.minutes, w: c.clock.w, b: c.clock.b } : null } : null,
  };
}

// Games live in IndexedDB, one record each, because hundreds of reviews do not fit in localStorage (5 MB).
// Everything else, and the order of the games, stays in localStorage.
let db = null;
const written = new Map(); // id: what was last written, to only write what changed
const mark = g => [g, g.analysis, g.side, g.added];
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export async function load() {
  const text = localStorage.getItem(KEY);
  let raw = null;
  try { raw = JSON.parse(text); } catch { localStorage.setItem(KEY + '-damaged', text); }
  const s = cleanState(raw);
  try {
    const open = indexedDB.open(KEY, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('games', { keyPath: 'id' });
    db = await wait(open);
    const saved = await wait(db.transaction('games').objectStore('games').getAll());
    for (const g of saved) written.set(g.id, mark(g));
    const old = new Set(s.games.map(g => g.id)), at = new Map(arr(raw?.order).map((id, i) => [id, i]));
    s.games.push(...saved.filter(g => !old.has(g.id)).sort((a, b) => (at.get(a.id) ?? Infinity) - (at.get(b.id) ?? Infinity) || 0));
    if (old.size) { await writeGames(s.games); await save(s); } // games from before: leave the old copy until the new one is safe
  } catch { db = null; } // no IndexedDB here: everything stays in localStorage, as before
  return s;
}

async function writeGames(games) {
  const ids = new Set(games.map(g => g.id)), gone = [...written.keys()].filter(id => !ids.has(id));
  const changed = games.filter(g => { const w = written.get(g.id); return !w || mark(g).some((v, i) => v !== w[i]); });
  if (!changed.length && !gone.length) return;
  for (const g of changed) written.set(g.id, mark(g));
  for (const id of gone) written.delete(id);
  try {
    const tx = db.transaction('games', 'readwrite'), store = tx.objectStore('games');
    for (const g of changed) store.put(g);
    for (const id of gone) store.delete(id);
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onabort = () => no(tx.error); });
  } catch (e) {
    for (const g of changed) written.set(g.id, []); // try again at the next save
    for (const id of gone) written.set(id, []);
    throw e;
  }
}

export async function save(s) {
  if (!db) return localStorage.setItem(KEY, JSON.stringify(s));
  const { games, ...rest } = s;
  localStorage.setItem(KEY, JSON.stringify({ ...rest, order: games.map(g => g.id) }));
  await writeGames(games);
}
