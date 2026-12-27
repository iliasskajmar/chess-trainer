import { Chess, DEFAULT_POSITION } from '../vendor/chess.js';
import { Board, badgeHtml, pieceSvg } from './board.js';
import * as coach from './coach.js';
import { analyseAll, createEngine } from './engine.js';
import { fetchGames, isBot, parseMany } from './importer.js';
import { LESSONS } from './lessons.js';
import { openingName, place } from './names.js';
import { OPENINGS, steps } from './openings.js';
import { isMuted, playMove, playSignal, setMuted } from './sound.js';
import { cleanState, load, save, MINUTES } from './state.js';
import { botPause, canMate, clockText } from './clock.js';
import { choose, forSpot, loadTactics, SPOTS } from './tactics.js';

const { toMove, winPct } = coach;
const newWorker = () => new Worker('vendor/stockfish-19-lite-single.js');
const engine = createEngine(newWorker());

// Reviews use a lighter search. On a 44-move game it agreed with depth 14 on every good and bad move.
const cores = navigator.hardwareConcurrency || 2, quickLook = (e, fen, signal) => e.analyse(fen, signal, 2, 'depth 12 movetime 500');
// Games played here are analysed on a second engine while you play, so their review is nearly ready at the end.
const studied = new Map();
let student;
function study(fen) {
  if (cores < 4) return;
  student ??= createEngine(newWorker());
  quickLook(student, fen).then(line => studied.set(fen, line), () => {}); // the review fills any gap
}
const main = document.querySelector('main'), toastEl = document.querySelector('#toast');
let S = await load(), leave = new AbortController();

function h(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false));
  return el;
}
const html = (tag, className, markup) => { const el = h(tag, { className }); el.innerHTML = markup; return el; };
const button = (text, onclick, className = '') => h('button', { type: 'button', textContent: text, onclick, className });

let toastTimer;
function toast(text, kind = '') {
  toastEl.textContent = text;
  toastEl.className = text ? `show ${kind}` : '';
  clearTimeout(toastTimer);
  if (text) toastTimer = setTimeout(() => { toastEl.className = ''; }, Math.max(4000, text.length * 70));
}

function keep() {
  save(S).catch(() => toast('Your browser storage is full, so this was not saved. Download a backup, then delete old games.', 'bad'));
}

// Leaving a screen cancels its engine work; errors on a live screen are shown, never swallowed.
const guard = fn => async (...args) => {
  try { await fn(...args); } catch (e) { if (e.name !== 'AbortError') { console.error(e); toast(e.message, 'bad'); } }
};

const SCREENS = { home, play, import: importScreen, review, puzzles, weak, lessons, openings };
function go(name, arg) {
  leave.abort();
  leave = new AbortController();
  toast('');
  for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.dataset.screen === name);
  openMore(false);
  main.replaceChildren();
  main.className = `screen-${name}`;
  guard(SCREENS[name])(leave.signal, arg);
  scrollTo(0, 0);
}

const afterMove = (fen, uci) => { const c = new Chess(fen); c.move(toMove(uci)); return c.fen(); };
const moveNo = fen => +fen.split(' ')[5];
let lastId = 0;
const newId = () => String(lastId = Math.max(Date.now(), lastId + 1));

