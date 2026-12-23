// Opening lines are data: moves with the reason in {braces}. `side` is who the player is.
// A move without a reason borrows it from another line of the same opening that starts the same way.
export const OPENINGS = [
  { id: 'italian', name: 'Italian Game', side: 'w', idea: 'Bring your pieces out fast and aim the bishop at f7. The best first opening to learn.', lines: [
    { name: 'Main line', moves: 'e4 {Take the centre and open the way for your bishop and queen.} e5 Nf3 {Develop and attack the pawn on e5.} Nc6 Bc4 {The Italian bishop looks at f7, the weakest square near the black king.} Bc5 c3 {Prepare to push d4 later with a pawn behind it.} Nf6 d3 {Protect e4 and open your other bishop.} d6 O-O {Your king is safe and the rook joins the game.} O-O Re1 {The rook supports e4, so you can push d4 when you are ready.}' },
    { name: 'Two Knights', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 {Black attacks your pawn on e4.} d3 {Protect e4 calmly. There is no need to rush.} Be7 O-O {Castle before you start anything.} O-O Re1 {Add support to e4.} d6 c3 {Get ready for d4, and give the bishop a square on c2.}' },
    { name: 'The Nd4 trap', moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4 {A trap: if you take e5, Black plays Qg5 and attacks two things.} Nxd4 {Do not take on e5. Just swap the knights.} exd4 O-O {You are ahead in development and your king is safe.} d6 c3 {Attack the pawn on d4 and open the centre.}' },
  ] },
  { id: 'ruy-lopez', name: 'Ruy Lopez', side: 'w', idea: 'Put pressure on the knight that protects e5. A favourite of world champions.', lines: [
    { name: 'Closed main line', moves: 'e4 {Take the centre.} e5 Nf3 {Attack the pawn on e5.} Nc6 Bb5 {Attack the knight that protects e5.} a6 Ba4 {Keep the pressure and keep the bishop.} Nf6 O-O {Castle. You can win the e4 pawn back if Black takes it.} Be7 Re1 {Now e4 is really protected.} b5 Bb3 {The bishop moves to a strong diagonal towards f7.} d6 c3 {Prepare d4 and give the bishop a square on c2.} O-O h3 {Stop Bg4 before you push d4.}' },
    { name: 'Berlin Defence', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O {Castle and let Black take on e4.} Nxe4 Re1 {Attack the knight. You win the pawn back.} Nd6 Nxe5 {Take back with a strong knight.} Be7 Bf1 {Save the bishop and keep the e-file open for the rook.} Nxe5 Rxe5 {The rook is active in the centre.} O-O d4 {Take space and open your last bishop.}' },
  ] },
  { id: 'scotch', name: 'Scotch Game', side: 'w', idea: 'Open the centre on move three and get active pieces straight away.', lines: [
    { name: 'Main line', moves: 'e4 {Take the centre.} e5 Nf3 {Attack the pawn on e5.} Nc6 d4 {Open the centre at once.} exd4 Nxd4 {Take back with a knight in the middle.} Nf6 Nxc6 {Swap first, so that you can push e5.} bxc6 e5 {Chase the knight away.} Qe7 Qe2 {Protect e5. The black queen blocks her own bishop.} Nd5 c4 {Attack the knight again.}' },
    { name: 'Black plays Bc5', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 {Protect the knight and develop.} Qf6 c3 {Protect the knight once more.} Nge7 Bc4 {Develop towards f7 and get ready to castle.}' },
  ] },
  { id: 'london', name: 'London System', side: 'w', idea: 'The same solid setup against almost everything. Little to remember.', lines: [
    { name: 'Main setup', moves: 'd4 {Take the centre. The queen already protects this pawn.} d5 Bf4 {Bring the bishop out before you close it in with e3.} Nf6 e3 {Protect d4 and open the other bishop.} c5 c3 {Build the London triangle: c3, d4 and e3.} Nc6 Nd2 {Develop and keep c3 protected.} e6 Ngf3 {The other knight comes out and looks at e5.} Bd6 Bg3 {Keep the bishop. If Black takes it, your h-file opens.} O-O Bd3 {Aim at h7, where the black king lives.}' },
    { name: "Against the King's Indian", moves: 'd4 Nf6 Bf4 {The same plan works here.} g6 e3 {Solid, as always.} Bg7 Nf3 {Develop and control e5.} O-O Be2 {A modest square, because d3 would only look at the g6 pawn.} d6 h3 {Give the f4 bishop a home on h2.} c5 c3 {Finish the triangle.}' },
  ] },
  { id: 'queens-gambit', name: "Queen's Gambit", side: 'w', idea: 'Offer a side pawn to win the centre. It is not a real sacrifice.', lines: [
    { name: 'Declined', moves: 'd4 {Take the centre.} d5 c4 {Attack d5 from the side.} e6 Nc3 {Add pressure on d5.} Nf6 Bg5 {Pin the knight that protects d5.} Be7 e3 {Protect c4 and open the bishop.} O-O Nf3 {Develop and get ready to castle.} h6 Bh4 {Keep the pin.}' },
    { name: 'Accepted', moves: 'd4 d5 c4 dxc4 e3 {You attack the pawn on c4 and will win it back.} Nf6 Bxc4 {The pawn is back and your bishop is active.} e6 Nf3 {Develop.} c5 O-O {King to safety.} a6 Bb3 {Step back before b5 comes.}' },
    { name: 'Punish the greedy b5', moves: 'd4 d5 c4 dxc4 e3 b5 {Black tries to keep the pawn. This is a mistake.} a4 {Attack the pawn chain.} c6 axb5 {Open the way.} cxb5 Qf3 {Attack the rook on a8. Black must lose material.}' },
  ] },
  { id: 'vienna', name: 'Vienna Game', side: 'w', idea: 'Prepare f4 and an attack on the king. Many players do not know it.', lines: [
    { name: 'Vienna Gambit', moves: 'e4 {Take the centre.} e5 Nc3 {Protect e4 first, so that f4 is possible.} Nf6 f4 {Attack e5 from the side.} d5 {The best answer.} fxe5 {Take the pawn.} Nxe4 Nf3 {Develop and stop the check on h4.} Be7 d4 {A strong centre.} O-O Bd3 {Challenge the knight on e4 and look at h7.}' },
    { name: 'Black takes on f4', moves: 'e4 e5 Nc3 Nf6 f4 exf4 {A common mistake.} e5 {The knight has no good square.} Ng8 Nf3 {Develop and stop the check on h4.} d6 d4 {Your centre is strong and Black has nothing developed.}' },
  ] },
  { id: 'sicilian', name: 'Sicilian Defence', side: 'b', idea: 'Fight for the centre from the side and play for a win against e4.', lines: [
    { name: 'Najdorf', moves: 'e4 c5 {Control d4 without copying White.} Nf3 d6 {Control e5 and open your bishop.} d4 cxd4 {Swap a side pawn for a centre pawn.} Nxd4 Nf6 {Develop and attack e4.} Nc3 a6 {The Najdorf move. It stops pieces from landing on b5.} Be2 e5 {Take space and push the knight back.} Nb3 Be7 {Develop and get ready to castle.} O-O O-O {King to safety. Your half-open c-file is ready for a rook.}' },
    { name: 'Dragon', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 {The bishop will be very strong on g7.} Be3 Bg7 {The Dragon bishop controls the long diagonal.} f3 O-O {Castle behind the bishop.} Qd2 Nc6 {Develop and press on d4.}' },
    { name: 'Against c3', moves: 'e4 c5 c3 {White wants to build a big centre with d4.} d5 {Hit the centre at once. White cannot chase your queen with Nc3.} exd5 Qxd5 {The queen is safe here.} d4 Nf6 {Develop.} Nf3 e6 {Open the bishop and stay solid.}' },
  ] },
  { id: 'french', name: 'French Defence', side: 'b', idea: 'Build a solid wall, then attack the white centre with c5.', lines: [
    { name: 'Advance', moves: 'e4 e6 {Prepare d5 with a pawn behind it.} d4 d5 {Challenge the centre.} e5 c5 {Attack the bottom of the pawn chain. This is the main French idea.} c3 Nc6 {Add pressure on d4.} Nf3 Qb6 {Attack d4 and b2 together.} Be2 cxd4 {Open the c-file.} cxd4 Nge7 {This knight goes to f5 to attack d4 again.}' },
    { name: 'Classical', moves: 'e4 e6 d4 d5 Nc3 Nf6 {Develop and attack e4.} Bg5 Be7 {Break the pin.} e5 Nfd7 {Step back and get ready for c5.} Bxe7 Qxe7 {Take back and develop the queen.} f4 O-O {King to safety.} Nf3 c5 {Attack the centre, as always in the French.}' },
    { name: 'Exchange', moves: 'e4 e6 d4 d5 exd5 exd5 {Now your light-squared bishop is free.} Nf3 Nf6 {Develop.} Bd3 Bd6 {Put your pieces on good squares too.} O-O O-O {The position is equal and easy to play.}' },
  ] },
  { id: 'caro-kann', name: 'Caro-Kann Defence', side: 'b', idea: 'As solid as the French, but your bishop gets out. Great for beginners.', lines: [
    { name: 'Classical', moves: 'e4 c6 {Prepare d5.} d4 d5 {Challenge the centre.} Nc3 dxe4 {Swap and make room for your bishop.} Nxe4 Bf5 {Get the bishop out and attack the knight.} Ng3 Bg6 {Keep the bishop safe.} h4 h6 {Make a square for the bishop, or it gets trapped by h5.} Nf3 Nd7 {Develop and stop Ne5.}' },
    { name: 'Advance', moves: 'e4 c6 d4 d5 e5 Bf5 {Get the bishop out before you play e6.} Nf3 e6 {Now lock in your centre.} Be2 c5 {Attack d4.} Be3 cxd4 {Open the position.} Nxd4 Ne7 {Protect the bishop and get ready for Nbc6.}' },
    { name: 'Exchange', moves: 'e4 c6 d4 d5 exd5 cxd5 {Take back towards the centre.} Bd3 Nc6 {Develop and attack d4.} c3 Nf6 {Develop.} Bf4 Bg4 {The bishop gets out before e6.} Qb3 Qd7 {Protect b7 and d5.}' },
  ] },
  { id: 'scandinavian', name: 'Scandinavian Defence', side: 'b', idea: 'Hit e4 on the very first move. Easy to learn, because White has few choices.', lines: [
    { name: 'Main line', moves: 'e4 d5 {Attack e4 straight away.} exd5 Qxd5 {Take back.} Nc3 Qa5 {Move away from the knight and stay active.} d4 Nf6 {Develop.} Nf3 c6 {Give the queen a way back home.} Bc4 Bf5 {Get the bishop out before e6.}' },
  ] },
  { id: 'kings-indian', name: "King's Indian Defence", side: 'b', idea: 'Let White build a centre, then attack it. For players who like to attack the king.', lines: [
    { name: 'Classical', moves: 'd4 Nf6 {Develop and stop e4 for now.} c4 g6 {The bishop will go to g7.} Nc3 Bg7 {The bishop looks at the centre from far away.} e4 d6 {Stop e5.} Nf3 O-O {King to safety first.} Be2 e5 {Now attack the centre.} O-O Nc6 {Add pressure, so White has to decide.} d5 Ne7 {The knight goes to the kingside, where you will attack with f5.}' },
    { name: 'Against f3', moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 {White builds a very strong centre.} O-O {King to safety.} Be3 e5 {Attack the centre anyway.} d5 Nh5 {Make way for the f-pawn. Your plan is f5.}' },
  ] },
  { id: 'qgd', name: "Queen's Gambit Declined", side: 'b', idea: 'The classic, solid answer to d4 and c4.', lines: [
    { name: 'Main line', moves: 'd4 d5 {Take your share of the centre.} c4 e6 {Protect d5 and open the bishop.} Nc3 Nf6 {Protect d5 again.} Bg5 Be7 {Break the pin.} e3 O-O {King to safety.} Nf3 h6 {Ask the bishop what it wants.} Bh4 b6 {Your problem bishop goes to b7.}' },
    { name: 'Exchange', moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 {Now your light-squared bishop is free.} Bg5 Be7 {Break the pin.} e3 c6 {Protect d5 solidly.} Bd3 Nbd7 {Develop.} Qc2 O-O {King to safety.}' },
    { name: 'The Elephant Trap', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 {It looks as if d5 can be taken. It is a trap.} cxd5 exd5 {Take back.} Nxd5 {White falls for it and thinks your knight is pinned.} Nxd5 {Take it anyway and let White have the queen.} Bxd8 Bb4+ {The point. White must give the queen back.} Qd2 Bxd2+ {Take the queen.} Kxd2 Kxd8 {You are a whole knight ahead.}' },
  ] },
];

// [{ san, why }] for a line, with borrowed reasons filled in.
export function steps(opening, line) {
  const read = l => [...l.moves.matchAll(/([^\s{}]+)(?:\s*\{([^}]*)\})?/g)].map(([, san, why]) => ({ san, why }));
  const key = (s, i) => s.slice(0, i + 1).map(x => x.san).join(' ');
  const known = new Map();
  for (const l of opening.lines) { const s = read(l); s.forEach((x, i) => { if (x.why && !known.has(key(s, i))) known.set(key(s, i), x.why); }); }
  const mine = read(line);
  return mine.map((x, i) => ({ san: x.san, why: x.why ?? known.get(key(mine, i)) ?? '' }));
}
