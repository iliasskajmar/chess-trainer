// Puzzles from the Lichess database (CC0), in puzzles.txt: id|rating|position|moves|kind.
// The first move is the opponent's; the player answers from there.
import { Chess } from '../vendor/chess.js';
import { tactic, toMove } from './coach.js';

let list;
export const loadTactics = () => list ??= fetch('puzzles.txt').then(r => { if (!r.ok) throw 0; return r.text(); }).then(parse)
  .catch(() => { list = null; throw new Error('The puzzles could not be loaded. Check your connection and try again.'); });

export const parse = text => text.trim().split('\n').map(line => {
  const [id, rating, fen, moves, kind] = line.split('|');
  return { id, rating: +rating, fen: `${fen} 0 1`, moves: moves.split(' '), kind };
});

// One of the 20 unsolved puzzles closest to the player's level.
export function choose(all, level, done, rand = Math.random) {
  const seen = new Set(done), near = all.filter(p => !seen.has(p.id)).sort((a, b) => Math.abs(a.rating - level) - Math.abs(b.rating - level)).slice(0, 20);
  return near[Math.floor(rand() * near.length)];
}

// For each weak spot: how to say it, what to do about it, and the kinds of puzzle that train it.
export const SPOTS = {
  missedMate: { say: 'checkmates you miss', tip: 'Look at every check before you choose a move.', kinds: ['Checkmate'] },
  allowedMate: { say: 'checkmates you allow', tip: 'Before you move, ask which checks they will have.', kinds: ['Defence', 'Exposed king', 'Attack on the king'] },
  backRank: { say: 'checkmates on your back rank', tip: 'Give your king an escape square before you need it.', kinds: ['Checkmate'], only: backRank },
  hanging: { say: 'pieces you leave undefended', tip: 'Before you let go, check that the new square is safe and what the piece was protecting.', kinds: ['Undefended piece', 'Defence'] },
  exchange: { say: 'bad exchanges', tip: 'Count the attackers and the defenders before you trade.', kinds: ['Remove the defender', 'In-between move', 'X-ray attack'] },
  missedCapture: { say: 'captures you miss', tip: 'After each of their moves, look for a piece that nothing protects.', kinds: ['Undefended piece', 'Trapped piece', 'Remove the defender'] },
  fork: { say: 'forks', tip: 'Look for knight, pawn and queen moves that attack two things at once.', kinds: ['Fork'] },
  pin: { say: 'pins', tip: 'Watch out when a big piece stands behind a smaller one on the same line.', kinds: ['Pin', 'Skewer'] },
  middlegame: { kinds: ['Attack on the king', 'Sacrifice', 'Deflection', 'Discovered attack', 'Attraction', 'Clearance', 'Quiet move', 'Interference', 'Double check'] },
  endgame: { kinds: ['Endgame', 'Rook ending', 'Pawn ending', 'Promotion', 'Advanced pawn', 'Zugzwang'] },
};
function backRank(p) {
  if (!'18'.includes(p.moves.at(-1)[3])) return false;
  const c = new Chess(p.fen);
  c.move(toMove(p.moves[0]));
  return !!tactic(c.fen(), { score: { mate: 1 }, pv: p.moves.slice(1) })?.backRank;
}
const found = {};
export const forSpot = (all, id) => found[id] ??= all.filter(p => SPOTS[id].kinds.includes(p.kind.replace(/ in \d+$/, '')) && (!SPOTS[id].only || SPOTS[id].only(p)));