const BANDS = [[600, 'New player'], [1000, 'Beginner'], [1400, 'Improving'], [1800, 'Club player'], [2200, 'Strong club player'], [2500, 'Expert'], [Infinity, 'Master']];
const band = n => BANDS.find(([max]) => n < max)[1];
const VERDICT = { brilliant: 'is brilliant', great: 'is a great move', book: 'is a book move', best: 'is the best move', excellent: 'is excellent', good: 'is good', inaccuracy: 'is an inaccuracy', mistake: 'is a mistake', miss: 'is a miss', blunder: 'is a blunder' };
const LABEL = { brilliant: 'Brilliant', great: 'Great', book: 'Book', best: 'Best', excellent: 'Excellent', good: 'Good', inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder' };

// ---------- Shared pieces of interface ----------

const ICON = {
  hint: '<path d="M12 3a6 6 0 0 0-3.500 10.900V16h7v-2.100A6 6 0 0 0 12 3zM9.500 19h5M10.500 21.500h3"/>',
  back: '<path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2"/>',
  flip: '<path d="M7 4v16M7 4 4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  first: '<path d="M6 5v14M18 6l-8 6 8 6z"/>', prev: '<path d="M16 6l-8 6 8 6z"/>', next: '<path d="M8 6l8 6-8 6z"/>', last: '<path d="M18 5v14M6 6l8 6-8 6z"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', play: '<path d="M7 20h10M8.500 20c.300-3.500 2-5 2-8.500h3c0 3.500 1.700 5 2 8.500M9 11.500h6"/><circle cx="12" cy="7.500" r="3.200"/>',
  puzzles: '<path d="M4 9h4.200a2.300 2.300 0 1 1 4.400 0H17v4.200a2.300 2.300 0 1 1 0 4.400V21H4z"/>', review: '<path d="M4 19l5-6 4 3 7-9M15 7h5v5"/>',
  weak: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><path d="M12 12h.010"/>', lessons: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13.500c3.500-.500 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20"/>',
  openings: '<path d="M5 12h5c4 0 3-6 9-6M10 12c4 0 3 6 9 6"/><path d="M17 3.500 19.500 6 17 8.500M17 15.500l2.500 2.500-2.500 2.500"/>', import: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4 20h16"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h16"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9zM16 8.500a5 5 0 0 1 0 7M18.500 6a8.500 8.500 0 0 1 0 12"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6"/>', retry: '<path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4"/>', bulb: '<path d="M12 3a6 6 0 0 0-3.500 10.900V16h7v-2.100A6 6 0 0 0 12 3zM9.500 19h5"/>',
};
const icon = name => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
function iconButton(name, label, onclick, className = '') {
  const b = h('button', { type: 'button', className: `icon-btn ${className}`, onclick, title: label });
  b.innerHTML = `${icon(name)}<span>${label}</span>`;
  return b;
}

function miniBoard(fen, flipped = false) {
  const c = new Chess(fen), rows = c.board();
  const cells = (flipped ? rows.flat().reverse() : rows.flat()).map((p, i) => {
    const x = i % 8, y = Math.floor(i / 8);
    return `<span class="${(x + y) % 2 ? 'dark' : 'light'}">${p ? pieceSvg(p.type, p.color) : ''}</span>`;
  });
  const el = html('div', 'mini', cells.join(''));
  el.setAttribute('aria-hidden', 'true');
  return el;
}

const START = { p: 8, n: 2, b: 2, r: 2, q: 1 }, VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
// Pieces each side has taken, and who is ahead in material.
function material(fen) {
  const c = new Chess(fen), have = { w: {}, b: {} };
  for (const p of c.board().flat()) if (p) have[p.color][p.type] = (have[p.color][p.type] ?? 0) + 1;
  const taken = { w: [], b: [] }, score = { w: 0, b: 0 };
  for (const color of ['w', 'b']) for (const t of 'qrbnp') {
    score[color] += (have[color][t] ?? 0) * VALUE[t];
    const lost = Math.max(0, START[t] - (have[color][t] ?? 0));
    for (let i = 0; i < lost; i++) taken[color === 'w' ? 'b' : 'w'].push(t + (color));
  }
  return { taken, lead: { w: score.w - score.b, b: score.b - score.w } };
}

// The name strip above and below the board.
function plate(name, detail, avatar) {
  const el = h('div', { className: 'plate' }, html('div', 'avatar', avatar), h('div', { className: 'who' }, h('strong', {}, name), h('small', {}, detail)), h('div', { className: 'taken' }));
  el.update = (taken, lead) => {
    el.querySelector('.taken').innerHTML = taken.map(k => pieceSvg(k[0], k[1])).join('') + (lead > 0 ? `<b>+${lead}</b>` : '');
  };
  return el;
}
const botAvatar = () => pieceSvg('n', 'b');
const initial = name => (name.trim()[0] ?? '?').toUpperCase();

function arena(board, { top, bottom, bar, panel }) {
  const wrap = h('div', { className: 'arena' },
    h('div', { className: 'stage' }, top, h('div', { className: 'board-row' }, bar, board.el), bottom),
    h('aside', { className: 'panel' }, panel));
  main.replaceChildren(wrap);
  return wrap;
}

function coachBubble() {
  const el = h('div', { className: 'coach', role: 'status' });
  el.say = (...content) => { el.replaceChildren(html('div', 'coach-face', pieceSvg('n', 'w')), h('div', { className: 'bubble' }, content)); };
  return el;
}

// ---------- Home ----------

function home() {
  if (S.level === null) return welcome();
  const now = Date.now(), due = S.puzzles.filter(p => !p.done && p.due <= now).length;
  const counted = S.games.filter(counts), unreviewed = counted.filter(g => !g.analysis && g.side), last = counted[0], weak = coach.weakSpots(counted).themes[0];
  const hour = new Date().getHours(), greet = hour < 5 ? 'Late game tonight' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const next = S.current ? ['Your game is waiting. Pick up where you left off.', 'Continue game', () => go('play')]
    : due ? [`${due} puzzle${due > 1 ? 's' : ''} you missed before ${due > 1 ? 'are' : 'is'} ready to repeat.`, 'Solve puzzles', () => go('puzzles')]
    : unreviewed.length ? [`${unreviewed.length} game${unreviewed.length > 1 ? 's have' : ' has'} not been reviewed yet.`, 'Review now', () => go('review', unreviewed[0].id)]
    : ['Play a game, then review it to see what to work on.', 'Play a game', () => go('play')];

  // The board shows what comes next: your game, else the puzzle that is due, else the last game.
  const duePuzzle = S.puzzles.filter(p => !p.done && p.due <= now).sort((a, b) => a.due - b.due)[0];
  const heroFen = S.current ? finalFen(S.current) : duePuzzle?.fen ?? (last ? finalFen(last) : DEFAULT_POSITION), turn = heroFen.split(' ')[1];
  const caption = S.current ? `Your game against Club bot ${S.current.opp}, move ${moveNo(heroFen)}`
    : duePuzzle ? `${turn === 'w' ? 'White' : 'Black'} to move. Can you find it this time?`
    : last ? `${resultWord(last)} against ${opponent(last)}` : 'Starting position';
  const flipped = (S.current ? S.current.side : duePuzzle ? turn : last?.side) === 'b';
  const open = h('button', { type: 'button', className: 'board-frame', title: next[1], onclick: next[2] }, miniBoard(heroFen, flipped));
  open.setAttribute('aria-label', next[1]);
  const hero = h('section', { className: 'table' },
    h('div', { className: 'table-copy' }, h('h1', {}, greet), h('p', { className: 'lead' }, next[0]),
      h('div', { className: 'row' }, button(next[1], next[2], 'primary'), !S.current && next[1] !== 'Play a game' && button('Play a game', () => go('play')))),
    h('figure', { className: 'table-board' }, open, h('figcaption', {}, caption)));

  const hist = [...S.history.map(x => x.level), S.level].slice(-20);
  const min = Math.min(...hist) - 20, max = Math.max(...hist) + 20;
  const pts = hist.map((v, i) => `${(i / Math.max(1, hist.length - 1) * 200).toFixed(1)},${(56 - (v - min) / (max - min) * 52).toFixed(1)}`).join(' ');
  const played = S.games.filter(g => g.white === 'You' || g.black === 'You').length;
  const wins = S.games.filter(g => g.white === 'You' && g.result === '1-0' || g.black === 'You' && g.result === '0-1').length;
  const levelRow = h('section', { className: 'entry level' }, h('h2', {}, 'Your level'),
    h('div', { className: 'level-line' }, h('div', {}, h('p', { className: 'big' }, String(S.level)), h('p', { className: 'band' }, band(S.level))),
    new Set(hist).size > 1 ? html('div', 'spark', `<svg viewBox="0 0 200 58" preserveAspectRatio="none" role="img" aria-label="Level over your last ${hist.length - 1} games"><polyline points="${pts}"/></svg>`) : h('p', { className: 'muted small' }, 'Finish a game without help to see your level move.')),
    h('p', { className: 'small muted' }, [played ? `${played} game${played > 1 ? 's' : ''} played here, ${wins} won. ` : '', 'This is the app\'s estimate, not an official rating.'].join('')));

  const entry = (cls, title, body, action) => h('section', { className: `entry ${cls}` }, h('div', {}, h('h2', {}, title), body), action);

  const lastRow = last
    ? entry('last-game', 'Last game', [h('p', {}, h('strong', {}, resultWord(last)), ` against ${opponent(last)}`), h('p', { className: 'small muted' }, gameDetail(last)),
      last.analysis?.accuracy[last.side] != null ? h('p', {}, h('span', { className: 'acc' }, `${last.analysis.accuracy[last.side]}%`), ' accuracy') : null],
      button(last.analysis ? 'Open review' : 'Review it', () => go('review', last.id), 'small'))
    : entry('last-game', 'Last game', h('p', { className: 'muted' }, 'No games yet. Play one, or import your games from another site.'), button('Import games', () => go('import'), 'small'));

  const mastered = S.puzzles.filter(p => p.done).length;
  const puzzleRow = entry('puzzles-tile', 'Puzzles', [h('p', {}, h('span', { className: 'acc' }, String(due)), ' to repeat'),
    h('p', { className: 'small muted' }, `Puzzle level ${puzzleLevel()}, ${S.solved} solved, ${mastered} mastered${S.streak > 1 ? `, streak of ${S.streak}` : ''}`)],
    button('Solve puzzles', () => go('puzzles'), 'small'));

  const focusRow = weak
    ? entry('focus', 'What to work on', [h('p', { className: 'focus-name' }, coach.LABEL[weak.id]), h('p', { className: 'small muted' }, `It costs you most: ${times(weak.count)} in reviewed games.`)], button('See weak spots', () => go('weak', 'work'), 'small'))
    : entry('focus', 'What to work on', h('p', { className: 'muted small' }, 'Bring in your games to see the mistakes that cost you most.'), button('Find them', () => go('weak'), 'small'));

  const nextLesson = LESSONS.find(l => !S.lessons.includes(l.id));
  const lessonRow = entry('lesson-tile', 'Lessons', h('div', { className: 'lesson-line' }, html('div', 'ring', ring(S.lessons.length / LESSONS.length, `${S.lessons.length}/${LESSONS.length}`)),
    nextLesson ? h('div', {}, h('p', {}, h('strong', {}, nextLesson.title)), h('p', { className: 'small muted' }, nextLesson.level)) : h('p', { className: 'muted' }, 'All lessons done.')),
    nextLesson && button('Start lesson', () => go('lessons', { l: nextLesson, step: 0 }), 'small'));

  main.append(h('div', { className: 'home' }, hero, h('div', { className: 'ledger' }, levelRow, puzzleRow, focusRow, lastRow, lessonRow)));
}

function ring(fraction, label) {
  const r = 26, c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" class="track"/><circle cx="32" cy="32" r="${r}" class="fill" stroke-dasharray="${c * fraction} ${c}"/></svg><span>${label}</span>`;
}

function welcome() {
  // The piece grows with the player: pawn, knight, rook, queen.
  const options = [['New to chess', 400, 'I know how the pieces move.', 'p'], ['Beginner', 800, 'I play sometimes and lose pieces often.', 'n'], ['Improving', 1300, 'I know basic tactics and openings.', 'r'], ['Advanced', 1800, 'I play in clubs or online often.', 'q']];
  main.append(h('section', { className: 'welcome' },
    h('div', { className: 'welcome-copy' }, h('h1', {}, 'Welcome to the club'),
      h('p', { className: 'lead' }, 'How well do you play? This sets your first opponent, and your level adjusts after every game.'),
      h('div', { className: 'choices' }, options.map(([name, level, text, piece]) => h('button', { type: 'button', className: 'choice', onclick: () => {
        S.level = level; S.coach = level < 1800; S.history = [{ t: Date.now(), level }]; keep(); go('home');
      } }, html('span', 'choice-piece', pieceSvg(piece, 'w')), h('strong', {}, name), h('span', {}, text))))),
    h('figure', { className: 'table-board' }, h('div', { className: 'board-frame' }, miniBoard(DEFAULT_POSITION)))));
}

// ---------- Play ----------

function play(signal) {
  if (S.level === null) return welcome();
  return S.current ? playGame(signal) : setup();
}

function setup() {
  const out = h('output', {}), range = h('input', { type: 'range', name: 'opp', min: 400, max: 2800, step: 50, value: Math.round(S.level / 50) * 50 });
  const board = new Board({}), them = plate('', '', botAvatar()), me = plate('You', `${S.level}, ${band(S.level)}`, 'Y');
  const label = () => {
    out.textContent = `${range.value}, ${band(+range.value).toLowerCase()}`;
    them.querySelector('strong').textContent = `Club bot ${range.value}`; them.querySelector('small').textContent = band(+range.value);
  };
  range.oninput = label; label();
  const sides = [['w', 'White'], ['r', 'Random'], ['b', 'Black']].map(([v, t], i) => h('label', { className: 'side-pick' },
    h('input', { type: 'radio', name: 'side', value: v, defaultChecked: i === 0 }),
    html('span', 'side-art', v === 'r' ? pieceSvg('k', 'w') + pieceSvg('k', 'b') : pieceSvg('k', v)), h('span', {}, t)));
  const form = h('form', { className: 'setup' }, h('h1', {}, 'New game'),
    h('fieldset', {}, h('legend', {}, 'Play as'), h('div', { className: 'sides' }, sides)),
    h('fieldset', {}, h('legend', {}, 'Time for each player'), h('div', { className: 'sides times' }, MINUTES.map(n => h('label', { className: 'side-pick' },
      h('input', { type: 'radio', name: 'minutes', value: n, defaultChecked: n === S.minutes }), h('strong', {}, n ? String(n) : '∞'), h('span', {}, n ? 'minutes' : 'No clock'))))),
    h('label', { className: 'field' }, h('span', {}, 'Opponent strength'), range, out),
    h('button', { type: 'button', className: 'link', onclick: () => { range.value = Math.round(S.level / 50) * 50; label(); } }, `Match my level (${S.level})`),
    h('label', { className: 'switch' }, h('input', { type: 'checkbox', name: 'coach', defaultChecked: S.coach, role: 'switch' }), h('span', {}, 'Warn me before a serious mistake')),
    h('button', { className: 'primary wide' }, 'Start game'));
  form.onsubmit = e => {
    e.preventDefault();
    const d = new FormData(form), pick = d.get('side');
    S.coach = d.has('coach');
    S.minutes = +d.get('minutes');
    studied.clear();
    study(DEFAULT_POSITION);
    S.current = { startFen: DEFAULT_POSITION, moves: [], side: pick === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : pick, opp: +d.get('opp'), assisted: false,
      clock: S.minutes ? { minutes: S.minutes, w: S.minutes * 60000, b: S.minutes * 60000 } : null };
    keep(); go('play');
  };
  // Turn the board when Black is picked, so you see what you will play.
  form.onchange = () => { if (board.flipped !== (form.elements.side.value === 'b')) board.flip(); };
  arena(board, { top: them, bottom: me, panel: form }).classList.add('new-game');
  board.show(DEFAULT_POSITION, {}, false);
}

async function playGame(signal) {
  const cur = S.current, chess = new Chess(cur.startFen);
  for (const m of cur.moves) chess.move(toMove(m));
  const board = new Board({ flipped: cur.side === 'b', onMove: guard(onMove) });
  const them = plate(`Club bot ${cur.opp}`, band(cur.opp), botAvatar()), me = plate('You', `${S.level}, ${band(S.level)}`, 'Y');
  const talk = coachBubble(), moves = h('ol', { className: 'sheet' });
  const hint = iconButton('hint', 'Hint', guard(showHint)), back = button('Misclick? Take back', takeBack, 'link small'), resign = iconButton('flag', 'Resign', askResign);
  const flip = iconButton('flip', 'Flip', () => { board.flip(); swap(); });
  const replay = h('div', { className: 'navbar' }, iconButton('first', 'First move', () => look(0)), iconButton('prev', 'Move before', () => look(at - 1)),
    iconButton('next', 'Next move', () => look(at + 1)), iconButton('last', 'Back to the game', () => look(cur.moves.length)));
  back.title = 'With a take back, this game does not change your level';
  const stage = arena(board, { top: them, bottom: me, panel: [talk, h('div', { className: 'sheet-wrap' }, moves), replay, h('div', { className: 'actions' }, hint, flip, resign), back] }).querySelector('.stage');
  const swap = () => { const [a, b] = board.flipped === (cur.side === 'b') ? [them, me] : [me, them]; stage.prepend(a); stage.append(b); };
  let before = null, hintStep = 0, hintList = null;
  board.premover = cur.side;

  // The clock of the side to move runs, but not before both sides have moved, nor while the coach asks about a mistake.
  const clock = cur.clock, faces = clock && { [cur.side]: h('div', { className: 'clock' }), [cur.side === 'w' ? 'b' : 'w']: h('div', { className: 'clock' }) };
  let running = null, since = 0;
  const left = s => clock[s] - (running === s ? performance.now() - since : 0);
  function tell() {
    for (const [s, el] of Object.entries(faces)) {
      const ms = left(s);
      el.textContent = clockText(ms);
      el.classList.toggle('on', running === s);
      el.classList.toggle('low', ms < 20000);
    }
  }
  function stopClock() {
    if (!running) return;
    clock[running] = Math.max(0, left(running));
    running = null;
    tell();
  }
  if (clock) {
    me.append(faces[cur.side]); them.append(faces[cur.side === 'w' ? 'b' : 'w']);
    for (const [el, who] of [[me, 'Your'], [them, 'The bot\'s']]) { el.lastChild.setAttribute('role', 'timer'); el.lastChild.setAttribute('aria-label', `${who} time left`); }
    tell();
    let warned = false;
    const timer = setInterval(() => {
      if (!running) return;
      tell();
      if (!warned && running === cur.side && left(cur.side) < 20000) { warned = true; playSignal('warn'); }
      if (left(running) > 0) return;
      const loser = running, winner = loser === 'w' ? 'b' : 'w', mate = canMate(chess, winner), you = loser === cur.side;
      stopClock();
      leave.abort();
      finish(!mate ? '1/2-1/2' : winner === 'w' ? '1-0' : '0-1',
        `${you ? 'You ran' : 'The bot ran'} out of time${mate ? '' : `, but ${you ? 'the bot has' : 'you have'} too few pieces left to checkmate`}.`);
    }, 100);
    // Leaving pauses the game and keeps the time that is left.
    const pause = () => { if (S.current !== cur) return; stopClock(); keep(); };
    signal.addEventListener('abort', () => { clearInterval(timer); pause(); });
    addEventListener('pagehide', pause, { signal });
    addEventListener('pageshow', e => { if (e.persisted) go('play'); }, { signal });
  }

  // Looking back through the moves only changes what the board shows. The game and the clock go on.
  let at = cur.moves.length, held = null;
  function look(n) {
    n = Math.min(Math.max(n, 0), cur.moves.length);
    if (n === at) return;
    if (n === cur.moves.length) return now();
    const past = chess.history({ verbose: true });
    if (!held) { held = { movable: board.movable, premover: board.premover, opts: board.opts }; board.takePremove(); }
    board.movable = false; board.premover = null;
    board.show(n ? past[n - 1].after : cur.startFen, { last: cur.moves[n - 1] }, Math.abs(n - at) === 1);
    if (n === at + 1) playMove(past[n - 1]);
    at = n;
    mark();
  }
  // Back to the position of the game, ready to move again.
  function now() {
    at = cur.moves.length;
    if (held) {
      board.show(chess.fen(), held.opts);
      board.movable = held.movable; board.premover = held.premover;
      held = null;
    }
    mark();
  }
  function mark() {
    const fen = at ? chess.history({ verbose: true })[at - 1].after : cur.startFen, { taken, lead } = material(fen), opp = cur.side === 'w' ? 'b' : 'w';
    me.update(taken[cur.side], lead[cur.side]); them.update(taken[opp], lead[opp]);
    const cells = moves.querySelectorAll('button');
    cells.forEach((b, i) => b.toggleAttribute('aria-current', i === at - 1));
    if (cells[at - 1]) moves.parentElement.scrollTop = cells[at - 1].offsetTop - moves.parentElement.clientHeight / 2;
    const [first, prev, next, last] = replay.children;
    first.disabled = prev.disabled = !at;
    next.disabled = last.disabled = at === cur.moves.length;
    last.classList.toggle('primary', at !== cur.moves.length);
  }
  // Not tied to `signal`, because looking back still works when the game is over.
  addEventListener('keydown', function keys(e) {
    if (!replay.isConnected) return removeEventListener('keydown', keys);
    if (e.target.closest?.('input, textarea, select, .board, dialog')) return;
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: cur.moves.length }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    look(to);
  });

  function draw(m) {
    held = null;
    board.show(chess.fen(), { last: cur.moves.at(-1) });
    if (m) playMove(m);
    at = cur.moves.length;
    moves.replaceChildren(...moveRows(chess.history(), cur.startFen.split(' ')[1] === 'b', (san, i) => h('button', { type: 'button', className: 'mv', onclick: () => look(i + 1) }, san), moveNo(cur.startFen)));
    mark();
  }
  function push(uci) { stopClock(); const m = chess.move(toMove(uci)); cur.moves.push(uci); keep(); draw(m); study(chess.fen()); }
  const mine = () => chess.turn() === cur.side;

  async function turn() {
    now();
    if (chess.isGameOver()) return finish();
    const yours = mine();
    if (clock && cur.moves.length > 1) { running = chess.turn(); since = performance.now(); tell(); }
    board.premover = cur.side;
    hint.disabled = !yours; back.disabled = !yours || cur.moves.length < 2;
    hintStep = 0; hintList = null; before = null;
    if (yours) {
      if (!talk.dataset.keep) talk.say(h('p', {}, chess.isCheck() ? 'Your move. You are in check.' : cur.moves.length ? 'Your move.' : 'Your move. Good luck.'));
      delete talk.dataset.keep;
      const early = board.takePremove();
      board.movable = true;
      if (S.coach) { before = engine.analyse(chess.fen(), signal); before.catch(() => {}); }
      if (early && chess.moves({ verbose: true }).some(m => m.from + m.to + (m.promotion ?? '') === early)) { board.movable = false; return onMove(early); }
      return;
    }
    talk.say(h('p', { className: 'thinking' }, 'Thinking', h('span', { className: 'dots' })));
    const [reply] = await Promise.all([engine.opponentMove({ ...cur, signal }), new Promise(r => setTimeout(r, clock ? botPause(clock[chess.turn()], cur.moves.length) : 700))]);
    signal.throwIfAborted();
    push(reply);
    return turn();
  }

  async function onMove(uci) {
    if (document.activeElement.matches('.sq:not(:focus-visible)')) document.activeElement.blur(); // the arrow keys step through the moves again
    const fen = chess.fen(), thinking = before;
    hint.disabled = back.disabled = true;
    push(uci);
    if (thinking && !chess.isGameOver()) {
      const j = coach.judge(fen, uci, await thinking, await engine.analyse(chess.fen(), signal));
      if (j.drop >= 30) { // stricter labels in the review, but no more interruptions than before
        now();
        playSignal('warn');
        board.takePremove();
        board.premover = null; // decide about this move first
        board.show(chess.fen(), { last: uci, badge: { sq: uci.slice(2, 4), cls: 'blunder' } });
        // The warning names the problem; the better move stays hidden until the player asks or the review.
        const hidden = ['other', 'missedCapture', 'fork', 'pin'].includes(j.type) && /^(You|Better)/.test(j.text);
        talk.say(h('p', { className: 'warn' }, 'Wait, that is a serious mistake.'), h('p', {}, hidden ? 'There was something much stronger here.' : j.text.replace(/ Better was .*$/, '')),
          h('div', { className: 'row' }, button('Take it back', () => { undo(1); cur.assisted = true; keep(); draw(); guard(turn)(); }, 'primary small'),
            button('Keep it', () => guard(turn)(), 'small')));
        return;
      }
    }
    return turn();
  }

  function undo(n) { for (let i = 0; i < n; i++) { chess.undo(); cur.moves.pop(); } }
  function takeBack() { undo(2); cur.assisted = true; keep(); draw(); guard(turn)(); }

  async function showHint() {
    now();
    if (!hintList) {
      talk.say(h('p', { className: 'thinking' }, 'Looking', h('span', { className: 'dots' })));
      const fen = chess.fen(), line = await (before ?? engine.analyse(fen, signal));
      if (chess.fen() !== fen) return;
      hintList = coach.hints(fen, line); hintList.best = line.pv[0];
      cur.assisted = true; keep();
    }
    talk.say(h('p', { className: 'hint-step' }, `Hint ${hintStep + 1} of 3`), h('p', {}, hintList[hintStep]));
    now();
    if (hintStep === 2) { board.show(chess.fen(), { last: cur.moves.at(-1), arrows: [[hintList.best, 'hint']] }); hint.disabled = true; }
    hintStep = Math.min(2, hintStep + 1);
  }

  function askResign() {
    talk.say(h('p', {}, 'Resign this game?'), h('div', { className: 'row' },
      button('Resign', () => { leave.abort(); finish(cur.side === 'w' ? '0-1' : '1-0'); }, 'danger small'), button('Keep playing', () => { talk.say(h('p', {}, 'Your move.')); }, 'small')));
  }

  function finish(result, why) {
    now();
    stopClock();
    result ??= chess.isCheckmate() ? (chess.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2';
    const score = result === '1/2-1/2' ? 0.5 : (result === '1-0') === (cur.side === 'w') ? 1 : 0;
    const names = { w: 'You', b: `Club bot ${cur.opp}` };
    const game = { id: newId(), white: cur.side === 'w' ? names.w : names.b, black: cur.side === 'w' ? names.b : names.w, whiteElo: cur.side === 'w' ? null : cur.opp, blackElo: cur.side === 'b' ? null : cur.opp,
      result, date: new Date().toISOString().slice(0, 10), speed: clock ? `${clock.minutes} min` : '', opening: '', url: null, side: cur.side, startFen: cur.startFen, moves: cur.moves, added: false, analysis: null };
    const add = () => { game.added = true; keep(); go('review', game.id); };
    const old = S.level;
    if (!cur.assisted && cur.moves.length) { S.level = coach.newLevel(S.level, cur.opp, score); S.history.push({ t: Date.now(), level: S.level }); }
    if (cur.moves.length) S.games.unshift(game);
    S.current = null; keep();
    board.takePremove();
    board.movable = false; board.premover = null;
    for (const b of [hint, back, resign]) b.disabled = true;
    playSignal(score === 1 ? 'win' : 'end');
    const how = why ?? (!chess.isGameOver() ? 'You resigned.' : chess.isCheckmate() ? 'Checkmate.' : chess.isStalemate() ? 'Stalemate.' : chess.isThreefoldRepetition() ? 'The same position came up three times.' : chess.isInsufficientMaterial() ? 'Neither side has enough pieces left to checkmate.' : chess.isDrawByFiftyMoves() ? 'Fifty moves passed without a capture or pawn move.' : '');
    const diff = S.level - old;
    const d = h('dialog', { className: `result ${['lost', 'drawn', 'won'][score * 2]}` }, h('form', { method: 'dialog' },
      h('p', { className: 'result-title' }, ['You lost', 'Draw', 'You won'][score * 2]), h('p', { className: 'muted' }, how),
      cur.assisted ? h('p', {}, 'You had help this game, so your level stays the same.')
        : h('p', { className: 'level-change' }, h('span', {}, String(old)), html('span', 'arrow', '&rarr;'), h('strong', {}, String(S.level)), h('em', { className: diff >= 0 ? 'up' : 'down' }, `${diff >= 0 ? '+' : ''}${diff}`)),
      cur.moves.length > 0 && h('p', {}, 'Review this game and add it to your games?'),
      h('div', { className: 'row' }, cur.moves.length > 0 && h('button', { value: 'review', className: 'primary' }, 'Yes, review it'), h('button', { value: 'new' }, cur.moves.length ? 'No, new game' : 'New game'), h('button', { value: '' , className: 'link' }, 'Look at the board'))));
    d.addEventListener('close', () => { d.remove(); if (d.returnValue === 'review') add(); else if (d.returnValue === 'new') go('play'); });
    document.body.append(d);
    setTimeout(() => d.showModal(), 600);
    talk.say(h('p', {}, `${['You lost', 'Draw', 'You won'][score * 2]}. ${how}`), h('div', { className: 'row' }, cur.moves.length > 0 && button('Review and add this game', add, 'primary small'), button('New game', () => go('play'), 'small')));
  }
  draw();
  return turn();
}

// Numbered move pairs; `first` is the move number of the starting position.
function moveRows(sans, black = false, cell = san => h('span', { className: 'mv' }, san), first = 1) {
  const all = black ? [null, ...sans] : sans, rows = [];
  for (let i = 0; i < all.length; i += 2) {
    const li = h('li', {}, h('span', { className: 'no' }, `${first + i / 2}.`), all[i] === null ? h('span', { className: 'mv' }, '…') : cell(all[i], black ? i - 1 : i), i + 1 < all.length && cell(all[i + 1], black ? i : i + 1));
    rows.push(li);
  }
  return rows;
}

// ---------- Import ----------

function importScreen(signal) {
  const list = h('div', { className: 'pick' });
  let site = 'chesscom';
  const name = h('input', { name: 'user', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, required: true, placeholder: 'Your username' });
  const tabs = h('div', { className: 'tabs', role: 'tablist' });
  const online = h('form', { className: 'import-form' }, h('label', { className: 'field' }, h('span', {}, 'Username'), name),
    h('p', { className: 'small muted' }, 'Finds your latest public games, up to 30. No password needed. Your username is sent only to that site.'),
    h('button', { className: 'primary' }, 'Find my games'));
  const text = h('textarea', { rows: 7, spellcheck: false, placeholder: '[Event "…"]\n1. e4 e5 2. Nf3 …' }), file = h('input', { type: 'file', accept: '.pgn,.txt' }), who = h('input', { autocomplete: 'off', placeholder: 'Optional' });
  const pasted = h('form', { className: 'import-form', hidden: true },
    h('label', { className: 'field' }, h('span', {}, 'Open a PGN file'), file), h('label', { className: 'field' }, h('span', {}, 'Or paste PGN text'), text),
    h('label', { className: 'field' }, h('span', {}, 'Your name in these games'), who), h('button', { className: 'primary' }, 'Read games'));
  for (const [key, label] of [['chesscom', 'Chess.com'], ['lichess', 'Lichess'], ['pgn', 'PGN file or text']]) {
    const t = h('button', { type: 'button', role: 'tab', textContent: label, onclick: () => {
      site = key === 'pgn' ? site : key;
      for (const b of tabs.children) b.setAttribute('aria-selected', b === t);
      online.hidden = key === 'pgn'; pasted.hidden = key !== 'pgn';
    } });
    t.setAttribute('aria-selected', key === 'chesscom');
    tabs.append(t);
  }
  file.onchange = guard(async () => { if (file.files[0]) text.value = await file.files[0].text(); });
  online.onsubmit = guard(async e => {
    e.preventDefault();
    const submit = online.querySelector('button');
    submit.disabled = true; submit.textContent = 'Finding games…'; list.replaceChildren();
    try { await choose(await fetchGames(site, name.value, signal), name.value); } finally { submit.disabled = false; submit.textContent = 'Find my games'; }
  });
  pasted.onsubmit = guard(async e => { e.preventDefault(); await choose(text.value, who.value); });
  main.append(h('div', { className: 'import-head' }, h('h1', {}, 'Import games'), h('p', { className: 'lead' }, 'Bring in games from another site and review them here.')),
    h('section', { className: 'tile import-box' }, tabs, online, pasted), list);

  async function choose(pgn, user) {
    const { games, skipped } = await parseMany(pgn, user, S.games);
    signal.throwIfAborted();
    const reasons = Object.entries(skipped.reduce((n, r) => ({ ...n, [r]: (n[r] ?? 0) + 1 }), {})).map(([r, n]) => `${n} skipped: ${r}.`);
    toast([games.length ? `${games.length} new game${games.length > 1 ? 's' : ''} found.` : 'No new games found.', ...reasons].join(' '), games.length ? '' : 'bad');
    if (!games.length) return list.replaceChildren();
    const rows = games.map((g, i) => {
      const box = h('input', { type: 'checkbox', checked: i < 5 });
      const pick = h('select', { ariaLabel: 'Which side did you play?' }, h('option', { value: '' }, 'Which side were you?'), h('option', { value: 'w' }, `White, ${g.white}`), h('option', { value: 'b' }, `Black, ${g.black}`));
      pick.value = g.side ?? '';
      pick.onchange = () => { g.side = pick.value || null; row.querySelector('.chip').replaceWith(resultChip(g)); };
      const row = h('li', {}, h('label', { className: 'game-row' }, box, resultChip(g), h('span', { className: 'g-main' }, h('strong', {}, versus(g)), h('small', {}, gameDetail(g)))), !g.side && pick);
      return { g, box, pick, el: row };
    });
    const add = button('Import and review', () => {
      const chosen = rows.filter(r => r.box.checked);
      if (!chosen.length) return toast('Pick at least one game.', 'bad');
      if (chosen.some(r => !r.pick.value)) return toast('Choose which side you played in each picked game.', 'bad');
      const added = chosen.map(r => ({ ...r.g, side: r.pick.value, id: newId(), analysis: null }));
      addGames(added);
      added.length === 1 ? go('review', added[0].id) : go('review', added.map(g => g.id));
    }, 'primary');
    list.replaceChildren(h('div', { className: 'pick-head' }, h('h2', {}, 'Pick games to review'), add), h('ul', { className: 'games' }, rows.map(r => r.el)));
    list.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}

// Only games against real people count, and games against the bot that the player added.
const counts = g => g.added || !isBot(g.white) && !isBot(g.black);
const opponent = g => g.side === 'b' ? g.white : g.black;
const rated = (name, elo) => elo && !name.endsWith(` ${elo}`) ? `${name} (${elo})` : name; // the bot's name already has its level
const versus = g => `${rated(g.white, g.whiteElo)} vs ${rated(g.black, g.blackElo)}`;
const day = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d)) ? new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : d.includes('?') ? '' : d;
const gameDetail = g => [day(g.date), g.speed, g.opening, (n => `${n} move${n === 1 ? '' : 's'}`)(Math.ceil(g.moves.length / 2))].filter(Boolean).join(', ');
function outcome(g) {
  if (g.result === '1/2-1/2') return 'draw';
  if (!g.side || !['1-0', '0-1'].includes(g.result)) return 'none';
  return (g.result === '1-0') === (g.side === 'w') ? 'win' : 'loss';
}
const resultWord = g => ({ win: 'Won', loss: 'Lost', draw: 'Drawn', none: 'Played' })[outcome(g)];
function resultChip(g) {
  const o = outcome(g);
  const el = h('span', { className: `chip ${o}`, textContent: { win: 'W', loss: 'L', draw: '½', none: '·' }[o] });
  el.title = resultWord(g);
  return el;
}
// Newest first, also when older games come in later.
function addGames(games) {
  S.games = [...games, ...S.games].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  keep();
}
function finalFen(g) { const c = new Chess(g.startFen); for (const m of g.moves) c.move(toMove(m)); return c.fen(); }

