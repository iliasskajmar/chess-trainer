# Chess Trainer

Play, see why you went wrong, practise that mistake, play again. Runs in the browser; progress stays in that browser.

    python3 -m http.server 8000 --bind 127.0.0.1

Then open http://localhost:8000. Internet is only needed to import games from Chess.com or Lichess.

Tests: open http://localhost:8000/tests.html, or run `node tests.js`.

To add a lesson or starter puzzle, edit `js/lessons.js`.

Uses [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 (BSD-2-Clause) and [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2 lite (GPL-3.0). Licences are in `vendor/`. This app is released under [GPL-3.0](LICENSE).
