// Pure logic: grading, explanations, level and puzzle schedule. No DOM, no engine.
// A "line" is {score: {cp} | {mate}, pv: [uci]}, scored for the side to move.
import { Chess } from '../vendor/chess.js';
import { inBook, openingName } from './names.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const SLIDES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
SLIDES.q = [...SLIDES.b, ...SLIDES.r];

export const LABEL = {
  missedMate: 'Missed checkmate', allowedMate: 'Allowed checkmate', backRank: 'Back-rank weakness',
  hanging: 'Left a piece undefended', exchange: 'Losing exchange', missedCapture: 'Missed winning capture',
  fork: 'Fork', pin: 'Pin', other: 'Better move available',
};

export const toMove = uci => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

export function winPct({ cp, mate }) {
  if (mate !== undefined) return mate > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * cp));
}

// The limits Chess.com publishes for its labels, in winning chances lost (0-100):
// https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-and-more
export const grade = drop => drop >= 20 ? 'blunder' : drop >= 10 ? 'mistake' : drop >= 5 ? 'inaccuracy' : 'good';

export function sanLine(fen, pv, max = 6) {
  const c = new Chess(fen);
  return pv.slice(0, max).map((m, i) => {
    const n = c.moveNumber(), white = c.turn() === 'w';
    const san = c.move(toMove(m)).san;
    return white ? `${n}. ${san}` : i ? san : `${n}... ${san}`;
  }).join(' ');
}

function material(chess, color) {
  return chess.board().flat().reduce((n, p) => p ? n + (p.color === color ? 1 : -1) * VALUE[p.type] : n, 0);
}

// Most the side to move can win by capturing on one square. Legal moves only, so pins count.
function exchange(chess, square) {
  const target = chess.get(square), from = target ? chess.attackers(square, chess.turn()) : [];
  if (!from.length || target.color === chess.turn()) return 0;
  for (const f of from.sort((a, b) => VALUE[chess.get(a).type] - VALUE[chess.get(b).type])) {
    try { chess.move({ from: f, to: square, promotion: 'q' }); } catch { continue; } // pinned, or the king is in check
    const gain = VALUE[target.type] - exchange(chess, square);
    chess.undo();
    return Math.max(0, gain);
  }
  return 0;
}

// Material the first mover gains along the line, measured once captures stop.
function lineGain(fen, pv) {
  const c = new Chess(fen), me = c.turn(), start = material(c, me);
  for (let i = 0; i < pv.length; i++) {
    const m = c.move(toMove(pv[i]));
    if (i >= 4 && !m.captured) { c.undo(); break; }
    if (i >= 8) break;
  }
  return material(c, me) - start;
}

function forkTargets(chess, square) {
  const { type, color } = chess.get(square), foe = color === 'w' ? 'b' : 'w';
  return chess.board().flat().filter(p => p && p.color === foe && chess.attackers(p.square, color).includes(square) &&
    (p.type === 'k' || VALUE[p.type] > VALUE[type] || (p.type !== 'p' && !chess.attackers(p.square, foe).length)));
}

function pinned(chess, square) {
  const { type, color } = chess.get(square);
  for (const [dx, dy] of SLIDES[type] ?? []) {
    let first = null, x = square.charCodeAt(0), y = +square[1];
    while ((x += dx) >= 97 && x <= 104 && (y += dy) >= 1 && y <= 8) {
      const sq = String.fromCharCode(x) + y, p = chess.get(sq);
      if (!p) continue;
      if (p.color === color) break;
      if (first) {
        if (p.type === 'k' || VALUE[p.type] > VALUE[first.type]) return { ...first, behind: p.type };
        break;
      }
      if (p.type === 'k') break;
      first = { square: sq, type: p.type };
    }
  }
  return null;
}

function isBackRank(chess, last) {
  const foe = chess.turn(), king = chess.findPiece({ type: 'k', color: foe })[0], home = foe === 'w' ? '1' : '8';
  if (king[1] !== home || last.to[1] !== home || !'rq'.includes(chess.get(last.to).type)) return false;
  const up = foe === 'w' ? '2' : '7';
  return [-1, 0, 1].map(d => String.fromCharCode(king.charCodeAt(0) + d) + up)
    .filter(s => s[0] >= 'a' && s[0] <= 'h').every(s => chess.get(s)?.color === foe);
}