// ---------- Review ----------

// Reviews from before the Chess.com limits get their new labels: this one when it is opened, the rest
// one by one after the page has loaded, because each takes a moment.
function relabel(game) {
  if (game.analysis?.v !== 2) return;
  try { game.analysis = coach.relabel(game); } catch { game.analysis = null; } // reviewed again when it is opened
}
async function relabelAll() {
  const old = S.games.filter(g => g.analysis?.v === 2);
  for (const g of old) { await new Promise(r => setTimeout(r, 100)); relabel(g); }
  if (old.length) keep();
}

async function review(signal, arg) {
  if (Array.isArray(arg)) return reviewMany(signal, arg);
  const game = S.games.find(g => g.id === (arg?.id ?? arg));
  if (!game) return gameList();
  if (!game.side) return askSide(game);
  relabel(game);
  if (!game.analysis) await analyseGame(game, signal);
  reviewGame(game, signal, arg.id && arg.at); // a plain id is text, and text has its own `at`
}

function askSide(game) {
  main.append(h('section', { className: 'welcome' }, h('h1', {}, 'Which side did you play?'), h('p', { className: 'lead' }, versus(game)),
    h('div', { className: 'choices two' }, [['w', game.white], ['b', game.black]].map(([s, n]) => h('button', { type: 'button', className: 'choice', onclick: () => { game.side = s; keep(); go('review', game.id); } },
      html('span', 'side-art', pieceSvg('k', s)), h('strong', {}, s === 'w' ? 'White' : 'Black'), h('span', {}, n))))));
}

