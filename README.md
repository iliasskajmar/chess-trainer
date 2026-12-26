# ♞ Chess Trainer

Play a game, find out where it went wrong, then practise that exact mistake.

**[Play it here](https://iliasskajmar.github.io/chess-trainer/)** (free, no account)

![Reviewing Morphy's Opera Game](demo.gif)

- a bot at your level, with or without a clock
- game reviews that explain your mistakes and let you try other moves
- your weak spots, from your own Chess.com or Lichess games
- 3,000+ puzzles
- 24 openings
- import from Chess.com and Lichess

Plain JavaScript, no framework. Stockfish runs in the browser.

## Run it

```bash
git clone https://github.com/iliasskajmar/chess-trainer.git
cd chess-trainer
python3 -m http.server
```

Open http://localhost:8000. Tests: `node tests.js`

## Credits

[Stockfish.js](https://github.com/nmrugg/stockfish.js), [chess.js](https://github.com/jhlywa/chess.js) and puzzles from [Lichess](https://database.lichess.org/).

[GPL-3.0](LICENSE)