// The idea that makes a line work for the side to move, or null if none can be proven.
export function tactic(fen, { score, pv }) {
  if (!pv.length) return null;
  const c = new Chess(fen), me = c.turn(), foe = me === 'w' ? 'b' : 'w';
  if (score.mate > 0) {
    let last;
    for (const m of pv) last = c.move(toMove(m));
    return { type: 'mate', in: score.mate, backRank: c.isCheckmate() && isBackRank(c, last) };
  }
  const guarded = c.attackers(pv[0].slice(2, 4), foe).length > 0;
  const m = c.move(toMove(pv[0]));
  const net = (m.captured ? VALUE[m.captured] : 0) - exchange(c, m.to);
  const gain = lineGain(fen, pv);
  if (gain < 1) return null;
  if (m.captured && net > 0) return { type: guarded ? 'exchange' : 'hanging', square: m.to, piece: m.captured, san: m.san, gain: net };
  if (gain < 2 || exchange(c, m.to) > 0) return null;
  const targets = forkTargets(c, m.to);
  if (targets.length > 1) return { type: 'fork', piece: m.piece, square: m.to, targets: targets.map(t => t.type), san: m.san, gain };
  const pin = pinned(c, m.to);
  if (pin && pv.slice(1, 6).some((u, i) => i % 2 && u.slice(2, 4) === pin.square))
    return { type: 'pin', piece: m.piece, square: m.to, target: pin, san: m.san, gain };
  return { type: 'material', gain };
}

const list = types => types.map(t => NAME[t]).join(' and ');

// Why `uci` was worse than the best line. Only call it for a move that lost something.
// `them`: describe the opponent's move ("they") instead of the player's ("you").
export function explain(fen, uci, before, after, them = false) {
  const r = explainYou(fen, uci, before, after);
  if (them) r.text = r.text.replace(/\b(You|you|Your|your)\b/g, w => ({ You: 'They', you: 'they', Your: 'Their', your: 'their' })[w]);
  return r;
}

function explainYou(fen, uci, before, after) {
  const c = new Chess(fen), m = c.move(toMove(uci));
  const bestSan = new Chess(fen).move(toMove(before.pv[0])).san;
  const better = `Better was ${bestSan}.`;
  const threat = tactic(c.fen(), after), chance = tactic(fen, before);
  if (chance?.type === 'mate' && !(after.score.mate <= 0))
    return { type: 'missedMate', text: `You had a forced checkmate in ${chance.in}, starting with ${bestSan}.` };
  if (threat?.type === 'mate' && !(before.score.mate < 0))
    return threat.backRank
      ? { type: 'backRank', text: `${m.san} allows checkmate on your back rank: your own pieces block the king's escape. ${better}` }
      : { type: 'allowedMate', text: `${m.san} allows a forced checkmate in ${threat.in}. ${better}` };
  // What the move itself captured is not a loss when it is simply recaptured.
  if (threat && threat.gain - (m.captured ? VALUE[m.captured] : 0) >= 1) {
    const mine = threat.square === m.to ? `the ${NAME[threat.piece]} you just moved` : `your ${NAME[threat.piece]} on ${threat.square}`;
    if (threat.type === 'hanging') return { type: 'hanging', text: `After ${m.san}, ${mine} can be taken and nothing protects it. ${better}` };
    if (threat.type === 'exchange') return { type: 'exchange', text: `After ${m.san}, ${mine} can be taken, and the exchange loses material even if you recapture. ${better}` };
    if (threat.type === 'fork') return { type: 'fork', text: `${m.san} allows ${threat.san}, a fork: one ${NAME[threat.piece]} attacks your ${list(threat.targets)} at once. ${better}` };
    if (threat.type === 'pin') return { type: 'pin', text: `${m.san} allows ${threat.san}, pinning your ${NAME[threat.target.type]} on ${threat.target.square} to your ${NAME[threat.target.behind]}. ${better}` };
  }
  if (chance?.type === 'hanging' || chance?.type === 'exchange')
    return { type: 'missedCapture', text: `You could win material with ${bestSan}, taking the ${NAME[chance.piece]} on ${chance.square}.` };
  if (chance?.type === 'fork') return { type: 'fork', text: `You missed a fork: ${bestSan} attacks the ${list(chance.targets)} at once.` };
  if (chance?.type === 'pin') return { type: 'pin', text: `You missed a pin: ${bestSan} pins the ${NAME[chance.target.type]} on ${chance.target.square} to the ${NAME[chance.target.behind]}.` };
  return { type: 'other', text: `${better} The engine's line: ${sanLine(fen, before.pv)}` };
}