// Half the processor, at most six engines, so the computer stays usable. They stay on from one game to the next.
function startEngines() {
  const helpers = Array.from({ length: Math.max(0, Math.min(6, Math.floor(cores / 2)) - 1) }, newWorker);
  return { all: [engine, ...helpers.map(createEngine)], stop() { for (const w of helpers) w.terminate(); } };
}

// Shows the game flicking past on the board while the engine works through it.
async function analyseGame(game, signal, heading = 'Analysing your game', stop = button('Cancel', () => go('review'), 'small'), team) {
  const c = new Chess(game.startFen), fens = [c.fen(), ...game.moves.map(m => { c.move(toMove(m)); return c.fen(); })];
  const board = new Board({ flipped: game.side === 'b' }), bar = h('div', { className: 'meter' }, h('span'));
  const count = h('p', { className: 'muted' });
  main.replaceChildren(h('section', { className: 'analysing' }, board.el, h('div', {}, h('h1', {}, heading), h('p', { className: 'lead' }, versus(game)), bar, count, stop)));
  const progress = n => {
    const i = Math.min(n, fens.length - 1);
    board.show(fens[i], { last: game.moves[i - 1] });
    count.textContent = `Move ${Math.ceil(i / 2)} of ${Math.ceil(game.moves.length / 2)}`;
    bar.firstChild.style.width = `${n / fens.length * 100}%`;
  };
  progress(0);
  const engines = team ?? startEngines();
  try {
    const lines = await analyseAll(fens, engines.all.map(e => async fen => studied.get(fen) ?? quickLook(e, fen, signal)), progress);
    game.analysis = await coach.confirm(game, lines, spots => {
      count.textContent = 'Checking the big moments again';
      return analyseAll(spots.map(i => fens[i]), engines.all.map(e => fen => e.analyse(fen, signal, 2, 'depth 15 movetime 400')), undefined, 1);
    });
  } finally { if (!team) engines.stop(); }
  game.analysis.best = game.analysis.best.map(pv => pv.slice(0, 8));
  keep();
}

async function reviewMany(signal, ids) {
  const games = S.games.filter(g => ids.includes(g.id));
  const engines = startEngines();
  try { for (const [i, g] of games.entries()) if (!g.analysis) await analyseGame(g, signal, `Analysing game ${i + 1} of ${games.length}`, undefined, engines); } finally { engines.stop(); }
  go('review');
}

function gameList() {
  const counted = S.games.filter(counts), others = S.games.filter(g => !counts(g)), done = counted.filter(g => g.analysis), waiting = counted.filter(g => !g.analysis && g.side), top = coach.weakSpots(done).themes;
  main.append(h('div', { className: 'import-head' }, h('h1', {}, 'Your games'),
    h('p', { className: 'lead' }, S.games.length ? 'Open a game to see every move rated and explained.' : 'No games yet. Play one here, or bring in your games from another site.')));
  if (!S.games.length) { main.append(h('div', { className: 'row' }, button('Play a game', () => go('play'), 'primary'), button('Import games', () => go('import')))); return; }
  if (top.length) main.append(h('section', { className: 'tile weak' }, h('h2', {}, `What costs you most in ${done.length} reviewed game${done.length > 1 ? 's' : ''}`),
    h('ol', {}, top.slice(0, 3).map(t => h('li', {}, h('strong', {}, coach.LABEL[t.id]), h('span', {}, times(t.count))))), button('See your weak spots', () => go('weak', 'work'), 'primary small')));
  if (waiting.length > 1) main.firstChild.append(button(`Review all ${waiting.length} waiting games`, () => go('review', waiting.map(g => g.id))));
  const list = games => h('ul', { className: 'games' }, games.map(g => {
    const acc = g.analysis?.accuracy[g.side];
    const del = iconButton('trash', 'Delete', () => {
      if (!del.classList.contains('danger')) { del.textContent = 'Delete for good?'; del.classList.add('danger'); return; }
      S.games = S.games.filter(x => x !== g); keep(); go('review');
    }, 'trash');
    return h('li', {}, h('button', { type: 'button', className: 'game-row', onclick: () => go('review', g.id) }, resultChip(g),
      h('span', { className: 'g-main' }, h('strong', {}, versus(g)), h('small', {}, gameDetail(g))),
      h('span', { className: 'g-acc' }, acc != null ? [h('strong', {}, `${acc}%`), h('small', {}, 'accuracy')] : h('small', {}, 'Not reviewed'))), !counts(g) && button('Add to your games', () => { g.added = true; keep(); go('review'); }, 'small'), del);
  }));
  if (counted.length) main.append(list(counted));
  if (others.length) main.append(h('details', { className: 'others', open: !counted.length }, h('summary', {}, `Games against the bot (${others.length})`), h('p', { className: 'muted small' }, 'These do not count in Your play unless you add them.'), list(others)));
}

function evalText(score) {
  if (score.mate !== undefined) return score.mate === 0 ? '#' : `M${Math.abs(score.mate)}`;
  const v = score.cp / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
}

