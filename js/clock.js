// Pure logic for timed games. Times are in milliseconds.
export function clockText(ms) {
  if (ms < 20000) { const t = Math.floor(Math.max(0, ms) / 100); return `0:${String(Math.floor(t / 10)).padStart(2, '0')}.${t % 10}`; }
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Running out of time is a draw when the other side has too few pieces left to checkmate.
export function canMate(chess, color) {
  const own = chess.board().flat().filter(p => p?.color === color).map(p => p.type);
  return own.some(t => 'pqr'.includes(t)) || own.filter(t => 'nb'.includes(t)).length > 1;
}

// How long the bot takes over a move: quick at the start and when short of time, never boring to wait for.
export function botPause(left, ply, rand = Math.random) {
  if (left < 15000) return 250;
  if (ply < 10) return 700 + rand() * 800;
  return Math.min(5000, Math.max(700, left / 40 * (0.3 + rand() * 1.1)));
}