export function judge(fen, uci, before, after) {
  const drop = uci === before.pv[0] ? 0 : Math.max(0, winPct(before.score) - (100 - winPct(after.score)));
  const g = grade(drop);
  return { drop, grade: g, ...(g === 'good' ? {} : explain(fen, uci, before, after)) };
}

// Puzzles accept any move about as good as the best, but a short mate must stay a mate.
export function solves(uci, before, after) {
  if (uci === before.pv[0]) return true;
  if (before.score.mate > 0 && before.score.mate <= 3 && !(after.score.mate <= 0)) return false;
  return winPct(before.score) - (100 - winPct(after.score)) <= 5;
}

export function hints(fen, line) {
  const t = tactic(fen, line), m = new Chess(fen).move(toMove(line.pv[0]));
  const idea = {
    mate: 'There is a forced checkmate. Look at every check first.',
    hanging: 'One of their pieces has no protection.', exchange: 'There is a capture that wins material.',
    fork: 'One of your pieces can attack two things at once.', pin: 'Line up an attack: one piece is stuck in front of a bigger one.',
    material: 'There is a sequence that wins material. Look at checks and attacks on big pieces.',
  }[t?.type] ?? 'No quick win here. Check what they threaten, then improve your least active piece.';
  return [idea, `Look at your ${NAME[m.piece]} on ${m.from}.`, `Play ${m.san}.`];
}

export const neg = s => s.mate !== undefined ? { mate: -s.mate } : { cp: -s.cp };

// Move labels, in the order Chess.com lists them.
export const CLASSES = ['brilliant', 'great', 'book', 'best', 'excellent', 'good', 'inaccuracy', 'mistake', 'miss', 'blunder'];
export const BAD = ['mistake', 'miss', 'blunder'];

// A piece can be won after this move, and it is worth more than what the move took. 'offered' is the piece that
// moved, or one that was safe before; 'left' is one that was under attack already and is left there.
function sacrifice(fen, uci) {
  const c = new Chess(fen), m = c.move(toMove(uci)), took = m.captured ? VALUE[m.captured] : 0;
  const was = new Chess(fen), foe = m.color === 'w' ? 'b' : 'w';
  const given = c.board().flat().filter(p => p && p.color === m.color && !'pk'.includes(p.type) && exchange(c, p.square) - took >= 2);
  if (!given.length) return null;
  return given.some(p => p.square === m.to || !was.attackers(p.square, foe).length) ? 'offered' : was.isCheck() ? null : 'left';
}

const idea = t => !t ? '' : {
    mate: () => 'It starts a forced checkmate.',
    hanging: () => `It wins the ${NAME[t.piece]} on ${t.square}, which nothing protected.`,
    exchange: () => `It wins material in the exchange on ${t.square}.`,
    fork: () => `It is a fork: the ${NAME[t.piece]} attacks the ${list(t.targets)} at once.`,
    pin: () => `It pins the ${NAME[t.target.type]} on ${t.target.square} to the ${NAME[t.target.behind]}.`,
    material: () => 'It starts a sequence that wins material.',
  }[t.type]();

// Why the first move of a good line makes sense, in one sentence.
export function reason(fen, line) {
  const won = idea(tactic(fen, line));
  if (won) return won;
  const c = new Chess(fen), foe = c.turn() === 'w' ? 'b' : 'w', check = c.isCheck(), from = line.pv[0].slice(0, 2);
  const chased = c.attackers(from, foe).some(s => VALUE[c.get(s).type] < VALUE[c.get(from).type]);
  const m = c.move(toMove(line.pv[0])), name = NAME[m.piece];
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'Your king is safe and a rook joins the game.';
  if (check) return 'It gets you out of check.';
  if (m.captured) return `It takes the ${NAME[m.captured]} on ${m.to}.`;
  const hit = c.board().flat().find(p => p && p.color === foe && p.type !== 'k' && VALUE[p.type] > VALUE[m.piece] && c.attackers(p.square, m.color).includes(m.to));
  if (hit) return `It attacks the ${NAME[hit.type]} on ${hit.square}.`;
  if (chased) return `Your ${name} was under attack.`;
  if ('nb'.includes(m.piece) && m.from[1] === (m.color === 'w' ? '1' : '8')) return `It brings out a ${name}.`;
  if (m.piece === 'p' && 'cdef'.includes(m.to[0]) && '45'.includes(m.to[1])) return 'It fights for the centre.';
  return 'It keeps your position healthy.';
}