function reviewGame(game, signal, start) {
  const c = new Chess(game.startFen), black = c.turn() === 'b', fens = [c.fen()], ms = [];
  const sans = game.moves.map(m => { const mv = c.move(toMove(m)); ms.push(mv); fens.push(c.fen()); return mv.san; });
  const A = game.analysis, me = game.side, opp = me === 'w' ? 'b' : 'w';
  const board = new Board({ flipped: me === 'b', onMove: tried }), cells = [];
  const name = s => s === 'w' ? game.white : game.black, elo = s => s === 'w' ? game.whiteElo : game.blackElo;
  const plates = { w: plate(name('w'), elo('w') ? String(elo('w')) : 'White', initial(name('w'))), b: plate(name('b'), elo('b') ? String(elo('b')) : 'Black', initial(name('b'))) };
  const bar = h('div', { className: 'evalbar' }, h('div', { className: 'fill' }), h('span', { className: 'num' }));
  if (me === 'b') bar.classList.add('flipped');
  const talk = coachBubble(), graph = h('div', { className: 'graph' }), actions = h('div', { className: 'row' });
  // `here` is the game position on the board. `alt` is the line being tried instead of the game: { from, list, n, back }.
  let at = 0, follow = null, here = 0, alt = null, thinking = new AbortController();
  const looks = new Map(), first = black ? 'b' : 'w', mover = i => i % 2 === 0 ? first : first === 'w' ? 'b' : 'w';

  const W = 400, H = 84, X = i => i / Math.max(1, A.evals.length - 1) * W, Y = v => H - v / 100 * H;
  const pts = A.evals.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`);
  const dots = A.moves.map((m, i) => coach.BAD.includes(m.cls) || m.cls === 'brilliant' || m.cls === 'great' ? `<circle class="dot ${m.cls}" cx="${X(i + 1)}" cy="${Y(A.evals[i + 1])}" r="4"><title>${sans[i]}: ${LABEL[m.cls]}</title></circle>` : '').join('');
  graph.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="White's winning chances through the game"><path class="area" d="M0 ${H}L${pts.join('L')}L${W} ${H}Z"/><path class="mid" d="M0 ${H / 2}H${W}"/><path class="now"/>${dots}</svg>`;
  graph.onclick = e => { const r = graph.getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * (A.evals.length - 1))); };

  const cell = (san, i) => {
    const m = A.moves[i], b = h('button', { type: 'button', className: `mv ${m.cls}`, onclick: () => show(i + 1) }, san);
    if (m.cls !== 'good' && m.cls !== 'excellent') b.insertAdjacentHTML('afterbegin', badgeHtml(m.cls));
    b.setAttribute('aria-label', `${san}, ${LABEL[m.cls]}`);
    cells[i] = b;
    return b;
  };

  // Report: accuracy and counts for both players.
  const counts = s => Object.fromEntries(coach.CLASSES.map(k => [k, A.moves.filter((m, i) => m.cls === k && (i % 2 === 0) === ((black ? 'b' : 'w') === s)).length]));
  const cw = counts('w'), cb = counts('b');
  const worst = A.moves.map((m, i) => ({ ...m, i })).filter(m => coach.BAD.includes(m.cls) && (m.i % 2 === 0) === ((black ? 'b' : 'w') === me))
    .sort((a, b) => (A.evals[a.i] - A.evals[a.i + 1]) * (me === 'w' ? 1 : -1) < (A.evals[b.i] - A.evals[b.i + 1]) * (me === 'w' ? 1 : -1) ? 1 : -1).slice(0, 3).sort((a, b) => a.i - b.i);
  const report = h('div', { className: 'report' },
    h('div', { className: 'accs' }, ['w', 'b'].map(s => h('div', { className: `acc-card ${s}${s === me ? ' me' : ''}` }, h('small', {}, s === me ? 'You' : name(s)), h('strong', {}, A.accuracy[s] != null ? `${A.accuracy[s]}` : '–'), h('small', {}, 'accuracy')))),
    h('table', { className: 'counts' }, h('caption', { className: 'visually-hidden' }, 'Moves by label'),
      h('thead', {}, h('tr', {}, h('th', {}, h('span', { className: 'visually-hidden' }, 'Label')), h('th', {}, name('w')), h('th', {}, name('b')))),
      h('tbody', {}, coach.CLASSES.map(k => h('tr', { className: k }, h('th', {}, html('span', 'lbl', `${badgeHtml(k)}${LABEL[k]}`)), h('td', {}, String(cw[k])), h('td', {}, String(cb[k])))))),
    worst.length ? h('div', { className: 'moments' }, h('h2', {}, 'Your key moments'), worst.map(m => h('button', { type: 'button', className: `moment ${m.cls}`, onclick: () => { view('moves'); show(m.i + 1); } },
      html('span', '', badgeHtml(m.cls)), h('span', {}, `Move ${moveNo(fens[m.i])}: ${sans[m.i]}`), h('small', {}, LABEL[m.cls])))) : h('p', { className: 'muted' }, 'No real mistakes from you this game. Well played.'),
    button('Step through the game', () => { view('moves'); show(1); }, 'primary wide'), button('Review again', () => { game.analysis = null; go('review', game.id); }, 'link small'));
  const rows = (list, make) => moveRows(list, black, make, moveNo(game.startFen));
  const sheet = h('div', { className: 'sheet-wrap' }, h('ol', { className: 'sheet' }, rows(sans, cell)));
  const nav = h('div', { className: 'navbar' }, iconButton('first', 'Start', () => show(0)), iconButton('prev', 'Back', () => step(-1)), iconButton('next', 'Forward', () => step(1)), iconButton('last', 'End', () => show(game.moves.length)));
  const moves = h('div', { className: 'moves-view' }, graph, talk, actions, sheet, nav);
  const tabs = h('div', { className: 'tabs', role: 'tablist' });
  const views = { report, moves };
  for (const [k, label] of [['report', 'Report'], ['moves', 'Moves']]) tabs.append(h('button', { type: 'button', role: 'tab', textContent: label, onclick: () => view(k) }));
  function view(k) {
    for (const [name, el] of Object.entries(views)) el.hidden = name !== k;
    for (const b of tabs.children) b.setAttribute('aria-selected', b.textContent.toLowerCase() === k);
  }

  arena(board, { top: plates[opp], bottom: plates[me], bar, panel: [h('div', { className: 'panel-head' }, h('h1', {}, 'Game review'),
    h('p', { className: 'small muted' }, `${resultWord(game)}, ${game.result}`, game.url ? [', ', h('a', { href: game.url, target: '_blank', rel: 'noreferrer' }, 'original game')] : null)), tabs, report, moves] });
  view('report');

  function step(d) {
    if (!alt) return show(at + d);
    if (alt.n + d <= alt.list.length) tryLine({ ...alt, n: alt.n + d });
  }
  function halt() { clearInterval(follow); follow = null; thinking.abort(); }
  // The pieces taken and the winning chances. `score` and `pct` are White's.
  function meter(fen, score, pct) {
    const { taken, lead } = material(fen);
    plates.w.update(taken.w, lead.w); plates.b.update(taken.b, lead.b);
    if (!score) return;
    bar.querySelector('.fill').style.height = `${pct}%`;
    bar.querySelector('.num').textContent = evalText(score);
    bar.classList.toggle('black-ahead', pct < 50);
  }
  function current(b) {
    for (const x of sheet.querySelectorAll('button')) x.toggleAttribute('aria-current', x === b);
    if (b) sheet.scrollTop = b.offsetTop - sheet.clientHeight / 2;
  }
  const verdict = (m, san, last) => [h('p', { className: `verdict ${m.cls}` }, html('span', '', badgeHtml(m.cls)), `${san} ${VERDICT[m.cls]}`),
    h('p', {}, m.text.replace(/^\S+ is [^.]*\.\s*/, '') || '\u00a0'), h('p', { className: 'small muted' }, last)];
  const whose = i => mover(i) === me ? 'Your move' : `${name(mover(i))}'s move`;

  function show(i, sound = true) {
    halt();
    if (alt) { alt = null; sheet.firstChild.replaceChildren(...rows(sans, (_, n) => cells[n])); }
    const prevAt = at;
    at = here = Math.min(Math.max(i, 0), game.moves.length);
    const m = A.moves[at - 1], played = game.moves[at - 1];
    const arrows = m && !['best', 'brilliant', 'great', 'book'].includes(m.cls) && m.best ? [[m.best, 'best']] : [];
    board.show(fens[at], { last: played, arrows, badge: m && { sq: played.slice(2, 4), cls: m.cls } }, Math.abs(at - prevAt) === 1);
    if (sound && at === prevAt + 1) playMove(ms[at - 1]);
    board.movable = true;
    meter(fens[at], A.scores[at], A.evals[at]);
    graph.querySelector('.now').setAttribute('d', `M${X(at)} 0V${H}`);
    actions.replaceChildren();
    if (!m) talk.say(h('p', {}, at ? '' : 'The starting position. Step forward to see each move rated. You can also play a different move on the board at any time.'));
    else {
      talk.say(...verdict(m, sans[at - 1], whose(at - 1)));
      if (m.best && m.best !== played && m.cls !== 'book') actions.append(button('Best move', guard(async () => {
        // Take the move back first, then play the best one, so you see the difference.
        rewind([]);
        board.movable = false; actions.replaceChildren();
        await new Promise(r => setTimeout(r, 450));
        if (!signal.aborted && !alt && here === i - 1) tried(m.best);
      }), 'small'));
      if (A.best[at]?.length) actions.append(button('Show follow-up', () => followUp(), 'small'));
      if (coach.BAD.includes(m.cls) || m.cls === 'inaccuracy') actions.append(button('Retry', () => retry(at - 1), 'small primary'));
      actions.append(button('Try another', () => {
        rewind([]);
        talk.say(h('p', { className: 'hint-step' }, `What instead of ${sans[at - 1]}?`), h('p', {}, 'Play any move on the board to see how good it is.'));
        actions.replaceChildren(button('Back to the game', () => show(at, false), 'small'));
      }, 'small'));
    }
    current(cells[at - 1]);
  }
  // Puts the position before the current move on the board, ready for a different move.
  function rewind(arrows) {
    halt();
    here = at - 1;
    board.show(fens[here], { arrows });
    board.movable = true;
    meter(fens[here], A.scores[here], A.evals[here]);
  }
  function tried(uci) {
    // Give the arrow keys back to the review after a mouse move.
    if (document.activeElement.matches('.sq:not(:focus-visible)')) document.activeElement.blur();
    if (!alt && uci === game.moves[here]) { at = here; return show(here + 1); }
    const { from, back } = alt ?? { from: here, back: at }, list = alt ? alt.list.slice(0, alt.n) : [];
    const c = new Chess(list.at(-1)?.fen ?? fens[from]), mv = c.move(toMove(uci));
    playMove(mv);
    tryLine({ from, back, list: [...list, { uci, san: mv.san, fen: c.fen() }], n: list.length + 1 });
  }
  // Shows move `n` of a line that was not played in the game, and rates it like the others.
  const tryLine = guard(async next => {
    const { from, list, n, back } = next;
    if (!n) return show(from, false);
    halt();
    thinking = new AbortController();
    alt = next; at = here = from;
    const stop = AbortSignal.any([signal, thinking.signal]), x = list[n - 1], prev = list[n - 2]?.fen ?? fens[from], turn = new Chess(x.fen).turn(), side = mover(from + n - 1);
    const look = async fen => { if (!looks.has(fen)) looks.set(fen, await quickLook(engine, fen, stop)); return looks.get(fen); };
    const draw = () => {
      let now;
      sheet.firstChild.replaceChildren(...rows([...sans.slice(0, from), ...list.map(y => y.san)], (san, i) => {
        if (i < from) return cells[i];
        const y = list[i - from], b = h('button', { type: 'button', className: `mv alt ${y.cls ?? ''}`, onclick: () => tryLine({ ...next, n: i - from + 1 }) }, san);
        if (y.cls && y.cls !== 'good' && y.cls !== 'excellent') b.insertAdjacentHTML('afterbegin', badgeHtml(y.cls));
        if (y === x) now = b;
        return b;
      }));
      current(now);
    };
    const leave = button('Back to the game', () => show(back, false), 'small');
    board.show(x.fen, { last: x.uci });
    board.movable = true;
    meter(x.fen);
    graph.querySelector('.now').setAttribute('d', `M${X(from)} 0V${H}`);
    talk.say(h('p', { className: 'thinking' }, `Checking ${x.san}`, h('span', { className: 'dots' })));
    actions.replaceChildren(leave);
    draw();

    // From a game position, use the review's own numbers, so the two never disagree.
    const known = n === 1 && A.best[from]?.length && { score: side === 'w' ? A.scores[from] : coach.neg(A.scores[from]), pv: A.best[from] };
    const before = known || await look(prev), after = await look(x.fen);
    const m = coach.classify(prev, x.uci, before, after, n > 1 ? list[n - 2].cls : A.moves[from - 1]?.cls, side !== me), win = winPct(after.score);
    x.cls = m.cls;
    // A good move of yours always gets a reason.
    if (side === me && after.pv.length && /^[^.]*\.$/.test(m.text)) m.text += ` ${coach.reason(prev, { score: coach.neg(after.score), pv: [x.uci, ...after.pv] })}`;
    meter(x.fen, turn === 'w' ? after.score : coach.neg(after.score), turn === 'w' ? win : 100 - win);
    board.show(x.fen, { last: x.uci, badge: { sq: x.uci.slice(2, 4), cls: m.cls }, arrows: ['best', 'brilliant', 'great', 'book'].includes(m.cls) ? [] : [[before.pv[0], 'best']] });
    talk.say(...verdict(m, x.san, n === 1 && sans[from] ? `In the game, ${sans[from]} ${VERDICT[A.moves[from].cls]}.` : whose(from + n - 1)));
    const reply = after.pv[0];
    if (reply) actions.prepend(button(`Play ${new Chess(x.fen).move(toMove(reply)).san}`, () => tried(reply), 'small primary'));
    draw(); // last, because a longer message makes the list shorter
  });
  // Plays the engine's best line from the current position, then returns.
  function followUp() {
    halt();
    board.movable = false;
    const line = A.best[at], cc = new Chess(fens[at]), base = at;
    let k = 0;
    follow = setInterval(() => {
      if (k >= line.length || at !== base) { clearInterval(follow); follow = null; return; }
      const mv = cc.move(toMove(line[k++]));
      board.show(cc.fen(), { last: mv.from + mv.to, arrows: [] });
      playMove(mv);
    }, 750);
    actions.replaceChildren(button('Back to the game', () => show(at, false), 'small'));
  }
  function retry(i) {
    halt();
    exercise(signal, { fen: fens[i], title: 'Find a better move', prompt: `${sans[i]} was played here. What is better?`, explanation: A.moves[i].text,
      done: button('Back to review', () => { reviewGame(game, signal); }, 'small') });
  }
  addEventListener('keydown', e => {
    if (e.target.closest?.('input, textarea, select, .board')) return;
    const to = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), Home: () => show(0), End: () => show(game.moves.length) }[e.key];
    if (!to || !moves.isConnected) return;
    e.preventDefault();
    if (views.moves.hidden) view('moves');
    to();
  }, { signal });
  show(start ?? 0);
  if (start) view('moves');
}

// ---------- Exercises: one position, one good move ----------

// `answers` (uci list) is for positions where theory, not the engine, decides the right move.
function exercise(signal, { fen, title, prompt, explanation, answers, done, onResult = () => {}, onFixed = () => {}, top }) {
  const side = new Chess(fen).turn(), talk = coachBubble();
  const reveal = button('Show answer', guard(async () => {
    const line = answers ? { pv: answers.slice(0, 1) } : await engine.analyse(fen, signal);
    if (first) { first = false; onResult(false); }
    solved(line, 'The answer: ');
  }), 'small');
  const board = new Board({ flipped: side === 'b', onMove: guard(answer) });
  let first = true;
  arena(board, { top: top ?? h('div', { className: 'plate quiet' }, h('strong', {}, title)), bottom: h('div', { className: 'plate quiet' }, h('span', { className: `to-move ${side}` }), h('span', {}, side === 'w' ? 'White to move' : 'Black to move')),
    panel: [h('div', { className: 'panel-head' }, h('h1', {}, title)), talk, h('div', { className: 'row' }, reveal, done)] });
  talk.say(h('p', {}, prompt));
  board.show(fen, {}, false); board.movable = true;

  // `uci` is the player's own move, or missing when the answer was shown.
  function solved(line, lead, uci) {
    const good = !!uci, move = uci ?? line.pv[0];
    board.movable = false; reveal.hidden = true;
    board.show(afterMove(fen, move), { last: move, badge: good && { sq: move.slice(2, 4), cls: 'excellent' } });
    board.el.classList.remove('wrong'); board.el.classList.toggle('right', good);
    talk.say(h('p', { className: good ? 'verdict best' : 'verdict' }, good ? html('span', '', badgeHtml('excellent')) : null, `${lead}${coach.sanLine(fen, line.pv)}`), explanation ? h('p', {}, explanation) : null);
    done.classList.add('primary');
  }
  async function answer(uci) {
    reveal.disabled = true;
    const c = new Chess(fen), mv = c.move(toMove(uci));
    board.show(c.fen(), { last: uci });
    playMove(mv);
    talk.say(h('p', { className: 'thinking' }, 'Checking', h('span', { className: 'dots' })));
    const tried = await tryMove(fen, uci, signal), ok = answers ? answers.includes(uci) : tried.ok;
    const before = answers && ok ? { ...tried.before, pv: [uci] } : tried.before;
    reveal.disabled = false;
    if (first) { first = false; onResult(ok); } else if (ok) onFixed();
    if (ok) { playSignal('good'); return solved(before, uci === tried.before.pv[0] || answers ? 'Correct. ' : 'Correct, that works too. Main line: ', uci); }
    playSignal('bad');
    board.show(c.fen(), { last: uci, badge: { sq: uci.slice(2, 4), cls: 'miss' } });
    const j = coach.judge(fen, uci, tried.before, tried.after);
    // Say what goes wrong without giving the answer away.
    const why = /^(You|Better)/.test(j.text ?? 'You') ? 'There is something stronger.' : j.text.replace(/ Better was .*$/, '');
    talk.say(h('p', { className: 'verdict mistake' }, `${mv.san} is not it.`), h('p', {}, `${why} Try again.`));
    board.el.classList.remove('wrong'); board.el.getBoundingClientRect(); board.el.classList.add('wrong');
    setTimeout(() => { if (!reveal.hidden) { board.show(fen); board.movable = true; } }, 1200);
  }
}

