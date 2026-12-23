// Lessons and starter puzzles are data. Goals: find (one good move), mate, promote, draw.
export const LESSONS = [
  { id: 'captures', title: 'Safe captures', level: 'Beginner', intro: 'Before you take, count: what do I win, and what can they take back?', steps: [
    { goal: 'find', fen: 'r3k3/ppp2ppp/8/3n4/8/8/PPP2PPP/3RK3 w - - 0 1', text: 'One black piece has no protection. Take it.' },
    { goal: 'find', fen: 'r3k3/pp3ppp/2p5/3n4/6b1/8/PPP1BPPP/3RK3 w - - 0 1', text: 'You can take the knight or the bishop. One of them is protected by a pawn. Take the one that is free.' },
  ] },
  { id: 'mates', title: 'Basic checkmates', level: 'Beginner', intro: 'Winning a piece is only useful if you can finish the game. These are the finishes you will use most.', steps: [
    { goal: 'mate', fen: '8/8/8/3k4/8/8/R7/1R4K1 w - - 0 1', text: 'Two rooks climb the board like a ladder. One rook cuts off a row, the other gives check on the next. Deliver checkmate.' },
    { goal: 'mate', fen: '8/8/8/3k4/8/8/8/Q3K3 w - - 0 1', text: 'Use the queen to shrink the king\'s box, then bring your own king to help. Leave the king a square to move to until it is mate, or it is stalemate.' },
  ] },
  { id: 'forks', title: 'Forks and pins', level: 'Beginner', intro: 'A fork attacks two things at once. A pin freezes a piece because something bigger stands behind it.', steps: [
    { goal: 'find', fen: 'r3k3/pp3ppp/8/3N4/8/8/PP3PPP/6K1 w - - 0 1', text: 'Find the knight check that also attacks a rook.' },
    { goal: 'find', fen: '4k3/4q3/8/8/8/8/5PPP/R4K2 w - - 0 1', text: 'The black queen stands in front of her king. Pin her.' },
  ] },
  { id: 'opposition', title: 'King and pawn: the opposition', level: 'Intermediate', intro: 'When kings face each other with one square between them, the side that does not have to move has the opposition. It decides most king and pawn endings.', steps: [
    { goal: 'promote', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', text: 'Your king is in front of its pawn on the sixth rank, which always wins. Escort the pawn to promotion.' },
    { goal: 'draw', moves: 8, fen: '8/4k3/8/3K4/4P3/8/8/8 b - - 0 1', text: 'Now defend as Black. Face the white king with one square between you, and stay in front of the pawn.' },
  ] },
  { id: 'lucena', title: 'Lucena: building a bridge', level: 'Advanced', intro: 'The key winning position in rook endings: your king is in front of its pawn on the seventh rank and needs a way out.', steps: [
    { goal: 'promote', fen: '3K4/3P1k2/8/8/8/8/2r5/4R3 w - - 0 1', text: 'Put your rook on the fourth rank first. When your king comes out and the checks begin, the rook blocks them. Promote safely.' },
  ] },
  { id: 'philidor', title: 'Philidor: holding the draw', level: 'Advanced', intro: 'The key drawing position in rook endings. Keep your rook on the rank in front of the enemy king until the pawn advances, then check from behind.', steps: [
    { goal: 'find', fen: '4k3/R7/8/3KP3/8/8/8/1r6 b - - 0 1', answers: ['b1b6'], text: 'You are Black. Where does your rook belong?',
      why: 'The rook on the sixth rank keeps the white king out. A passive rook on the back rank loses.' },
    { goal: 'draw', moves: 10, fen: '4k3/R7/1r2P3/3K4/8/8/8/8 b - - 0 1', text: 'White pushed the pawn to the sixth rank, so the king has nowhere to hide from checks. Give checks from behind and hold for ten moves.' },
  ] },
];

export const STARTERS = [
  '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
  '6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1',
  '4q3/8/8/4k3/8/8/5PPP/R5K1 w - - 0 1',
  '1r2k3/p4ppp/8/8/8/2Q5/5PPP/6K1 w - - 0 1',
  'r5k1/5ppp/8/8/4n3/8/5PPP/R2Q2K1 w - - 0 1',
  '2r3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1',
];
