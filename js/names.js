// Names of common openings. A position keeps the last name it reached, whatever the move order.
import { Chess } from '../vendor/chess.js';
import { OPENINGS, steps } from './openings.js';

const NAMES = `
e4|King's Pawn Opening
e4 e5|Open Game
e4 e5 Nf3|King's Knight Opening
e4 e5 Nf3 Nc6 Bc4|Italian Game
e4 e5 Nf3 Nc6 Bc4 Bc5|Italian Game: Giuoco Piano
e4 e5 Nf3 Nc6 Bc4 Bc5 b4|Italian Game: Evans Gambit
e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4|Evans Gambit Accepted
e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bb6|Evans Gambit Declined
e4 e5 Nf3 Nc6 Bc4 Nf6|Italian Game: Two Knights Defence
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5|Two Knights Defence: Knight Attack
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7|Two Knights Defence: Fried Liver Attack
e4 e5 Nf3 Nc6 Bc4 Nd4|Italian Game: Blackburne Shilling Gambit
e4 e5 Nf3 Nc6 Bc4 Be7|Italian Game: Hungarian Defence
e4 e5 Nf3 Nc6 Bb5|Ruy Lopez
e4 e5 Nf3 Nc6 Bb5 a6|Ruy Lopez: Morphy Defence
e4 e5 Nf3 Nc6 Bb5 a6 Bxc6|Ruy Lopez: Exchange Variation
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4|Ruy Lopez: Open
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7|Ruy Lopez: Closed
e4 e5 Nf3 Nc6 Bb5 Nf6|Ruy Lopez: Berlin Defence
e4 e5 Nf3 Nc6 Bb5 d6|Ruy Lopez: Steinitz Defence
e4 e5 Nf3 Nc6 Bb5 f5|Ruy Lopez: Schliemann Defence
e4 e5 Nf3 Nc6 Bb5 Bc5|Ruy Lopez: Classical Defence
e4 e5 Nf3 Nc6 d4|Scotch Game
e4 e5 Nf3 Nc6 d4 exd4 Bc4|Scotch Gambit
e4 e5 Nf3 Nc6 d4 exd4 c3|Göring Gambit
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5|Scotch Game: Classical
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6|Scotch Game: Schmidt Variation
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5|Scotch Game: Mieses Variation
e4 e5 Nf3 Nc6 Nc3|Three Knights Opening
e4 e5 Nf3 Nc6 Nc3 Nf6|Four Knights Game
e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5|Four Knights: Spanish Variation
e4 e5 Nf3 Nc6 Nc3 Nf6 d4|Four Knights: Scotch Variation
e4 e5 Nf3 Nc6 c3|Ponziani Opening
e4 e5 Nf3 d6|Philidor Defence
e4 e5 Nf3 Nf6|Petrov's Defence
e4 e5 Nf3 f5|Latvian Gambit
e4 e5 Nf3 d5|Elephant Gambit
e4 e5 Nf3 f6|Damiano Defence
e4 e5 Nc3|Vienna Game
e4 e5 Nc3 Nf6|Vienna Game: Falkbeer Variation
e4 e5 Nc3 Nf6 f4|Vienna Gambit
e4 e5 Nc3 Nc6|Vienna Game: Max Lange Defence
e4 e5 f4|King's Gambit
e4 e5 f4 exf4|King's Gambit Accepted
e4 e5 f4 Bc5|King's Gambit Declined
e4 e5 f4 d5|King's Gambit: Falkbeer Countergambit
e4 e5 Bc4|Bishop's Opening
e4 e5 d4|Centre Game
e4 e5 d4 exd4 c3|Danish Gambit
e4 e5 Qh5|Wayward Queen Attack
e4 c5|Sicilian Defence
e4 c5 c3|Sicilian: Alapin Variation
e4 c5 Nc3|Sicilian: Closed
e4 c5 d4 cxd4 c3|Sicilian: Smith-Morra Gambit
e4 c5 f4|Sicilian: Grand Prix Attack
e4 c5 Bc4|Sicilian: Bowdler Attack
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3|Sicilian: Open
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6|Sicilian: Najdorf Variation
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5|Najdorf: Main Line
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3|Najdorf: English Attack
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2|Najdorf: Opocensky Variation
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6|Sicilian: Dragon Variation
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3|Dragon: Yugoslav Attack
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6|Sicilian: Classical Variation
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6|Sicilian: Scheveningen Variation
e4 c5 Nf3 d6 Bb5+|Sicilian: Moscow Variation
e4 c5 Nf3 Nc6 Bb5|Sicilian: Rossolimo Variation
e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6|Sicilian: Accelerated Dragon
e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5|Sicilian: Sveshnikov Variation
e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6|Sicilian: Kan Variation
e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6|Sicilian: Taimanov Variation
e4 e6|French Defence
e4 e6 d4 d5 e5|French: Advance Variation
e4 e6 d4 d5 exd5|French: Exchange Variation
e4 e6 d4 d5 Nd2|French: Tarrasch Variation
e4 e6 d4 d5 Nc3|French: Paulsen Variation
e4 e6 d4 d5 Nc3 Nf6|French: Classical Variation
e4 e6 d4 d5 Nc3 Nf6 e5|French: Steinitz Variation
e4 e6 d4 d5 Nc3 Bb4|French: Winawer Variation
e4 e6 d4 d5 Nc3 dxe4|French: Rubinstein Variation
e4 c6|Caro-Kann Defence
e4 c6 d4 d5 e5|Caro-Kann: Advance Variation
e4 c6 d4 d5 exd5 cxd5|Caro-Kann: Exchange Variation
e4 c6 d4 d5 exd5 cxd5 c4|Caro-Kann: Panov Attack
e4 c6 d4 d5 f3|Caro-Kann: Fantasy Variation
e4 c6 Nc3 d5 Nf3|Caro-Kann: Two Knights Attack
e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5|Caro-Kann: Classical Variation
e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7|Caro-Kann: Karpov Variation
e4 d5|Scandinavian Defence
e4 d5 exd5 Qxd5 Nc3 Qa5|Scandinavian: Main Line
e4 d5 exd5 Qxd5 Nc3 Qd6|Scandinavian: Gubinsky-Melts Defence
e4 d5 exd5 Nf6|Scandinavian: Modern Variation
e4 d6|Pirc Defence
e4 d6 d4 Nf6 Nc3 g6|Pirc Defence
e4 g6|Modern Defence
e4 Nf6|Alekhine's Defence
e4 b6|Owen's Defence
e4 Nc6|Nimzowitsch Defence
d4|Queen's Pawn Opening
d4 d5|Closed Game
d4 d5 Bf4|London System
d4 Nf6 Bf4|London System
d4 d5 Nf3 Nf6 Bf4|London System
d4 d5 e4|Blackmar-Diemer Gambit
d4 d5 Nc3 Nf6 Bf4|Jobava London System
d4 d5 c4|Queen's Gambit
d4 d5 c4 dxc4|Queen's Gambit Accepted
d4 d5 c4 e6|Queen's Gambit Declined
d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5|Queen's Gambit Declined: Exchange Variation
d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5|Queen's Gambit Declined: Elephant Trap
d4 d5 c4 e6 Nc3 c5|Queen's Gambit Declined: Tarrasch Defence
d4 d5 c4 e6 g3|Catalan Opening
d4 d5 c4 c6|Slav Defence
d4 d5 c4 c6 cxd5 cxd5|Slav: Exchange Variation
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6|Semi-Slav Defence
d4 d5 c4 e5|Albin Countergambit
d4 d5 c4 Nc6|Queen's Gambit: Chigorin Defence
d4 d5 c4 Nf6|Queen's Gambit: Marshall Defence
d4 Nf6|Indian Defence
d4 Nf6 Bg5|Trompowsky Attack
d4 Nf6 c4 e6 Nc3 Bb4|Nimzo-Indian Defence
d4 Nf6 c4 e6 Nc3 Bb4 e3|Nimzo-Indian: Rubinstein System
d4 Nf6 c4 e6 Nc3 Bb4 Qc2|Nimzo-Indian: Classical Variation
d4 Nf6 c4 e6 Nc3 Bb4 a3|Nimzo-Indian: Sämisch Variation
d4 Nf6 c4 e6 Nf3 b6|Queen's Indian Defence
d4 Nf6 c4 e6 Nf3 Bb4+|Bogo-Indian Defence
d4 Nf6 c4 e6 g3|Catalan Opening
d4 Nf6 c4 g6|King's Indian Defence
d4 Nf6 c4 g6 Nc3 d5|Grünfeld Defence
d4 Nf6 c4 g6 Nc3 d5 cxd5|Grünfeld: Exchange Variation
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3|King's Indian: Sämisch Variation
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4|King's Indian: Four Pawns Attack
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2|King's Indian: Classical Variation
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7|King's Indian: Mar del Plata Variation
d4 Nf6 c4 c5 d5|Benoni Defence
d4 Nf6 c4 c5 d5 b5|Benko Gambit
d4 Nf6 c4 e5|Budapest Gambit
d4 f5|Dutch Defence
d4 f5 e4|Dutch: Staunton Gambit
d4 f5 g3 Nf6 Bg2 g6|Dutch: Leningrad Variation
d4 f5 g3 Nf6 Bg2 e6 Nf3 d5|Dutch: Stonewall Variation
c4|English Opening
c4 e5|English: Reversed Sicilian
c4 c5|English: Symmetrical Variation
Nf3|Réti Opening
f4|Bird's Opening
b3|Nimzo-Larsen Attack
b4|Polish Opening
g4|Grob Opening`;

// The same position counts as the same, however many moves it took.
export const place = fen => fen.split(' ').slice(0, 4).join(' ');

let known, book;
function learn() {
  known = new Map(); book = new Set();
  const play = (moves, name) => {
    const c = new Chess();
    for (const san of moves) { c.move(san); book.add(place(c.fen())); }
    if (name) known.set(place(c.fen()), name);
  };
  for (const row of NAMES.trim().split('\n')) { const [moves, name] = row.split('|'); play(moves.split(' '), name); }
  for (const o of OPENINGS) for (const l of o.lines) play(steps(o, l).map(s => s.san));
}

export function openingName(sans) {
  if (!known) learn();
  const c = new Chess();
  let name = '';
  for (const san of sans) { c.move(san); name = known.get(place(c.fen())) ?? name; }
  return name;
}

// Positions reached by the openings above and by the lines you can learn here.
export function inBook(fen) {
  if (!known) learn();
  return book.has(place(fen));
}