async function tryMove(fen, uci, signal) {
  const before = await engine.analyse(fen, signal), after = await engine.analyse(afterMove(fen, uci), signal);
  return { before, after, ok: coach.solves(uci, before, after) };
}

// ---------- How you play ----------

const times = n => `${n} time${n > 1 ? 's' : ''}`;

// Checks games one by one and keeps each as soon as it is done, so stopping loses nothing.
async function checkGames(signal, games) {
  const left = h('p', { className: 'muted' }), stop = h('div', {}, left, button('Stop and see what you have', () => go('weak'), 'small'));
  const engines = startEngines(), start = performance.now();
  try {
    for (const [i, g] of games.entries()) {
      const minutes = Math.ceil((performance.now() - start) / i * (games.length - i) / 60000);
      if (i > 2) left.textContent = `About ${minutes} minute${minutes > 1 ? 's' : ''} left. You can stop now and go on later.`;
      await analyseGame(g, signal, games.length > 1 ? `Checking game ${i + 1} of ${games.length}` : 'Checking your game', stop, engines);
    }
  } finally { engines.stop(); }
  go('weak');
}

// Two sides of the same games: what the player does well, and what to work on.
function weak(signal, tab = 'well') {
  const counted = S.games.filter(counts), w = coach.weakSpots(counted), top = w.themes[0];
  const waiting = counted.filter(g => g.side && !g.analysis?.phases), old = waiting.filter(g => g.analysis).length; // reviews without phases are from before the better brilliant moves
  const most = top?.count > 1 && `You lose most to ${SPOTS[top.id].say}`, worst = w.weakest && `play worst in the ${w.weakest.id}`;
  main.append(h('div', { className: 'import-head' }, h('h1', {}, 'How you play'),
    h('p', { className: 'lead' }, !w.games ? 'Bring in your games. You will see your best games and moves, and the mistakes that cost you most, with puzzles on exactly those.'
      : tab === 'well' ? 'Your best games, your best moves, and where you score most.'
      : most && worst ? `${most}, and you ${worst}.` : most ? `${most}.` : worst ? `You ${worst}.` : 'No clear weak spot yet. More games will show it.')));
  const unchecked = waiting.length ? h('section', { className: 'tile' }, h('p', {}, [waiting.length > old && `${waiting.length - old} of your games ${waiting.length - old > 1 ? 'are' : 'is'} not checked yet. `, old > 0 && `${old} ${old > 1 ? 'were' : 'was'} checked with the old move ratings.`]), button(waiting.length > 1 ? 'Check them now' : 'Check it now', guard(() => checkGames(signal, waiting)), 'small')) : null;
  if (!w.games) return main.append(...[unchecked, findGames(signal)].filter(Boolean));

  const practise = (id, text = 'Practise') => button(text, () => go('puzzles', { id }), 'primary small');
  const moment = m => {
    const g = S.games.find(x => x.id === m.game);
    return button(`${m.no ?? moveNo(m.fen)}${g.side === 'w' ? '.' : '...'} ${m.san} against ${opponent(g)}`, () => go('review', { id: g.id, at: m.ply + 1 }), 'link');
  };
  const best = coach.strengths(counted), game = id => S.games.find(g => g.id === id), many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const figure = (value, label) => h('div', {}, h('strong', {}, String(value)), h('span', {}, label));
  const record = r => `${r.won} won${r.drawn ? `, ${r.drawn} drawn` : ''}, ${r.games - r.won - r.drawn} lost`;
  const row = (title, r) => h('li', {}, h('div', {}, h('strong', {}, title), h('small', {}, r.games ? `${many(r.games, 'game')}: ${record(r)}` : 'No games yet')), r.accuracy !== null && h('span', {}, `${r.accuracy}%`));
  const well = () => [
    h('div', {}, h('section', { className: 'tile' }, h('h2', {}, 'Your best games'),
      best.best.length ? h('ul', { className: 'best-games' }, best.best.map(id => { const g = game(id); return h('li', {}, h('button', { type: 'button', className: 'game-row', onclick: () => go('review', id) }, resultChip(g),
        h('span', { className: 'g-main' }, h('strong', {}, `${resultWord(g)} against ${opponent(g)}`), h('small', {}, gameDetail(g))), h('span', { className: 'g-acc' }, h('strong', {}, `${g.analysis.accuracy[g.side]}%`), h('small', {}, 'accuracy')))); }))
        : h('p', { className: 'muted' }, 'Games of ten moves or more show up here, the most accurate first.')),
    h('section', { className: 'tile' }, h('h2', {}, 'Your best moves'),
      best.shine && h('p', {}, `Your brightest game: ${[best.shine.brilliant && `${best.shine.brilliant} brilliant`, best.shine.great && `${best.shine.great} great`].filter(Boolean).join(' and ')} against ${opponent(game(best.shine.id))}. `, button('Open it', () => go('review', best.shine.id), 'link')),
      best.moments.length ? h('ul', { className: 'best-moves' }, best.moments.map(m => h('li', {}, html('span', '', badgeHtml(m.cls)), moment(m), h('small', { className: 'muted' }, LABEL[m.cls]))))
        : h('p', { className: 'muted' }, 'No brilliant or great moves yet. A brilliant move is a good sacrifice, a great one is the only good move.'))),
    h('section', { className: 'tile' }, h('h2', {}, 'White, Black and openings'), h('ul', { className: 'rows' }, row('With White', best.w), row('With Black', best.b), best.openings.map(o => row(o.name, o))),
      h('p', { className: 'small muted' }, best.openings.length ? 'Your best openings are the ones where you score most. The percentage is your accuracy.' : 'Play an opening twice and it shows up here. The percentage is your accuracy.')),
  ];
  const work = () => [
      w.themes.length || w.other ? h('section', { className: 'tile' }, h('h2', {}, 'What costs you most'), h('ol', {}, w.themes.slice(0, 5).map(t => {
        const bar = h('div', { className: 'meter' }, h('span'));
        bar.firstChild.style.width = `${t.cost / top.cost * 100}%`;
        return h('li', {}, h('div', { className: 'spot-head' }, h('div', {}, h('h3', {}, coach.LABEL[t.id]), h('span', { className: 'muted small' }, times(t.count))), practise(t.id)),
          bar, h('p', { className: 'small' }, SPOTS[t.id].tip), h('div', { className: 'spot-moments small' }, h('span', { className: 'muted' }, 'See it: '), t.moments.map(moment)));
      }), w.other ? h('li', {}, h('h3', {}, 'Other mistakes'), h('p', { className: 'small' }, `${times(w.other.count)} there was a better move, without one clear reason.`), h('div', { className: 'spot-moments small' }, h('span', { className: 'muted' }, 'See it: '), w.other.moments.map(moment))) : null)) : null,
      h('section', { className: 'tile' }, h('h2', {}, 'Each part of the game'), h('div', { className: 'phases' }, w.phases.map(p =>
        h('div', { className: `acc-card${p === w.weakest ? ' me' : ''}` }, h('small', {}, p.id[0].toUpperCase() + p.id.slice(1)), h('strong', {}, p.accuracy === null ? '–' : String(p.accuracy)), h('small', {}, p.accuracy === null ? 'too few moves' : 'accuracy'),
          p.id === 'opening' ? button('Learn', () => go('openings'), 'small') : practise(p.id))))),
  ];
  const tabs = h('div', { className: 'tabs', role: 'tablist' }, [['well', 'What you do well'], ['work', 'What to work on']].map(([key, label]) => {
    const t = h('button', { type: 'button', role: 'tab', textContent: label, onclick: () => go('weak', key) });
    t.setAttribute('aria-selected', key === tab);
    return t;
  }));
  main.append(h('section', { className: 'tile figures' }, figure(many(best.all.games, 'game'), record(best.all)), figure(best.all.accuracy === null ? '–' : `${best.all.accuracy}%`, 'average accuracy'),
    figure(best.brilliant, `brilliant move${best.brilliant === 1 ? '' : 's'}`), figure(best.great, `great move${best.great === 1 ? '' : 's'}`)), tabs);
  const [left, right] = tab === 'well' ? well() : work();
  main.append(w.games < 5 ? h('p', { className: 'muted small' }, 'With more games this gets more reliable.') : '',
    h('div', { className: 'spots' }, left, h('div', {}, right,
        unchecked, findGames(signal))));
}

// Username first, then how many games to check.
function findGames(signal) {
  const box = h('section', { className: 'tile find' }), tabs = h('div', { className: 'tabs', role: 'tablist' }), sites = { chesscom: 'Chess.com', lichess: 'Lichess' };
  const name = h('input', { name: 'user', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, required: true, placeholder: 'Your username', value: S.account.user });
  let site = S.account.site;
  const mark = () => { for (const b of tabs.children) b.setAttribute('aria-selected', b.textContent === sites[site]); };
  for (const [key, label] of Object.entries(sites)) tabs.append(h('button', { type: 'button', role: 'tab', textContent: label, onclick: () => { site = key; mark(); } }));
  mark();
  const submit = h('button', { className: 'primary' }, 'Find my games'), form = h('form', { className: 'import-form' }, h('label', { className: 'field' }, h('span', {}, 'Username'), name),
    h('p', { className: 'small muted' }, 'Finds your public games against real people, up to the latest 2,000. No password needed. Your username is sent only to that site.'),
    h('div', { className: 'row' }, submit, button('I have a PGN file', () => go('import'), 'link')));
  form.onsubmit = guard(async e => {
    e.preventDefault();
    submit.disabled = true; submit.textContent = 'Finding games…';
    try {
      const text = await fetchGames(site, name.value, signal, 2000);
      const { games } = await parseMany(text, name.value, S.games, n => { submit.textContent = `Reading games… ${n}`; });
      signal.throwIfAborted();
      const ready = games.filter(g => g.side && g.moves.length >= 10); // shorter ones were abandoned
      S.account = { site, user: name.value.trim() }; keep();
      if (!ready.length) return toast('No new games found.', 'bad');
      const start = n => guard(() => { const chosen = ready.slice(0, n).map(g => ({ ...g, id: newId(), added: false, analysis: null })); addGames(chosen); return checkGames(signal, chosen); });
      box.replaceChildren(h('h2', {}, `${ready.length} new game${ready.length > 1 ? 's' : ''} found`), h('p', {}, 'How many should the coach check?'),
        h('div', { className: 'row' }, [10, 50, 100, 300].filter(n => n < ready.length).map(n => button(String(n), start(n))), button(`All ${ready.length}`, start(ready.length))),
        h('p', { className: 'small muted' }, 'Newest games first. Each one takes a few seconds. You can stop at any time and go on later.'));
    } finally { submit.disabled = false; submit.textContent = 'Find my games'; }
  });
  box.append(h('h2', {}, S.games.some(g => counts(g) && g.analysis) ? 'Add more games' : 'Where do you play?'), tabs, form);
  return box;
}

// ---------- Puzzles ----------

const puzzleLevel = () => S.tactics.level ?? Math.min(2500, Math.max(400, S.level ?? 800));

const puzzleTop = (title, note, spot) => h('div', { className: 'plate quiet puzzle-top' }, h('strong', {}, spot ? `Practice: ${(coach.LABEL[spot.id] ?? spot.id).toLowerCase()}` : title),
  spot ? button('Back to weak spots', () => go('weak', 'work'), 'link') : h('span', { className: 'muted small' }, note));