function praise(fen, uci, san, before, after, cls, bestSan) {
  const why = idea(tactic(fen, { score: neg(after.score), pv: [uci, ...after.pv] }));
  const head = {
    brilliant: `${san} is brilliant: the piece can be taken, but the sacrifice pays off.`,
    great: `${san} is the only good move here.`,
    best: `${san} is the best move.`,
    excellent: `${san} is excellent, almost as good as the best move.`,
    good: `${san} is a good move. ${bestSan} was a little stronger.`,
  }[cls];
  return [head, why].filter(Boolean).join(' ');
}

// One move, from the mover's side. `prev` is the label of the opponent's last move, and `last` that move itself.
// Chess.com also adjusts its labels to the player's rating, but does not publish how, so this does not.
export function classify(fen, uci, before, after, prev, them = false, last = '') {
  const next = new Chess(fen), san = next.move(toMove(uci)).san, best = before.pv[0];
  if (inBook(next.fen())) return { cls: 'book', drop: 0, san, text: `${san} is a book move. Strong players know this opening move.` };
  const bestSan = new Chess(fen).move(toMove(best)).san;
  const me = winPct(before.score), mine = 100 - winPct(after.score);
  const drop = uci === best ? 0 : Math.max(0, me - mine);
  // Without this move: the second best if it was the best, else the best.
  const without = uci !== best ? me : before.alt ? winPct(before.alt.score) : null;
  const retakes = last.slice(2, 4) === uci.slice(2, 4); // taking back is too obvious to be great
  const gives = drop < 10 && mine >= 40 && (without ?? me) < 97 ? sacrifice(fen, uci) : null;
  // Leaving a piece under attack is often just a trade or a threat of your own, so there the move has to matter.
  const pays = drop < 2 && mine >= 50 && (gives === 'offered' || gives === 'left' && uci === best && me - without >= 5);
  let cls;
  if (pays) cls = 'brilliant';
  else if (uci === best && without !== null && me - without >= 10 && me >= 40 && without < 80 && !retakes) cls = 'great';
  else if (uci === best) cls = 'best';
  else if (drop < 2) cls = 'excellent';
  else if (drop < 5) cls = 'good';
  else if (BAD.includes(prev) && drop >= 10 && me >= 65 && mine >= 30) cls = 'miss'; // the win was there
  else cls = grade(drop);
  if (!BAD.includes(cls) && cls !== 'inaccuracy') return { cls, drop, san, doubt: !!gives, text: praise(fen, uci, san, before, after, cls, bestSan) };
  const e = explain(fen, uci, before, after, them);
  const lead = cls === 'miss' ? `${san} misses the chance to punish the last move.` : `${san} is ${cls === 'inaccuracy' ? 'an inaccuracy' : `a ${cls}`}.`;
  return { cls, drop, san, type: e.type, doubt: !!gives || BAD.includes(cls), text: `${lead} ${e.text}` };
}

// Per-move accuracy from the loss in winning chances, then a mean that punishes big mistakes.
export const moveAccuracy = drop => Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
export function accuracy(drops) {
  if (!drops.length) return null;
  const acc = drops.map(moveAccuracy), mean = acc.reduce((a, b) => a + b) / acc.length;
  const harmonic = acc.length / acc.reduce((a, b) => a + 1 / Math.max(b, 1), 0);
  return Math.round((mean + harmonic) / 2 * 10) / 10;
}

