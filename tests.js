// Run in a browser (tests.html) or with: node tests.js
import { Chess } from './vendor/chess.js';
import * as C from './js/coach.js';
import { splitPgn, parseGame, parseMany, fetchGames, isBot } from './js/importer.js';
import { analyseAll, pickMove } from './js/engine.js';
import { OPENINGS, steps } from './js/openings.js';
import { cleanState } from './js/state.js';
import { botPause, canMate, clockText } from './js/clock.js';
import { openingName } from './js/names.js';
import { choose, forSpot, parse, SPOTS } from './js/tactics.js';

const results = [];
async function test(name, fn) {
  try { await fn(); results.push([true, name]); } catch (e) { results.push([false, `${name}: ${e.message}`]); }
}
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`); };
const throws = async (fn, re) => { try { await fn(); } catch (e) { if (re.test(e.message)) return; throw e; } throw new Error('did not throw'); };
const L = (score, ...pv) => ({ score: typeof score === 'object' ? score : { cp: score }, pv });

await test('grading uses winning chances', () => {
  eq(C.winPct({ cp: 0 }), 50);
  eq([C.winPct({ mate: 2 }), C.winPct({ mate: -2 }), C.winPct({ mate: 0 })], [100, 0, 0]);
  eq([9, 10, 20, 30].map(C.grade), ['inaccuracy', 'mistake', 'blunder', 'blunder']);
  eq(C.grade(C.winPct({ cp: 1000 }) - C.winPct({ cp: 900 })), 'good');
});

// Each pattern: a true case and a lookalike.
await test('hanging piece', () => {
  const r = C.explain('4k3/8/8/3r4/8/8/4N3/4K3 w - - 0 1', 'e2c3', L(0, 'e2f4'), L(-900, 'd5d1'));
  eq(r.type === 'hanging', false);
  eq(C.explain('3rk3/8/8/8/8/8/4N3/6K1 w - - 0 1', 'e2d4', L(0, 'e2c3'), L(300, 'd8d4')).type, 'hanging');
});
await test('protected piece is not hanging', () =>
  eq(C.tactic('3rk3/8/8/8/3N4/4P3/8/6K1 b - - 0 1', L(-300, 'd8d4', 'e3d4')), null));
await test('recapture after an even trade is not called a loss', () =>
  eq(C.explain('4k3/2p5/3n4/8/5B2/8/8/4K3 w - - 0 1', 'f4d6', L(50, 'e1e2'), L(0, 'c7d6')).type, 'other'));
await test('losing exchange', () =>
  eq(C.explain('4k3/4p3/8/8/8/4P3/5Q2/6K1 w - - 0 1', 'f2f6', L(800, 'f2g2'), L(500, 'e7f6')).type, 'hanging'));
await test('losing exchange with a defender', () =>
  eq(C.explain('4k3/4p3/8/6P1/8/8/5Q2/6K1 w - - 0 1', 'f2f6', L(800, 'f2g2'), L(500, 'e7f6', 'g5f6')).type, 'exchange'));
await test('fork', () => {
  const t = C.tactic('r3k3/ppp2ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', L(300, 'd5c7', 'e8d7', 'c7a8'));
  eq(t.type, 'hanging'); // it also takes a free pawn, which is the first thing to see
  const f = C.tactic('r3k3/pp3ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', L(500, 'd5c7', 'e8d7', 'c7a8'));
  eq([f.type, f.targets], ['fork', ['r', 'k']]);
});
await test('capturable forker is not a fork', () =>
  eq(C.tactic('r2bk3/pp3ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', L(-300, 'd5c7', 'd8c7')), null));
await test('pin', () =>
  eq(C.tactic('4k3/4n3/8/8/8/8/5PPP/R4K2 w - - 0 1', L(500, 'a1e1', 'e8d7', 'e1e7', 'd7e7')), null));
await test('pin that wins the pinned piece', () =>
  eq(C.tactic('4k3/4q3/8/8/8/8/5PPP/R4K2 w - - 0 1', L(500, 'a1e1', 'e8d7', 'e1e7', 'd7e7')).type, 'pin'));
await test('missed mate, and not when mate remains', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  eq(C.explain(fen, 'g1f1', L({ mate: 1 }, 'd1d8'), L(-500, 'g7g6')).type, 'missedMate');
  eq(C.solves('g1f1', L({ mate: 1 }, 'd1d8'), L({ mate: -2 }, 'g7g6')), true);
  eq(C.solves('g1f1', L({ mate: 1 }, 'd1d8'), L(-1500, 'g7g6')), false);
});
await test('back-rank mate, and ordinary mate', () => {
  eq(C.explain('3r2k1/5ppp/8/8/8/8/3R1PPP/6K1 w - - 0 1', 'd2a2', L(0, 'd2d8'), L({ mate: 1 }, 'd8d1')).type, 'backRank');
  eq(C.explain('3r2k1/5ppp/8/8/8/7q/3R1P1P/7K w - - 0 1', 'd2a2', L(0, 'd2d8'), L({ mate: 1 }, 'h3f1')).type, 'allowedMate');
});

await test('puzzle schedule', () => {
  let p = { stage: 0, due: 0 };
  const days = [];
  for (let i = 0; i < 4; i++) { p = C.schedule(p, true, 0); days.push(p.due / 864e5); }
  eq(days, [1, 3, 7, 21]);
  eq(p.done, false);
  eq(C.schedule(p, true, 0).done, true);
  eq(C.schedule(p, false, 5), { stage: 0, due: 5, done: false });
});
await test('level moves the right way and stays in range', () => {
  eq(C.newLevel(800, 800, 1), 820);
  eq(C.newLevel(800, 800, 0), 780);
  eq(C.newLevel(200, 200, 0), 200);
});
await test('weaker opponents choose bad moves more often', () => {
  const lines = [L(100, 'a'), L(0, 'b'), L(-300, 'c')];
  const bad = opp => {
    let seed = 1;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    return Array.from({ length: 500 }, () => pickMove(lines, opp, rand)).filter(m => m === 'c').length;
  };
  if (!(bad(400) > bad(1300))) throw new Error('no difference');
});

const PGN = `[Event "A"]\n[White "Ann"]\n[Black "Bob"]\n[Result "1-0"]\n[UTCDate "2024.01.02"]\n[TimeControl "180+2"]\n\n1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:02:59]} 2. Nf3 (2. f4 exf4 (2... d5)) 2... Nc6 $1 3. Bb5 1-0`;
await test('PGN with clocks, variations and NAGs', () => {
  const g = parseGame(PGN, 'bob');
  eq(g.moves, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5']);
  eq([g.side, g.date, g.speed], ['b', '2024-01-02', 'blitz']);
  eq(parseGame(PGN, 'someone').side, null);
});
await test('many games, duplicates, variants and broken text', async () => {
  const other = PGN.replace('3. Bb5', '3. Bc4'), variant = `[Variant "Atomic"]\n${PGN}`, broken = '[Event "X"]\n\n1. e4 e5 2. Ke5 1-0';
  const r = await parseMany([PGN, other, PGN, variant, broken].join('\n\n'), 'Ann');
  eq([r.games.length, r.skipped.length], [2, 3]);
  eq((await parseMany(PGN, 'Ann', r.games)).games.length, 0);
  eq(splitPgn('').length, 0);
});
await test('games against bots are left out', async () => {
  const bots = ['[Event "Vs. Computer"]', '[Event "A"]\n[WhiteTitle "BOT"]'].map(t => PGN.replace('[Event "A"]', t)).concat(PGN.replace('"Bob"', '"lichess AI level 3"'));
  const r = await parseMany([PGN, ...bots].join('\n\n'), 'Ann');
  eq([r.games.length, r.skipped], [1, bots.map(() => 'played against a bot')]);
  eq(['Club bot 800', 'lichess AI level 3', 'Botvinnik', 'botboy'].map(isBot), [true, true, false, false]);
});
await test('puzzles from your own games are dropped, missed Lichess puzzles stay', () => {
  const c = new Chess(), fens = ['e4', 'e5', 'Nf3', 'Nc6'].map(m => { c.move(m); return c.fen(); }), p = (fen, type) => ({ fen, type, stage: 0, due: 0, done: false });
  const s = cleanState({ games: [{ analysis: { mistakes: [{ fen: fens[1] }] } }], puzzles: [p(fens[0], 'fork'), p(fens[1], ''), p(fens[2], ''), p(fens[3])] });
  eq(s.puzzles.map(x => x.fen), [fens[2], fens[3]]);
});
await test('custom starting position', () => {
  const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
  eq(parseGame(`[SetUp "1"]\n[FEN "${fen}"]\n\n1. e4 Kd7 *`).startFen, fen);
});
await test('bare moves without tags', () => eq(parseGame('1. e4 e5 2. Nf3').moves.length, 3));
await test('site errors become clear messages', async () => {
  const real = globalThis.fetch;
  try {
    for (const [status, re] of [[404, /no player/], [429, /slow down/], [500, /error \(500\)/]]) {
      globalThis.fetch = async () => ({ ok: false, status });
      await throws(() => fetchGames('lichess', 'someone'), re);
    }
    globalThis.fetch = async () => { throw new TypeError('x'); };
    await throws(() => fetchGames('chesscom', 'someone'), /internet/);
    await throws(() => fetchGames('lichess', '../x'), /username/);
    globalThis.fetch = async u => ({ ok: true, status: 200, json: async () => u.endsWith('archives') ? { archives: ['m1', 'm2'] } : { games: [{ rules: 'chess', pgn: PGN }, { rules: 'crazyhouse', pgn: PGN }] } });
    const r = await parseMany(await fetchGames('chesscom', 'Ann'), 'Ann');
    eq([r.games.length, r.skipped.length], [1, 3]);
    const asked = [];
    globalThis.fetch = async u => { asked.push(u); return { ok: true, status: 200, json: async () => u.endsWith('archives') ? { archives: Array.from({ length: 40 }, (_, i) => `m${i}`) } : { games: [{ rules: 'chess', pgn: PGN }] } }; };
    await fetchGames('chesscom', 'Ann', undefined, 2000);
    eq([asked.length, asked[1], asked.at(-1)], [41, 'm39', 'm0']); // every month, newest first
  } finally { globalThis.fetch = real; }
});

await test('damaged saves keep the good parts', () => {
  const g = parseGame(PGN, 'ann');
  const s = cleanState({ level: 'x', games: [{ ...g, id: '1' }, { id: '2', moves: ['e2e5'] }, null], puzzles: [{ fen: 'junk' }, { fen: g.startFen, stage: 1, due: 3 }], current: { moves: ['zz'] } });
  eq([s.level, s.games.length, s.puzzles.length, s.current], [null, 1, 1, null]);
  eq(cleanState(null).games, []);
  eq(cleanState({ games: 5, puzzles: 'a', lessons: 3 }).puzzles, []);
});
await test('every opening line is legal, explained and ends on your move', () => {
  const ids = OPENINGS.flatMap(o => o.lines.map(l => `${o.id}/${l.name}`));
  eq(new Set(ids).size, ids.length);
  for (const o of OPENINGS) for (const l of o.lines) {
    const c = new Chess(), list = steps(o, l);
    list.forEach((s, i) => {
      if (c.turn() === o.side && !s.why) throw new Error(`${o.id}/${l.name}: no reason for ${s.san}`);
      if (c.move(s.san).san !== s.san) throw new Error(`${o.id}/${l.name}: write ${s.san} in full`);
      if (i === list.length - 1) eq([l.name, c.turn() === o.side], [l.name, false]);
    });
  }
});
await test('several engines share a review, and a broken helper loses nothing', async () => {
  const fens = [...'abcdefghijk'], seen = [], ok = async f => f.toUpperCase();
  eq((await analyseAll(fens, [ok, ok, ok], n => seen.push(n))).join(''), 'ABCDEFGHIJK');
  eq(seen.at(-1), 11);
  eq((await analyseAll(fens, [ok, async () => { throw new Error('no memory'); }])).join(''), 'ABCDEFGHIJK');
  await throws(() => analyseAll(fens, [async () => { throw new Error('dead'); }]), /dead/);
});
await test('puzzles are legal, and match your level without repeats', async () => {
  const text = typeof process === 'object' ? (await import('node:fs')).readFileSync(new URL('./puzzles.txt', import.meta.url), 'utf8') : await (await fetch('puzzles.txt')).text();
  const all = parse(text);
  eq(new Set(all.map(p => p.id)).size, all.length);
  for (const p of all) { const c = new Chess(p.fen); for (const m of p.moves) c.move(C.toMove(m)); }
  const p = choose(all, 900, [], () => 0.99);
  eq([Math.abs(p.rating - 900) < 60, choose(all, 900, all.filter(x => x !== p).map(x => x.id), () => 0.5), choose(all, 900, all.map(x => x.id))], [true, p, undefined]);
  eq(cleanState({ tactics: { level: 'x', done: ['a', 3] } }).tactics, { level: null, done: ['a'] });
});
await test('opening names follow the position, not the move order', () => {
  eq(openingName([]), '');
  eq(openingName(['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be2', 'e5']), 'Najdorf: Opocensky Variation');
  eq(openingName(['c4', 'e6', 'd4', 'd5']), "Queen's Gambit Declined");
  for (const o of OPENINGS) for (const l of o.lines) if (!openingName(steps(o, l).map(s => s.san))) throw new Error(`no name for ${o.id}`);
});
await test('reasons fit the move', () => {
  const why = (fen, uci) => C.reason(fen, L(20, uci));
  eq(why('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'e1g1'), 'Your king is safe and a rook joins the game.');
  eq(why(new Chess().fen(), 'e2e4'), 'It fights for the centre.');
  eq(why(new Chess().fen(), 'g1f3'), 'It brings out a knight.');
  eq(why('rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3', 'b1c3'), 'It attacks the queen on d5.');
});
await test('analysis only records your own mistakes', () => {
  const g = { startFen: new Chess().fen(), side: 'b', moves: ['f2f3', 'e7e5', 'g2g4'] };
  const r = C.analyse(g, [L(30, 'e2e4'), L(80, 'e7e5'), L(-80, 'e2e4'), L({ mate: 1 }, 'd8h4')]);
  eq(r.mistakes, []);
  eq([r.moves.length, r.moves[2].cls, r.scores[3], r.accuracy.b], [3, 'blunder', { mate: -1 }, 100]);
  eq(r.evals[3], 0);
  eq(C.analyse({ ...g, side: 'w' }, [L(30, 'e2e4'), L(80, 'e7e5'), L(-80, 'e2e4'), L({ mate: 1 }, 'd8h4')]).mistakes.at(-1).type, 'allowedMate');
});

await test('weak spots rank by cost, only count you, and split the game into parts', () => {
  eq([new Chess().fen(), 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 11', '4k3/8/8/8/8/8/4P3/R3K3 w - - 0 9'].map(C.phase), ['opening', 'middlegame', 'endgame']);
  const m = (type, drop, ply = 0) => ({ type, drop, ply, san: 'e4', fen: new Chess().fen() });
  const g = (side, mistakes) => ({ id: side, side, startFen: new Chess().fen(), moves: ['e2e4', 'e7e5'], analysis: { evals: [50, 40, 90], mistakes } });
  const w = C.weakSpots([g('w', [m('fork', 10), m('fork', 12), m('other', 90)]), g('b', [m('hanging', 40)]), { ...g('w', []), analysis: null }]);
  eq(w.other.count, 1);
  eq([w.games, w.themes.map(t => [t.id, t.count, t.cost])], [2, [['hanging', 1, 40], ['fork', 2, 22]]]);
  eq([w.themes[1].moments[0].drop, w.weakest, w.phases[0].accuracy], [12, undefined, null]);
  const c = new Chess(), long = { id: 'x', side: 'w', startFen: c.fen(), moves: [], analysis: { evals: [50], mistakes: [] } };
  for (let i = 0; i < 48; i++) { long.moves.push(['g1f3', 'g8f6', 'f3g1', 'f6g8'][i % 4]); long.analysis.evals.push(i % 2 ? 50 : i >= 20 ? 40 : 50); }
  const p = C.weakSpots([long, long]);
  eq([p.phases.map(x => x.accuracy === null), p.weakest.id, p.phases[0].accuracy], [[false, false, true], 'middlegame', 100]);
});
await test('strengths only count your own moves, and results count every game', () => {
  const start = new Chess().fen(), mv = (cls, san) => ({ cls, text: `${san} is good.` });
  const g = (id, side, result, acc, moves, labels) => ({ id, side, result, startFen: start, moves, analysis: { accuracy: { w: acc, b: acc }, moves: labels } });
  const long = Array.from({ length: 24 }, (_, i) => ['g1f3', 'g8f6', 'f3g1', 'f6g8'][i % 4]), good = long.map(() => mv('good', 'Nf3'));
  const s = C.strengths([g('short', 'w', '1-0', 99, ['e2e4', 'e7e5'], [mv('great', 'e4'), mv('brilliant', 'e5')]), g('long', 'b', '0-1', 80, long, good.with(3, mv('brilliant', 'Ng8')).with(2, mv('brilliant', 'Ng1'))),
    g('lost', 'w', '0-1', 60, ['e2e4', 'e7e5'], [mv('good', 'e4'), mv('good', 'e5')]), { ...g('new', 'w', '1-0', 1, [], []), analysis: null }]);
  eq([s.all, s.w.won, s.b.won], [{ games: 4, won: 3, drawn: 0, accuracy: 79.7 }, 2, 1]);
  eq([s.brilliant, s.great, s.bright, s.moments.map(m => [m.game, m.san, m.no])], [1, 1, [{ id: 'long', brilliant: 1, great: 0 }], [['long', 'Ng8', 2], ['short', 'e4', 1]]]);
  eq([s.best, s.openings.map(o => [o.name, o.score])], [['long'], [['Open Game', 0.5]]]);
  eq([C.strengths([]).bright, C.strengths([]).all.accuracy], [[], null]);
});
await test('every weak spot has puzzles that fit', async () => {
  const text = typeof process === 'object' ? (await import('node:fs')).readFileSync(new URL('./puzzles.txt', import.meta.url), 'utf8') : await (await fetch('puzzles.txt')).text(), all = parse(text);
  for (const t of Object.keys(C.LABEL)) if (t !== 'other' && !SPOTS[t]) throw new Error(`nothing for ${t}`);
  for (const id of Object.keys(SPOTS)) if (forSpot(all, id).length < 90) throw new Error(`too few for ${id}`);
  eq(forSpot(all, 'fork').every(p => p.kind === 'Fork'), true);
});
await test('clock', () => {
  eq([180000, 179001, 60000, 20000, 9950, 40, -5].map(clockText), ['3:00', '3:00', '1:00', '0:20', '0:09.9', '0:00.0', '0:00.0']);
  const can = fen => canMate(new Chess(fen), 'w');
  eq([can('4k3/8/8/8/8/8/8/4KB2 w - - 0 1'), can('4k3/8/8/8/8/8/8/4KBN1 w - - 0 1'), can('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'), can('4k2q/8/8/8/8/8/8/4K3 w - - 0 1')], [false, true, true, false]);
  eq([botPause(9000, 60), botPause(180000, 30, () => 0), botPause(600000, 30, () => 1)], [250, 1350, 5000]);
  const c = { startFen: new Chess().fen(), moves: [], side: 'w', opp: 800 }, clock = { minutes: 5, w: 100, b: 200 };
  eq([cleanState({ current: { ...c, clock } }).current.clock, cleanState({ current: { ...c, clock: { minutes: 7, w: 1, b: 1 } } }).current.clock, cleanState({ current: c }).current.clock], [clock, null, null]);
});
await test('move labels follow the limits Chess.com publishes', () => {
  const start = new Chess().fen(), cls = (...a) => C.classify(...a).cls;
  eq([1.9, 4.9, 5, 9.9, 10, 19.9, 20].map(C.grade), ['good', 'good', 'inaccuracy', 'inaccuracy', 'mistake', 'mistake', 'blunder']);
  eq([cls(start, 'd2d4', L(30, 'e2e4'), L(-25, 'd7d5'), null), cls(start, 'h2h4', L(30, 'h2h4'), L(-30, 'e7e5'), null)], ['book', 'best']);
  // 30 is about 52.8% for the mover; the reply scores below cost 1, 4, 6, 15 and 30 points.
  eq([-19, 14, 36, 135, 300].map(cp => cls(start, 'g1h3', L(30, 'e2e4'), L(cp, 'd7d5'), null)), ['excellent', 'good', 'inaccuracy', 'mistake', 'blunder']);
  // Only move: the second best loses a lot. Taking back is never great.
  const only = [{ ...L(300, 'd1d8'), alt: L(-200, 'g1f1') }, L({ mate: 0 }), null, false], back = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  eq([cls(back, 'd1d8', ...only), cls(back, 'd1d8', ...only, 'a8d8')], ['great', 'best']);
  // The same drop is a miss when the opponent had just handed over a win, a mistake otherwise.
  const fen = '4k3/8/8/3r4/8/8/4N3/4K3 w - - 0 1';
  eq([cls(fen, 'e1f1', L(300, 'e2c3'), L(-150, 'e8d7'), 'blunder'), cls(fen, 'e1f1', L(300, 'e2c3'), L(-150, 'e8d7'), 'good'), cls(fen, 'e1f1', L(100, 'e2c3'), L(20, 'e8d7'), 'blunder')], ['miss', 'mistake', 'mistake']);
});
await test('a bad label is checked again, once per position', async () => {
  const g = { startFen: new Chess().fen(), side: 'w', moves: ['a2a4', 'h7h5', 'h2h4'] }, asked = [];
  // The deeper look at a4 finds it even worse, and only that puts h5 in doubt.
  const deep = [L(30, 'e2e4'), L(900, 'e7e5'), L(-900, 'e2e4')];
  const r = await C.confirm(g, [L(30, 'e2e4'), L(300, 'e7e5'), L(-250, 'e2e4'), L(250, 'e7e5')], async at => { asked.push(at); return at.map(i => deep[i]); });
  eq([asked, r.moves.map(m => m.cls), r.phases], [[[0, 1], [2]], ['blunder', 'excellent', 'excellent'], 'ooo']);
});
await test('older reviews get the new labels without a new search', () => {
  const g = { id: 'g', startFen: new Chess().fen(), side: 'w', white: 'a', black: 'b', moves: ['e2e4', 'e7e5', 'g1h3'] }, lines = [L(30, 'e2e4'), L(-30, 'e7e5'), L(30, 'g1f3'), L(36, 'd7d5')];
  const a = C.analyse(g, lines), old = { ...a, v: 2, moves: a.moves.map(m => ({ ...m, cls: 'good' })), accuracy: { w: 1, b: 1 } };
  const now = C.relabel(cleanState({ games: [{ ...g, analysis: old }] }).games[0]);
  eq([now.v, now.moves.map(m => m.cls), now.scores, now.accuracy], [3, ['book', 'book', 'inaccuracy'], a.scores, a.accuracy]);
});
await test('games that are not reviewed yet count in the results', () => {
  const s = C.strengths([{ side: 'w', result: '1-0' }, { side: 'b', result: '1-0' }, { side: null, result: '1-0' }].map((g, i) => ({ ...g, id: `${i}`, analysis: null, startFen: new Chess().fen(), moves: ['e2e4'] })));
  eq([s.all, s.w.won, s.brilliant, s.best], [{ games: 2, won: 1, drawn: 0, accuracy: null }, 1, 0, []]);
});
await test('brilliant needs a real sacrifice', () => {
  // Greek gift: Bxh7+ gives a bishop for a pawn.
  const fen = 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R2QK2R w KQ - 0 8';
  eq(C.classify(fen, 'd3h7', L(150, 'd3h7'), L(-160, 'g8h7'), null).cls, 'brilliant');
  eq(C.classify(fen, 'd3h7', L(150, 'd3h7'), L(200, 'g8h7'), null).cls === 'brilliant', false);
  // It is not brilliant when you win easily without it.
  eq(C.classify(fen, 'd3h7', { ...L({ mate: 3 }, 'd3h7'), alt: L(1200, 'e1g1') }, L({ mate: -2 }, 'g8h7'), null).cls, 'best');
  // Taking a pawn with a guarded bishop is no sacrifice.
  eq(C.classify('r1bqk2r/pppp1ppp/2n2n2/2b1p1N1/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 6 5', 'c4f7', L(150, 'c4f7'), L(-160, 'e8e7'), null).cls, 'best');
});
await test('leaving an attacked piece can be brilliant, when the move matters', () => {
  // From a real game: Nc6 leaves the rook on d7 to the bishop, because Ne7+ comes next.
  const fen = '2r3k1/3R4/5pp1/rP2Nb1p/P2P4/4PP1P/6P1/R5K1 w - - 0 1', cls = (alt, after) => C.classify(fen, 'e5c6', { ...L(650, 'e5c6'), alt: L(alt, 'd7e7') }, L(after, 'a5a4'), null).cls;
  eq([cls(450, -650), cls(640, -650), cls(450, 200)], ['brilliant', 'best', 'best']);
});
await test('accuracy', () => {
  eq(C.accuracy([]), null);
  eq(C.accuracy([0, 0, 0]), 100);
  if (!(C.accuracy([0, 0, 40]) < C.accuracy([0, 10, 10]))) throw new Error('one blunder should cost more than two small slips');
});
await test('explanations about the opponent say they', () =>
  eq(C.explain('3rk3/8/8/8/8/8/4N3/6K1 w - - 0 1', 'e2d4', L(0, 'e2c3'), L(300, 'd8d4'), true).text.startsWith('After Nd4, the knight they just moved'), true));

const failed = results.filter(r => !r[0]);
const text = [...results.map(([ok, n]) => `${ok ? 'ok  ' : 'FAIL'} ${n}`), `${results.length - failed.length}/${results.length} passed`].join('\n');
if (typeof document !== 'undefined') document.querySelector('pre').textContent = text;
else { console.log(text); process.exitCode = failed.length ? 1 : 0; }