// Puzzles you missed come back first, then new ones at your level. `spot` gives only new ones for one weak spot.
async function puzzles(signal, spot) {
  const now = Date.now(), again = () => go('puzzles', spot);
  const due = spot ? [] : S.puzzles.filter(p => !p.done && p.due <= now).sort((a, b) => a.due - b.due);
  if (!due.length) {
    const all = await loadTactics();
    signal.throwIfAborted();
    const z = choose(spot ? forSpot(all, spot.id) : all, puzzleLevel(), S.tactics.done);
    if (z) return tactic(signal, z, again, spot);
    if (spot) return main.append(h('section', { className: 'welcome' }, h('div', {}, h('h1', {}, 'All solved'), h('p', { className: 'lead' }, 'You have solved every puzzle for this weak spot.'), button('Back to weak spots', () => go('weak', 'work'), 'primary'))));
    main.append(h('section', { className: 'welcome' }, h('h1', {}, 'All solved'), h('p', { className: 'lead' }, 'You have solved every puzzle.'), button('Play a game', () => go('play'), 'primary')));
    return;
  }
  const p = due[0], next = button('Next puzzle', () => {
    if (p.due <= now) { p.due = Date.now(); keep(); } // skipped: goes to the back of the queue
    again();
  }, 'small');
  const top = puzzleTop('A puzzle you missed', `${due.length} to repeat, streak of ${S.streak}`);
  exercise(signal, {
    fen: p.fen, title: 'Puzzle', top, done: next,
    prompt: 'You went wrong in this position before. Find the best move.',
    onResult: ok => { Object.assign(p, coach.schedule(p, ok, Date.now())); S.streak = ok ? S.streak + 1 : 0; if (ok) S.solved++; keep(); },
    onFixed: () => { p.due = Date.now() + 864e5; keep(); }, // solved after a miss: back tomorrow, not today
  });
}

// A puzzle with a known solution, often several moves long.
async function tactic(signal, z, again, spot) {
  const c = new Chess(z.fen), side = c.turn() === 'w' ? 'b' : 'w', talk = coachBubble(), level = puzzleLevel();
  const board = new Board({ flipped: side === 'b', onMove: guard(onMove) });
  const pause = async ms => { await new Promise(r => setTimeout(r, ms)); signal.throwIfAborted(); };
  const reveal = button('Show answer', guard(showAnswer), 'small'), next = button('Next puzzle', again, 'small');
  let i = 0, start, scored = false, change = '';
  arena(board, { top: puzzleTop('Puzzle', `Your puzzle level ${level}, streak of ${S.streak}`, spot),
    bottom: h('div', { className: 'plate quiet' }, h('span', { className: `to-move ${side}` }), h('span', {}, `You play ${side === 'w' ? 'White' : 'Black'}`)),
    panel: [h('div', { className: 'panel-head' }, h('h1', {}, 'Puzzle')), talk, h('div', { className: 'row' }, reveal, next)] });

  function play(uci, badge) {
    const m = c.move(toMove(uci));
    i++;
    board.show(c.fen(), { last: uci, badge: badge && { sq: uci.slice(2, 4), cls: badge } });
    playMove(m);
  }
  // Only the first try counts for the level.
  function score(ok) {
    if (scored) return;
    scored = true;
    S.tactics.level = coach.newLevel(level, z.rating, ok ? 1 : 0);
    S.tactics.done.push(z.id);
    S.streak = ok ? S.streak + 1 : 0;
    if (ok) S.solved++;
    else if (!S.puzzles.some(p => p.fen === start)) S.puzzles.push({ fen: start, stage: 0, due: Date.now() + 864e5, done: false });
    const diff = S.tactics.level - level;
    change = `Your puzzle level: ${S.tactics.level} (${diff >= 0 ? '+' : ''}${diff}).${ok ? '' : ' This one comes back tomorrow.'}`;
    keep();
  }
  function ready(...text) { talk.say(...text); board.movable = true; reveal.disabled = false; }
  function finish(good) {
    reveal.hidden = true;
    next.classList.add('primary');
    if (good) { playSignal('good'); board.el.classList.add('right'); }
    talk.say(h('p', { className: good ? 'verdict best' : 'verdict' }, good ? html('span', '', badgeHtml('excellent')) : null, good ? 'Correct.' : 'That was the answer.'),
      h('p', {}, `${z.kind}. Puzzle rating ${z.rating}.`), h('p', { className: 'muted small' }, change));
  }
  async function onMove(uci) {
    reveal.disabled = true;
    const after = new Chess(c.fen());
    after.move(toMove(uci));
    if (uci !== z.moves[i] && !after.isCheckmate()) { // any checkmate is right
      score(false);
      playSignal('bad');
      board.show(after.fen(), { last: uci, badge: { sq: uci.slice(2, 4), cls: 'miss' } });
      talk.say(h('p', { className: 'verdict mistake' }, `${after.history().at(-1)} is not it.`), h('p', {}, 'Try again.'));
      await pause(1000);
      board.show(c.fen(), { last: z.moves[i - 1] });
      return ready(h('p', { className: 'verdict mistake' }, `${after.history().at(-1)} is not it.`), h('p', {}, 'Try again.'));
    }
    play(uci, 'excellent');
    if (c.isCheckmate() || i >= z.moves.length) { score(true); return finish(true); }
    talk.say(h('p', { className: 'verdict best' }, html('span', '', badgeHtml('excellent')), 'Good.'));
    await pause(600);
    play(z.moves[i]);
    ready(h('p', {}, 'Good. Now find the next move.'));
  }
  async function showAnswer() {
    score(false);
    board.movable = false; reveal.hidden = true;
    while (i < z.moves.length) { play(z.moves[i]); await pause(700); }
    finish(false);
  }

  board.show(c.fen(), {}, false);
  reveal.disabled = true;
  talk.say(h('p', {}, 'Watch the last move.'));
  await pause(600);
  play(z.moves[0]);
  start = c.fen();
  ready(h('p', {}, 'Your turn. Find the best move.'));
}

// ---------- Lessons ----------

const GOAL = { mate: 'Goal: checkmate.', promote: 'Goal: promote the pawn safely.', draw: 'Goal: hold the draw.' };

function lessons(signal, arg) {
  if (!arg) {
    main.append(h('div', { className: 'import-head' }, h('h1', {}, 'Lessons'), h('p', { className: 'lead' }, 'Short lessons you play on the board, from first checkmates to the endings every strong player knows.')));
    main.append(h('ul', { className: 'lessons' }, LESSONS.map(l => h('li', {}, h('button', { type: 'button', className: S.lessons.includes(l.id) ? 'done' : '', onclick: () => go('lessons', { l, step: 0 }) },
        miniBoard(l.steps[0].fen, l.steps[0].fen.split(' ')[1] === 'b'), h('span', { className: 'l-text' }, h('strong', {}, l.title), h('span', {}, l.intro), h('small', {}, S.lessons.includes(l.id) ? 'Done' : `${l.level}, ${l.steps.length} step${l.steps.length > 1 ? 's' : ''}`)))))));
    return;
  }
  const { l, step } = arg, s = l.steps[step], last = step === l.steps.length - 1;
  const advance = button(last ? 'Finish lesson' : 'Next step', () => {
    if (!last) return go('lessons', { l, step: step + 1 });
    if (!S.lessons.includes(l.id)) S.lessons.push(l.id);
    keep(); toast(`Lesson done: ${l.title}.`); go('lessons');
  }, 'small');
  const title = l.title, prompt = `${step ? '' : l.intro + ' '}${s.text}`;
  const top = h('div', { className: 'plate quiet' }, h('strong', {}, l.title), h('span', { className: 'steps' }, l.steps.map((_, i) => h('i', { className: i < step ? 'done' : i === step ? 'now' : '' }))));
  advance.hidden = true;
  if (s.goal === 'find') return exercise(signal, { fen: s.fen, title, prompt, top, answers: s.answers, explanation: s.why, done: advance, onResult: () => { advance.hidden = false; } });
  return playOut(signal, s, title, prompt, advance, top);
}

function playOut(signal, s, title, prompt, advance, top) {
  const c = new Chess(s.fen), me = c.turn(), talk = coachBubble();
  const board = new Board({ flipped: me === 'b', onMove: guard(move) });
  let count = 0;
  arena(board, { top, bottom: h('div', { className: 'plate quiet' }, h('span', { className: `to-move ${me}` }), h('strong', {}, GOAL[s.goal])),
    panel: [h('div', { className: 'panel-head' }, h('h1', {}, title)), talk, h('div', { className: 'row' }, button('Show a good move', guard(async () => {
      if (!board.movable) return;
      const fen = c.fen(), line = await engine.analyse(fen, signal);
      if (c.fen() === fen) board.show(fen, { arrows: [[line.pv[0], 'hint']] });
    }), 'small'), button('Start over', () => { c.load(s.fen); count = 0; ready(); talk.say(h('p', {}, prompt)); }, 'small'), advance)] });
  talk.say(h('p', {}, prompt));
  function ready(last) { board.show(c.fen(), { last }); board.movable = true; }
  function success(text) { board.movable = false; playSignal('win'); board.el.classList.add('right'); talk.say(h('p', { className: 'verdict best' }, html('span', '', badgeHtml('best')), text)); advance.hidden = false; advance.classList.add('primary'); }

  async function move(uci) {
    const fen = c.fen(), played = c.move(toMove(uci));
    board.show(c.fen(), { last: uci }); playMove(played);
    if (c.isCheckmate()) return success('Checkmate. Well done.');
    if (c.isDraw()) return s.goal === 'draw' ? success('Draw. You held it.') : slip(fen, c.isStalemate() ? 'That is stalemate, so the game is only drawn.' : 'That is a draw, and the win is gone.');
    talk.say(h('p', { className: 'thinking' }, 'Thinking', h('span', { className: 'dots' })));
    const reply = await engine.analyse(c.fen(), signal), chances = 100 - winPct(reply.score);
    if (c.history().at(-1) !== played.san) return;
    if (chances < (s.goal === 'draw' ? 25 : 75)) return slip(fen, `${played.san} ${s.goal === 'draw' ? 'lets your opponent win' : 'lets the win slip away'}.`);
    if (s.goal === 'promote' && played.promotion) return success('Promoted, and still winning. Well done.');
    if (s.goal === 'draw' && ++count >= s.moves) return success(`You held for ${s.moves} moves. Well done.`);
    await new Promise(r => setTimeout(r, 300));
    const rm = c.move(toMove(reply.pv[0]));
    playMove(rm);
    talk.say(h('p', {}, s.goal === 'draw' ? `${s.moves - count} more to hold.` : 'Keep going.'));
    if (c.isDraw()) { board.show(c.fen()); return s.goal === 'draw' ? success('Draw. You held it.') : slip(fen, 'That is a draw, and the win is gone.'); }
    ready(reply.pv[0]);
  }
  function slip(fen, text) {
    playSignal('bad');
    talk.say(h('p', { className: 'verdict mistake' }, text), h('p', {}, 'Try a different move.'));
    while (c.fen() !== fen) c.undo();
    setTimeout(ready, 400);
  }
  ready();
}

// ---------- Openings ----------

const lineId = (o, l) => `${o.id}/${l.name}`;

function openings(signal, arg) {
  if (arg) return arg.moves ? whatIf(signal, arg) : openingLine(signal, arg);
  main.append(h('div', { className: 'import-head' }, h('h1', {}, 'Openings'), h('p', { className: 'lead' }, 'Learn the first moves and the reason for each one, then play them from memory. Tap the star to keep an opening at the top.')));
  const fav = o => S.favorites.includes(o.id);
  for (const [title, list] of [['Your favorites', OPENINGS.filter(fav)], ['Play as White', OPENINGS.filter(o => o.side === 'w' && !fav(o))], ['Play as Black', OPENINGS.filter(o => o.side === 'b' && !fav(o))]])
    if (list.length) main.append(h('h2', { className: 'lesson-level' }, title), h('ul', { className: 'lessons' }, list.map(o => {
      const known = o.lines.filter(l => S.openings.includes(lineId(o, l))).length, all = known === o.lines.length;
      const c = new Chess();
      for (const s of steps(o, o.lines[0]).slice(0, 6)) c.move(s.san);
      const next = o.lines.findIndex(l => !S.openings.includes(lineId(o, l)));
      const star = h('button', { type: 'button', className: 'star', textContent: fav(o) ? '★' : '☆', title: fav(o) ? 'Remove from favorites' : 'Add to favorites', onclick: () => {
        S.favorites = fav(o) ? S.favorites.filter(x => x !== o.id) : [...S.favorites, o.id];
        keep(); go('openings');
      } });
      star.setAttribute('aria-label', `${o.name}: favorite`);
      star.setAttribute('aria-pressed', fav(o));
      return h('li', {}, h('button', { type: 'button', className: all ? 'done' : '', onclick: () => go('openings', { o, n: Math.max(0, next) }) },
        miniBoard(c.fen(), o.side === 'b'), h('span', { className: 'l-text' }, h('strong', {}, o.name), h('span', {}, o.idea),
          h('small', {}, fav(o) ? `You play ${o.side === 'w' ? 'White' : 'Black'}. ` : '', all ? 'All lines learned' : `${known} of ${o.lines.length} line${o.lines.length > 1 ? 's' : ''} learned`))), star);
    })));
}