// lines[i] is the best line (with .alt, the second best) in the position after i moves.
// `rated` keeps what each move got, so a second round only looks at moves whose lines changed.
export function analyse(game, lines, rated = []) {
  const c = new Chess(game.startFen), first = c.turn(), moves = [], mistakes = [], drops = { w: [], b: [] };
  const sans = [];
  let phases = '';
  const whiteToMove = i => (first === 'w') === (i % 2 === 0);
  const evals = lines.map((l, i) => Math.round(whiteToMove(i) ? winPct(l.score) : 100 - winPct(l.score)));
  const scores = lines.map((l, i) => whiteToMove(i) ? l.score : neg(l.score));
  let prev = null;
  game.moves.forEach((uci, i) => {
    const fen = c.fen(), side = c.turn();
    c.move(toMove(uci));
    const old = rated[i], same = old?.before === lines[i] && old.after === lines[i + 1] && BAD.includes(old.prev) === BAD.includes(prev);
    const r = same ? old.r : classify(fen, uci, lines[i], lines[i + 1], prev, side !== game.side, game.moves[i - 1]);
    rated[i] = { before: lines[i], after: lines[i + 1], prev, r };
    phases += phase(fen)[0];
    sans.push(r.san);
    prev = r.cls;
    drops[side].push(r.drop);
    moves.push({ cls: r.cls, text: r.text, best: lines[i].pv[0] });
    if (side === game.side && BAD.includes(r.cls))
      mistakes.push({ grade: r.cls, type: r.type, text: r.text, drop: Math.round(r.drop), ply: i, fen, san: r.san, best: lines[i].pv[0] });
  });
  return { v: 3, evals, scores, moves, mistakes, phases, opening: openingName(sans.slice(0, 16)), accuracy: { w: accuracy(drops.w), b: accuracy(drops.b) }, best: lines.map(l => l.pv) };
}

// A quick search can miss a deep combination and call a winning move a blunder. So the positions around each bad
// move and each sacrifice are searched again, deeper, before the label counts. That can put a new move in doubt,
// hence the loop. `pause` is awaited every few moves, so the page can draw in between.
export async function confirm(game, lines, deeper, pause = () => {}) {
  const sure = new Set(), rated = [];
  for (;;) {
    for (let n = 6; n < game.moves.length; n += 6) { analyse({ ...game, moves: game.moves.slice(0, n) }, lines, rated); await pause(); }
    const result = analyse(game, lines, rated);
    const spots = [...new Set(rated.flatMap((x, i) => x.r.doubt ? [i, i + 1] : []))].filter(i => !sure.has(i));
    if (!spots.length) return result;
    (await deeper(spots)).forEach((line, k) => { lines[spots[k]] = line; sure.add(spots[k]); });
  }
}

// Gives a review from before the Chess.com limits its new labels, from the numbers it already has.
export function relabel(game) {
  const old = game.analysis, black = new Chess(game.startFen).turn() === 'b';
  const lines = old.scores.map((s, i) => ({ score: (i % 2 === 1) === black ? s : neg(s), pv: old.best[i] ?? [] }));
  const now = analyse(game, lines);
  // Those reviews did not keep the second best move, which 'great' needs.
  old.moves.forEach((m, i) => { if (m.cls === 'great' && now.moves[i].cls === 'best') now.moves[i] = m; });
  return { ...now, best: old.best };
}

// Which part of the game a position belongs to: few pieces left is an endgame, else the first ten moves are the opening.
export function phase(fen) {
  const [board, , , , , no] = fen.split(' ');
  return board.match(/[nbrq]/gi)?.length > 6 ? (+no <= 10 ? 'opening' : 'middlegame') : 'endgame';
}

// One letter for each move. Older reviews did not keep it, so there the game is played through once.
const PHASE = { o: 'opening', m: 'middlegame', e: 'endgame' }, played = new WeakMap();
function phasesOf(g) {
  if (g.analysis.phases) return g.analysis.phases;
  if (!played.has(g.analysis)) {
    const c = new Chess(g.startFen);
    played.set(g.analysis, g.moves.map(u => { const p = phase(c.fen())[0]; c.move(toMove(u)); return p; }).join(''));
  }
  return played.get(g.analysis);
}

