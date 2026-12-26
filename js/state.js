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
      url: /^https:\/\//.test(str(g.url)) ? g.url : null, startFen: g.startFen, moves: g.moves, analysis: goodAnalysis(g.analysis, g),
    })),
    puzzles: arr(s.puzzles).filter(p => p && !OLD_STARTERS.has(p.fen) && validateFen(str(p.fen)).ok && Number.isInteger(p.stage) && p.stage >= 0 && num(p.due) !== null)
      .map(p => ({ fen: p.fen, type: str(p.type), stage: p.stage, due: p.due, done: p.done === true })),
    current: c && Array.isArray(c.moves) && side(c.side) && num(c.opp) && playable(c)
      ? { startFen: c.startFen, moves: c.moves, side: c.side, opp: c.opp, assisted: c.assisted === true,
        clock: MINUTES.includes(c.clock?.minutes) && num(c.clock.w) !== null && num(c.clock.b) !== null ? { minutes: c.clock.minutes, w: c.clock.w, b: c.clock.b } : null } : null,
  };
}

export function load() {
  const text = localStorage.getItem(KEY);
  if (!text) return cleanState(null);
  try { return cleanState(JSON.parse(text)); }
  catch { localStorage.setItem(KEY + '-damaged', text); return cleanState(null); }
}

export const save = s => localStorage.setItem(KEY, JSON.stringify(s));
