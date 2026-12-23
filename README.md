# ♞ Chess Trainer

**Play a game, see why you went wrong, practise that mistake, play again.**

## ▶ [Play it now in your browser](https://iliasskajmar.github.io/chess-trainer/)

Free, with nothing to install and no account. It works on computers and phones.

[![A reviewed game: the coach explains that the queen sacrifice Qb8+ starts a forced checkmate](screenshot.jpg)](https://iliasskajmar.github.io/chess-trainer/)

## What you can do

- **Play** against a bot that matches your level. It can warn you before a serious mistake.
- **Review** your game move by move, from brilliant to blunder, with a short explanation of what went wrong.
- **Solve puzzles** at your level: 3,000, plus the ones you get wrong and your own mistakes.
- **Learn** with short lessons: safe captures, basic checkmates, forks and pins, and key endgames.
- **Openings**: 12 openings and 29 lines, with the reason for each move, then from memory. Star your favorites to keep them at the top, and use "What if" to pick any reply and see your best answer.
- **Pre-moves**: line up your next move while the bot is thinking.
- **Import** your games from Chess.com, Lichess or a PGN file.

Your progress is saved only in your browser. Use **Download backup** at the bottom of the page to keep a copy.

## Run it on your computer

```bash
git clone https://github.com/iliasskajmar/chess-trainer.git
cd chess-trainer
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000. You only need internet to import games.

To run the tests, use `node tests.js` or open http://localhost:8000/tests.html.

## How it is built

Plain HTML, CSS and JavaScript, with no framework and no server. The chess engine runs inside your browser.

| File | What it does |
|---|---|
| `index.html`, `style.css` | The page and its look |
| `js/app.js` | The screens: play, review, puzzles, lessons, openings, import |
| `js/coach.js` | Grades each move and explains mistakes |
| `js/engine.js` | Talks to the Stockfish chess engine |
| `js/openings.js` | The opening lines: edit this file to add your own |
| `js/names.js` | The opening names shown as you play |
| `js/tactics.js`, `puzzles.txt` | Picks puzzles at your level |
| `js/lessons.js` | Lessons: edit this file to add your own |

## Licence

Released under [GPL-3.0](LICENSE). It uses [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 (BSD-2-Clause) and
[Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2 lite (GPL-3.0). Their licences are in `vendor/`.
The puzzles in `puzzles.txt` come from the [Lichess puzzle database](https://database.lichess.org/) (CC0).