// What costs the player most over all their reviewed games. `cost` is winning chances lost.
export function weakSpots(games) {
  const themes = {}, drops = { opening: [], middlegame: [], endgame: [] }, done = games.filter(g => g.analysis && g.side);
  for (const g of done) {
    const { evals, mistakes } = g.analysis, odd = g.startFen.split(' ')[1] === g.side ? 0 : 1, parts = phasesOf(g);
    for (let i = odd; i < g.moves.length; i += 2) drops[PHASE[parts[i]]].push(Math.max(0, (evals[i] - evals[i + 1]) * (g.side === 'w' ? 1 : -1)));
    for (const m of mistakes) {
      if (!LABEL[m.type]) continue;
      const t = themes[m.type] ??= { id: m.type, count: 0, cost: 0, moments: [] };
      t.count++; t.cost += m.drop;
      t.moments.push({ game: g.id, ply: m.ply, san: m.san, drop: m.drop, fen: m.fen });
    }
  }
  const phases = Object.entries(drops).map(([id, d]) => ({ id, accuracy: d.length < 20 ? null : accuracy(d) })); // too few moves say nothing
  for (const t of Object.values(themes)) t.moments = t.moments.sort((a, b) => b.drop - a.drop).slice(0, 3);
  const { other, ...known } = themes; // mistakes without a clear theme are listed apart
  return { games: done.length, other, themes: Object.values(known).sort((a, b) => b.cost - a.cost), phases,
    weakest: phases.filter(p => p.accuracy !== null).sort((a, b) => a.accuracy - b.accuracy)[0] };
}

const points = g => g.result === '1/2-1/2' ? 0.5 : g.result === (g.side === 'w' ? '1-0' : '0-1') ? 1 : 0;
const average = list => list.length ? Math.round(list.reduce((a, b) => a + b) / list.length * 10) / 10 : null;

// What the player does well: results from all their games, accuracy and best moves from the reviewed ones.
export function strengths(games) {
  const mine = games.filter(g => g.side), done = mine.filter(g => g.analysis), openings = {}, moments = [];
  const sum = list => ({ games: list.length, won: list.filter(g => points(g) === 1).length, drawn: list.filter(g => points(g) === 0.5).length,
    accuracy: average(list.filter(g => g.analysis).map(g => g.analysis.accuracy[g.side]).filter(a => a !== null)) });
  for (const g of done) {
    const c = new Chess(g.startFen), odd = c.turn() === g.side ? 0 : 1, first = c.moveNumber(), black = c.turn() === 'b' ? 1 : 0;
    g.analysis.moves.forEach((m, i) => {
      if (i % 2 === odd && (m.cls === 'brilliant' || m.cls === 'great'))
        moments.push({ game: g.id, ply: i, cls: m.cls, san: m.text.split(' ')[0], no: first + Math.floor((i + black) / 2) }); // every text starts with the move
    });
    const name = (g.analysis.opening ?? openingName(g.moves.slice(0, 16).map(u => c.move(toMove(u)).san))).split(':')[0]; // older reviews did not keep it
    if (name) (openings[name] ??= []).push(g);
  }
  const count = (cls, id) => moments.filter(m => m.cls === cls && (!id || m.game === id)).length;
  const bright = done.map(g => ({ id: g.id, brilliant: count('brilliant', g.id), great: count('great', g.id) })).filter(g => g.brilliant)
    .sort((a, b) => b.brilliant - a.brilliant || b.great - a.great).slice(0, 3);
  return { all: sum(mine), w: sum(mine.filter(g => g.side === 'w')), b: sum(mine.filter(g => g.side === 'b')),
    brilliant: count('brilliant'), great: count('great'), bright,
    moments: moments.sort((a, b) => (a.cls === 'great') - (b.cls === 'great')).slice(0, 6), // sort keeps the newest games first
    // A handful of moves is too short to call a game good.
    best: done.filter(g => g.analysis.accuracy[g.side] !== null && g.moves.length >= 20).sort((a, b) => b.analysis.accuracy[b.side] - a.analysis.accuracy[a.side]).slice(0, 3).map(g => g.id),
    openings: Object.entries(openings).filter(([, l]) => l.length > 1).map(([name, l]) => ({ name, score: l.reduce((n, g) => n + points(g), 0) / l.length, ...sum(l) }))
      .sort((a, b) => b.score - a.score || b.games - a.games).slice(0, 3) };
}

export function newLevel(level, opponent, score) {
  const expected = 1 / (1 + 10 ** ((opponent - level) / 400));
  return Math.min(3000, Math.max(200, Math.round(level + 40 * (score - expected))));
}

const DAYS = [1, 3, 7, 21];
export function schedule(puzzle, ok, now) {
  if (!ok) return { ...puzzle, stage: 0, due: now };
  const stage = puzzle.stage + 1;
  return { ...puzzle, stage, due: now + DAYS[Math.min(puzzle.stage, 3)] * 864e5, done: stage > DAYS.length };
}
