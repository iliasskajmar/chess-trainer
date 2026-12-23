// Puzzles from the Lichess database (CC0), in puzzles.txt: id|rating|position|moves|kind.
// The first move is the opponent's; the player answers from there.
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