// "What if they play that?": the player picks the opponent's moves and gets the best answer to each.
function whatIf(signal, { o, moves }) {
  const c = new Chess(), talk = coachBubble(), sheet = h('ol', { className: 'sheet' }), title = h('strong'), options = h('div', { className: 'row' });
  const them = o.side === 'w' ? 'Black' : 'White', lines = new Map(), book = new Map();
  for (const m of moves) c.move(m);
  // Everything this opening's lines know, by position.
  for (const l of o.lines) {
    const b = new Chess();
    for (const s of steps(o, l)) { const k = place(b.fen()); book.set(k, [...(book.get(k) ?? []).filter(x => x.san !== s.san), s]); b.move(s.san); }
  }
  const board = new Board({ flipped: o.side === 'b', onMove: played });
  const back = button('Take back', () => { c.undo(); if (c.turn() === o.side && c.history().length) c.undo(); before = null; turn(); }, 'small');
  arena(board, { top: h('div', { className: 'plate quiet' }, title, h('span', { className: 'muted small' }, 'What if?')),
    bottom: h('div', { className: 'plate quiet' }, h('span', { className: `to-move ${o.side}` }), h('span', {}, `You play ${o.side === 'w' ? 'White' : 'Black'}`)),
    panel: [h('div', { className: 'panel-head' }, h('h1', {}, o.name)), talk, options, h('div', { className: 'sheet-wrap' }, sheet),
      h('div', { className: 'row' }, back, button('Start over', () => { c.reset(); before = null; turn(); }, 'small'), button('Back to the lines', () => go('openings', { o, n: 0 }), 'small'))] });
  let before = null, thinking = new AbortController();

  const uciOf = san => { const m = new Chess(c.fen()).move(san); return m.from + m.to + (m.promotion ?? ''); };
  // Four lines, so the same look also gives the opponent's likely moves.
  async function look(fen, stop) {
    if (!lines.has(fen)) lines.set(fen, await engine.choices(fen, stop));
    return lines.get(fen);
  }
  function played(uci) {
    before = { fen: c.fen(), uci, mine: c.turn() === o.side };
    playMove(c.move(toMove(uci)));
    turn();
  }
  const turn = guard(async () => {
    thinking.abort();
    thinking = new AbortController();
    const stop = AbortSignal.any([signal, thinking.signal]), fen = c.fen(), last = c.history({ verbose: true }).at(-1), mine = c.turn() === o.side, was = before;
    const mark = { last: last && last.from + last.to };
    title.textContent = openingName(c.history()) || o.name;
    sheet.replaceChildren(...moveRows(c.history()));
    sheet.parentElement.scrollTop = 1e6;
    back.disabled = !last;
    options.replaceChildren();
    board.show(fen, mark);
    if (c.isGameOver()) return talk.say(h('p', { className: 'verdict' }, c.isCheckmate() ? (mine ? 'That is checkmate. They win.' : 'Checkmate. You win.') : 'The game is a draw.'));
    board.movable = true;
    const said = [], known = book.get(place(fen)) ?? [];
    const say = (...text) => talk.say(...said, ...text);
    const ask = () => say(h('p', { className: 'hint-step' }, `What does ${them} play?`), h('p', {}, 'Move a piece on the board, or pick one of these.'));
    const pick = sans => options.replaceChildren(...sans.map(san => button(san, () => played(uciOf(san)), 'small')));
    if (mine) say(h('p', { className: 'thinking' }, 'Finding your best move', h('span', { className: 'dots' })));
    else { ask(); pick(known.map(x => x.san)); }

    const now = await look(fen, stop);
    let answer = () => { ask(); pick([...new Set([...known.map(x => x.san), ...now.map(l => new Chess(fen).move(toMove(l.pv[0])).san)])].slice(0, 6)); };
    if (mine) {
      // The lines you learn stay the advice; outside them it is the engine's move.
      const b = known[0], uci = b ? uciOf(b.san) : now[0].pv[0], san = new Chess(fen).move(toMove(uci)).san, win = winPct(now[0].score);
      const state = win >= 80 ? 'You are winning.' : win >= 60 ? 'You are better.' : win >= 40 ? 'The game is about equal.' : win >= 20 ? 'You are a little worse.' : 'You are in trouble.';
      answer = () => {
        say(h('p', { className: 'hint-step' }, `Your best move: ${san}`), h('p', {}, b?.why || coach.reason(fen, now[0])), h('p', { className: 'muted small' }, state));
        options.replaceChildren(button(`Play ${san}`, () => played(uci), 'primary small'));
      };
      board.show(fen, { ...mark, arrows: [[uci, 'hint']] });
    }
    answer();
    if (!was) return;
    // Say what the last move was worth.
    const first = (await look(was.fen, stop))[0], j = coach.judge(was.fen, was.uci, first, now[0]), san = c.history().at(-1);
    if (was.mine && j.drop >= 5) said.push(h('p', { className: 'muted' }, `${san} is ${j.grade === 'inaccuracy' ? 'an inaccuracy' : `a ${j.grade}`}. ${j.text}`));
    else if (was.mine) said.push(h('p', { className: 'muted' }, `${san} is a good move.`));
    else if (j.drop >= 5) said.push(h('p', { className: 'muted' }, `${san} is ${j.grade === 'inaccuracy' ? 'not the best move' : `a ${j.grade}`} by ${them}. Use it.`));
    else return;
    answer();
  });
  turn();
}

// First with an arrow and the reason for each move, then from memory.
async function openingLine(signal, { o, n, memory = false }) {
  const line = o.lines[n], list = steps(o, line), c = new Chess(), talk = coachBubble(), moves = h('ol', { className: 'sheet' }), title = h('strong', {}, o.name);
  const board = new Board({ flipped: o.side === 'b', onMove: guard(onMove) });
  const tabs = h('div', { className: 'row' }, o.lines.map((l, i) => { const b = button(`${S.openings.includes(lineId(o, l)) ? '✓ ' : ''}${l.name}`, () => go('openings', { o, n: i }), 'small'); b.setAttribute('aria-pressed', i === n); return b; }));
  const other = button('What if they play something else?', () => {
    const sans = c.history();
    if (mine() && sans.length) sans.pop(); // back to the opponent's choice
    go('openings', { o, moves: sans });
  }, 'small');
  const show = button('Show the move', () => { slips++; hinted = true; ask(); }, 'small'), end = h('div', { className: 'row' });
  let slips = 0, hinted = false;
  show.hidden = !memory;
  arena(board, { top: h('div', { className: 'plate quiet' }, title, h('span', { className: 'muted small' }, memory ? 'From memory' : 'Learning')),
    bottom: h('div', { className: 'plate quiet' }, h('span', { className: `to-move ${o.side}` }), h('span', {}, `You play ${o.side === 'w' ? 'White' : 'Black'}`)),
    panel: [h('div', { className: 'panel-head' }, h('h1', {}, o.name)), o.lines.length > 1 ? tabs : null, talk, h('div', { className: 'sheet-wrap' }, moves), other, h('div', { className: 'row' }, show, button('Start over', () => go('openings', { o, n, memory }), 'small'), button('All openings', () => go('openings'), 'small')), end] });

  const at = () => c.history().length, mine = () => c.turn() === o.side, uciOf = san => { const m = new Chess(c.fen()).move(san); return m.from + m.to + (m.promotion ?? ''); };
  function play(san) {
    const m = c.move(san);
    board.show(c.fen(), { last: m.from + m.to });
    playMove(m);
    title.textContent = openingName(c.history()) || o.name;
    moves.replaceChildren(...moveRows(c.history()));
    moves.parentElement.scrollTop = 1e6;
  }
  let said = [];
  function ask() {
    const { san, why } = list[at()], open = !memory || hinted, last = c.history({ verbose: true }).at(-1);
    board.show(c.fen(), { last: last && last.from + last.to, arrows: open ? [[uciOf(san), 'hint']] : [] });
    talk.say(said, open ? [h('p', { className: 'hint-step' }, `Play ${san}`), h('p', {}, why)] : h('p', {}, 'What do you play here?'));
    show.hidden = open;
    board.movable = true;
  }
  async function step() {
    hinted = false;
    if (at() === list.length) return finish();
    if (mine()) return ask();
    await new Promise(r => setTimeout(r, 600));
    signal.throwIfAborted();
    const { san, why } = list[at()];
    play(san);
    said = [...said, h('p', { className: 'muted' }, `${o.side === 'w' ? 'Black' : 'White'} plays ${san}. ${why}`)];
    return step();
  }
  async function onMove(uci) {
    const { san, why } = list[at()];
    if (uci === uciOf(san)) {
      play(san);
      said = memory ? [h('p', { className: 'muted' }, `${san}: ${why}`)] : []; // from memory, the reason comes after the move
      talk.say(h('p', { className: 'verdict best' }, html('span', '', badgeHtml('excellent')), san), h('p', {}, why));
      if (memory) board.show(c.fen(), { last: uci, badge: { sq: uci.slice(2, 4), cls: 'excellent' } });
      return step();
    }
    slips++; hinted = true;
    playSignal('bad');
    board.show(afterMove(c.fen(), uci), { last: uci, badge: { sq: uci.slice(2, 4), cls: 'miss' } });
    talk.say(h('p', { className: 'verdict mistake' }, 'That is not the move in this line.'));
    await new Promise(r => setTimeout(r, 900));
    signal.throwIfAborted();
    ask();
  }
  function finish() {
    const next = o.lines.findIndex(l => !S.openings.includes(lineId(o, l)) && l !== line), learned = memory && !slips;
    show.hidden = true;
    if (learned && !S.openings.includes(lineId(o, line))) { S.openings.push(lineId(o, line)); keep(); }
    playSignal(learned ? 'win' : 'good');
    talk.say(h('p', { className: 'verdict best' }, html('span', '', badgeHtml('best')), learned ? 'You know this line.' : memory ? 'Line finished.' : 'That is the whole line.'),
      h('p', {}, learned ? 'Every move from memory. Well done.' : memory ? `${slips} move${slips > 1 ? 's' : ''} needed help. Play it once more without help to mark it as learned.` : 'Now play it from memory, without the arrows.'));
    end.replaceChildren(learned ? (next >= 0 ? button(`Next: ${o.lines[next].name}`, () => go('openings', { o, n: next }), 'primary') : button('Choose another opening', () => go('openings'), 'primary'))
      : button(memory ? 'Try again' : 'Play it from memory', () => go('openings', { o, n, memory: true }), 'primary'));
  }
  board.show(c.fen(), {}, false);
  return step();
}

// ---------- Backup, sound and navigation ----------

document.querySelector('#backup').onclick = () => {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), download: `chess-trainer-${new Date().toISOString().slice(0, 10)}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const restore = document.querySelector('#restore');
restore.onchange = guard(async () => {
  const file = restore.files[0];
  restore.value = '';
  if (!file) return;
  let raw;
  try { raw = JSON.parse(await file.text()); } catch { throw new Error('That file is not a Chess Trainer backup.'); }
  if (!Array.isArray(raw?.games) || !Array.isArray(raw?.puzzles)) throw new Error('That file is not a Chess Trainer backup.');
  const next = cleanState(raw);
  const ask = h('dialog', {}, h('form', { method: 'dialog', className: 'stack' }, h('p', {}, `Replace what is saved here (${S.games.length} games) with the backup (${next.games.length} games)?`),
    h('div', { className: 'row' }, h('button', { value: 'yes', className: 'primary' }, 'Replace'), h('button', { value: '' }, 'Cancel'))));
  ask.onclose = () => { ask.remove(); if (ask.returnValue === 'yes') { S = next; keep(); go('home'); relabelAll(); } };
  document.body.append(ask);
  ask.showModal();
});

const mute = document.querySelector('#mute');
function drawMute() {
  mute.innerHTML = `${icon(isMuted() ? 'mute' : 'sound')}<span>${isMuted() ? 'Sound off' : 'Sound on'}</span>`;
  mute.setAttribute('aria-pressed', String(!isMuted()));
}
mute.onclick = () => { setMuted(!isMuted()); drawMute(); };
drawMute();

// On phones the less used screens sit behind "More".
const more = document.querySelector('#more');
function openMore(open) { more?.setAttribute('aria-expanded', open); }
// A browser can still hold the page from before the new menu for a few minutes. Load it again, once.
if (!more && !sessionStorage.getItem('fresh')) { sessionStorage.setItem('fresh', '1'); location.reload(); }
more?.addEventListener('click', () => openMore(more.getAttribute('aria-expanded') !== 'true'));
addEventListener('keydown', e => { if (e.key === 'Escape') openMore(false); });
main.addEventListener('pointerdown', () => openMore(false));

for (const b of document.querySelectorAll('nav [data-screen], #more')) b.insertAdjacentHTML('afterbegin', icon(b.dataset.screen ?? 'more'));
for (const b of document.querySelectorAll('[data-screen]')) b.onclick = () => go(b.dataset.screen);
go('home');
relabelAll();
