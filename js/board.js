import { Chess } from '../vendor/chess.js';

const BASE = '<path d="M10.500 34.500h24c1.500 0 2.500 1 2.500 2.500v1.500c0 .800-.700 1.500-1.500 1.500H9.500c-.800 0-1.500-.700-1.500-1.500V37c0-1.500 1-2.500 2.500-2.500z"/>';
const SHAPE = {
  p: '<circle cx="22.500" cy="13.500" r="5.500"/><path d="M17.500 20h10l-1.500 3c1 4.500 3 8 6 11.500H13c3-3.500 5-7 6-11.500z"/>',
  n: '<path d="M13.500 34.500c0-7 3.500-10.500 8-14l-7 3.500-4.500-3 1-4 7.500-7L19.500 6l4 3c7.500 1 11.500 8 11.500 17 0 4-.500 6.500-1 8.500z"/><circle class="eye" cx="19.800" cy="14" r="1.300"/>',
  b: '<circle cx="22.500" cy="7" r="2.500"/><path d="M22.500 10c6 4.500 8.500 8.500 8.500 12.500 0 3-1.500 5-3.500 6.500l2 5.500H15l2-5.500c-2-1.500-3.500-3.500-3.500-6.500 0-4 2.500-8 9-12.500z"/><path class="cut" d="M22.500 15.500v7.500M18.700 19.200h7.600"/>',
  r: '<path d="M11 8h5v3.500h4V8h5v3.500h4V8h5v9l-3.500 3 1.500 14.500h-18L15 20l-4-3z"/><path class="cut" d="M15 20.500h15"/>',
  q: '<path d="M8 13l7 8.500L18 9l4.500 11L27 9l3 12.500 7-8.500-5 21.500H13z"/><circle cx="8" cy="11.500" r="2.200"/><circle cx="18" cy="7.500" r="2.200"/><circle cx="27" cy="7.500" r="2.200"/><circle cx="37" cy="11.500" r="2.200"/>',
  k: '<path d="M21 2.500h3V6h3.500v3H24v4.500h-3V9h-3.500V6H21z"/><path d="M22.500 15c3-4.500 13-4 13 3 0 6-5 8-5.500 16.500H15C14.500 26 9.500 24 9.500 18c0-7 10-7.500 13-3z"/><path class="cut" d="M22.500 15.500V28"/>',
};
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const pieceSvg = (type, color) => `<svg viewBox="0 0 45 45" class="piece ${color}" aria-hidden="true">${SHAPE[type]}${BASE}</svg>`;

const BADGE = { book: '<svg viewBox="0 0 24 24"><path d="M12 7C10 5.500 7 5 4 5.500V18c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V5.500C17 5 14 5.500 12 7zM12 7v12"/></svg>', brilliant: '!!', great: '!', best: '★', excellent: '✓', good: '✓', inaccuracy: '?!', mistake: '?', miss: '✕', blunder: '??' };
export const badgeHtml = cls => `<span class="badge ${cls}" aria-hidden="true">${BADGE[cls]}</span>`;

const dist = (a, b) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(a[1] - b[1]);

// Where a piece could go once the opponent has moved, whatever stands in the way now.
export function reach(type, color, from) {
  const x = from.charCodeAt(0) - 97, y = +from[1], up = color === 'w' ? 1 : -1, home = color === 'w' ? 1 : 8, out = [];
  for (let i = 0; i < 8; i++) for (let r = 1; r <= 8; r++) {
    const dx = i - x, dy = r - y, ax = Math.abs(dx), ay = Math.abs(dy), diagonal = ax === ay, straight = !dx || !dy;
    const ok = {
      p: dy === up && ax <= 1 || !dx && dy === 2 * up && y === home + up, n: ax * ay === 2, b: diagonal, r: straight, q: diagonal || straight,
      k: Math.max(ax, ay) === 1 || from === `e${home}` && !dy && ax === 2,
    }[type];
    if (ok && (dx || dy)) out.push('abcdefgh'[i] + r);
  }
  return out;
}

// One board for every screen. Pieces live in their own layer so moves can slide.
// Set `onMove` and `movable` to accept moves: onMove(uci).
// Set `premover` to a colour to let that player line up a move while the board is not movable.
export class Board {
  constructor({ flipped = false, onMove = () => {} } = {}) {
    this.flipped = flipped; this.onMove = onMove; this.movable = false; this.chess = new Chess(); this.selected = null; this.focus = 'a1'; this.premover = null; this.premove = null;
    this.pieces = new Map(); // square -> element
    this.el = document.createElement('div');
    this.el.className = 'board-frame';
    this.el.innerHTML = '<div class="board" role="group" aria-label="Chess board. Arrow keys move between squares, Enter picks a piece and its destination."></div>';
    this.grid = this.el.firstChild;
    this.layer = document.createElement('div');
    this.layer.className = 'layer';
    this.over = document.createElement('div');
    this.over.className = 'over';
    this.ink = document.createElement('div');
    this.ink.className = 'over';
    this.drawn = new Set(); // the player's own marks: 'e2e4' is an arrow, 'e4e4' a highlighted square
    this.el.addEventListener('contextmenu', e => e.preventDefault()); // the wooden edge too
    this.grid.addEventListener('pointerdown', e => {
      if (e.button === 2) return this.#draw(e);
      if (!e.button && this.drawn.size) { this.drawn.clear(); this.#ink(); }
      this.#down(e);
    });
    this.grid.addEventListener('click', e => { if (e.detail === 0) this.#tap(e.target.closest('[data-sq]')?.dataset.sq); });
    this.grid.addEventListener('keydown', e => this.#key(e));
    this.#squares();
  }

  flip() { this.flipped = !this.flipped; this.#squares(); this.show(this.chess.fen(), this.opts, false); }

  #xy(sq) {
    const x = sq.charCodeAt(0) - 97, y = 8 - sq[1];
    return this.flipped ? [7 - x, 7 - y] : [x, y];
  }

  #squares() {
    const files = [...'abcdefgh'], ranks = [...'87654321'];
    if (this.flipped) { files.reverse(); ranks.reverse(); }
    this.grid.replaceChildren(...ranks.flatMap((r, y) => files.map((f, x) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.sq = f + r; b.tabIndex = f + r === this.focus ? 0 : -1;
      b.className = `sq ${(x + y) % 2 ? 'dark' : 'light'}`;
      b.innerHTML = (x === 0 ? `<i class="rank">${r}</i>` : '') + (y === 7 ? `<i class="file">${f}</i>` : '');
      return b;
    })), this.layer, this.over, this.ink);
    this.#ink();
    for (const [sq, el] of this.pieces) this.#place(el, sq);
    this.#ahead();
  }

  #place(el, sq, dx = 0, dy = 0) {
    const [x, y] = this.#xy(sq);
    el.style.transform = `translate(calc(${x * 100}% + ${dx}px), calc(${y * 100}% + ${dy}px))`;
  }

  // Draws a position. Pieces that moved slide; captured ones fade; new ones appear.
  show(fen, opts = {}, animate = true) {
    const same = fen === this.chess.fen();
    if (!same && this.drawn.size) { this.drawn.clear(); this.#ink(); }
    this.chess = new Chess(fen); this.opts = opts;
    // A picked-up piece stays picked up when only the marks change, and when the opponent moves.
    if (!same && (!this.premover || this.chess.get(this.selected ?? 'a1')?.color !== this.premover)) this.selected = null;
    const want = new Map(this.chess.board().flat().filter(Boolean).map(p => [p.square, p.color + p.type]));
    const old = this.pieces, next = new Map(), spare = [];
    for (const [sq, el] of old) want.get(sq) === el.dataset.p ? next.set(sq, el) : spare.push([sq, el]);
    const missing = [...want].filter(([sq]) => !next.has(sq));
    // Pair each new square with the nearest unused piece of the same kind, so moves slide.
    for (const [sq, kind] of missing.sort((a, b) => a[0] === opts.last?.slice(2, 4) ? -1 : b[0] === opts.last?.slice(2, 4) ? 1 : 0)) {
      const from = opts.last?.slice(2, 4) === sq ? opts.last.slice(0, 2) : null;
      const pick = spare.filter(([, el]) => el.dataset.p === kind).sort((a, b) => (a[0] === from ? -1 : b[0] === from ? 1 : dist(a[0], sq) - dist(b[0], sq)))[0];
      let el;
      if (pick) { spare.splice(spare.indexOf(pick), 1); el = pick[1]; }
      else {
        el = document.createElement('div');
        el.className = 'pc';
        el.dataset.p = kind;
        el.innerHTML = pieceSvg(kind[1], kind[0]);
        // A promoted piece grows out of the pawn's square.
        const pawn = opts.last?.slice(2, 4) === sq && spare.find(([s]) => s === opts.last.slice(0, 2));
        this.#place(el, pawn ? pawn[0] : sq);
        el.classList.add('enter');
        this.layer.append(el);
        el.getBoundingClientRect();
        el.classList.remove('enter');
      }
      if (!animate) el.classList.add('instant');
      this.#place(el, sq);
      next.set(sq, el);
    }
    for (const [sq, el] of spare) {
      if (!animate) { el.remove(); continue; }
      this.#place(el, sq);
      el.classList.add('leave');
      setTimeout(() => el.remove(), 260);
    }
    if (!animate) requestAnimationFrame(() => next.forEach(el => el.classList.remove('instant')));
    this.pieces = next;
    this.#ahead();
    this.#marks();
  }

  #targets() {
    if (!this.selected) return [];
    if (this.movable || !this.premover) return this.chess.moves({ square: this.selected, verbose: true });
    const p = this.chess.get(this.selected);
    return p ? reach(p.type, p.color, this.selected).map(to => ({ to })) : [];
  }

  // Shows the lined-up piece on its new square.
  #ahead() {
    const el = this.premove && this.pieces.get(this.premove.slice(0, 2));
    if (el) { el.classList.add('ahead'); this.#place(el, this.premove.slice(2, 4)); }
  }

  // Hands over the lined-up move, if any, and puts the piece back until it is really played.
  takePremove() {
    const uci = this.premove, el = uci && this.pieces.get(uci.slice(0, 2));
    this.premove = null;
    if (el) { el.classList.remove('ahead'); this.#place(el, uci.slice(0, 2)); }
    if (uci) this.#marks();
    return uci;
  }

  #marks() {
    const { last, arrows = [], badge } = this.opts ?? {};
    const targets = new Set(this.#targets().map(m => m.to));
    const check = this.chess.isCheck() && this.chess.findPiece({ type: 'k', color: this.chess.turn() })[0];
    for (const b of this.grid.querySelectorAll('.sq')) {
      const sq = b.dataset.sq, p = this.chess.get(sq);
      b.classList.toggle('selected', sq === this.selected);
      b.classList.toggle('target', targets.has(sq) && !p);
      b.classList.toggle('take', targets.has(sq) && !!p);
      b.classList.toggle('last', !!last && (last.slice(0, 2) === sq || last.slice(2, 4) === sq));
      b.classList.toggle('check', sq === check);
      b.classList.toggle('premove', !!this.premove && (this.premove.slice(0, 2) === sq || this.premove.slice(2, 4) === sq));
      b.setAttribute('aria-label', `${sq}${p ? `, ${p.color === 'w' ? 'white' : 'black'} ${NAME[p.type]}` : ''}${targets.has(sq) ? ', can move here' : ''}`);
      sq === this.selected ? b.setAttribute('aria-pressed', 'true') : b.removeAttribute('aria-pressed');
    }
    const svg = arrows.map(([uci, kind = 'best']) => this.#arrow(uci, kind)).join('');
    let html = svg ? `<svg class="arrows" viewBox="0 0 8 8" aria-hidden="true">${svg}</svg>` : '';
    if (badge) {
      const [x, y] = this.#xy(badge.sq);
      html += `<div class="badge-spot" style="left:${(x + 1) * 12.5}%;top:${y * 12.5}%">${badgeHtml(badge.cls)}</div>`;
    }
    this.over.innerHTML = html;
  }

  #arrow(uci, kind) {
    const at = sq => this.#xy(sq).map(v => v + 0.5);
    const [x1, y1] = at(uci.slice(0, 2)), [x2, y2] = at(uci.slice(2, 4)), len = Math.hypot(x2 - x1, y2 - y1);
    // Your own knight arrows turn a corner, long side first.
    if (kind === 'mine' && Math.abs((x2 - x1) * (y2 - y1)) === 2) {
      const tall = Math.abs(y2 - y1) === 2, cx = tall ? x1 : x2, cy = tall ? y2 : y1, dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1);
      const [hx, hy] = tall ? [dx, 0] : [0, dy], bx = x2 - hx * 0.42, by = y2 - hy * 0.42;
      return `<g class="${kind}"><path d="M${tall ? x1 : x1 + dx * 0.25} ${tall ? y1 + dy * 0.25 : y1}L${cx} ${cy}L${bx} ${by}"/>${this.#head(x2, y2, hx, hy)}</g>`;
    }
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len, bx = x2 - ux * 0.42, by = y2 - uy * 0.42, sx = x1 + ux * 0.25, sy = y1 + uy * 0.25;
    return `<g class="${kind}"><path d="M${sx} ${sy}L${bx} ${by}"/>${this.#head(x2, y2, ux, uy)}</g>`;
  }

  #head(x, y, ux, uy) {
    const bx = x - ux * 0.42, by = y - uy * 0.42;
    return `<polygon points="${x - ux * 0.08},${y - uy * 0.08} ${bx - uy * 0.24},${by + ux * 0.24} ${bx + uy * 0.24},${by - ux * 0.24}"/>`;
  }

  // Right-click marks for planning. `draft` is the arrow still being dragged.
  #ink(draft) {
    const arrows = [...this.drawn, draft].filter(m => m && m.slice(0, 2) !== m.slice(2));
    this.ink.innerHTML = arrows.length ? `<svg class="arrows" viewBox="0 0 8 8" aria-hidden="true">${arrows.map(m => this.#arrow(m, 'mine')).join('')}</svg>` : '';
    for (const b of this.grid.querySelectorAll('.sq')) b.classList.toggle('marked', this.drawn.has(b.dataset.sq.repeat(2)));
  }

  #draw(e) {
    if (this.premove) { this.takePremove(); return; } // right-click cancels a pre-move
    const from = e.target.closest('[data-sq]')?.dataset.sq;
    if (!from) return;
    const at = ev => document.elementsFromPoint(ev.clientX, ev.clientY).find(el => el.dataset?.sq && this.grid.contains(el))?.dataset.sq;
    const move = ev => { const to = at(ev); this.#ink(to && from + to); };
    const end = ev => {
      for (const [n, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) removeEventListener(n, f);
      const to = ev.type === 'pointerup' && at(ev);
      if (to && !this.drawn.delete(from + to)) this.drawn.add(from + to); // drawing the same mark again removes it
      this.#ink();
    };
    for (const [n, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) addEventListener(n, f);
  }

  #mover() { return this.movable ? this.chess.turn() : this.premover; }

  async #tap(sq) {
    if (!sq || !this.movable && !this.premover) return;
    this.focus = sq;
    this.takePremove();
    const moves = this.#targets().filter(m => m.to === sq);
    if (moves.length && !this.movable) {
      const { type } = this.chess.get(this.selected);
      this.premove = this.selected + sq + (type === 'p' && '18'.includes(sq[1]) ? 'q' : ''); // always a queen, there is no time to ask
      this.selected = null;
      this.#ahead();
      return this.#marks();
    }
    if (moves.length) {
      const from = this.selected;
      this.selected = null;
      const promotion = moves[0].promotion ? await this.#promote(moves[0].color) : '';
      if (promotion === null || !this.movable) return this.#marks();
      this.movable = false;
      return this.onMove(from + sq + promotion);
    }
    const own = this.chess.get(sq)?.color === this.#mover();
    this.selected = own && this.selected !== sq ? sq : null;
    this.#marks();
  }

  #promote(color) {
    return new Promise(resolve => {
      const d = document.createElement('dialog');
      d.className = 'promote';
      d.setAttribute('aria-label', 'Promote pawn to');
      d.innerHTML = `<form method="dialog"><p>Promote to</p><div>${['q', 'r', 'b', 'n'].map(t => `<button value="${t}" aria-label="${NAME[t]}">${pieceSvg(t, color)}</button>`).join('')}</div></form>`;
      d.addEventListener('close', () => { d.remove(); resolve(d.returnValue || null); });
      document.body.append(d);
      d.showModal();
    });
  }

  #down(e) {
    const sq = e.target.closest('[data-sq]')?.dataset.sq;
    if (!sq || !this.movable && !this.premover || e.button) return;
    const wasSelected = this.selected === sq, own = this.chess.get(sq)?.color === this.#mover();
    if (!own) return this.#tap(sq);
    if (!wasSelected) this.selected = null; // a click on another own piece picks that one
    if (!wasSelected) this.#tap(sq);
    const piece = this.pieces.get(sq);
    let moved = false;
    const move = ev => {
      const dx = ev.clientX - e.clientX, dy = ev.clientY - e.clientY;
      moved ||= Math.hypot(dx, dy) > 6;
      if (moved) { piece.classList.add('dragging'); this.#place(piece, sq, dx, dy); }
    };
    const end = ev => {
      for (const [n, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) removeEventListener(n, f);
      piece.classList.remove('dragging');
      const to = ev.type === 'pointercancel' ? null : document.elementsFromPoint(ev.clientX, ev.clientY).find(el => el.dataset?.sq)?.dataset.sq;
      if (moved && !(to && this.#targets().some(m => m.to === to))) {
        piece.classList.add('instant'); this.#place(piece, sq); requestAnimationFrame(() => piece.classList.remove('instant'));
      }
      if (ev.type === 'pointercancel') return;
      if (moved ? to && to !== sq : wasSelected) {
        if (moved) piece.classList.add('instant');
        this.#tap(moved ? to : sq);
        requestAnimationFrame(() => piece.classList.remove('instant'));
      }
    };
    for (const [n, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) addEventListener(n, f);
  }

  #key(e) {
    const step = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!step || !e.target.dataset.sq) return;
    e.preventDefault();
    e.stopPropagation();
    const dir = this.flipped ? -1 : 1, sq = e.target.dataset.sq;
    const next = String.fromCharCode(sq.charCodeAt(0) + step[0] * dir) + (+sq[1] + step[1] * dir);
    const el = this.grid.querySelector(`[data-sq="${next}"]`);
    if (!el) return;
    e.target.tabIndex = -1; el.tabIndex = 0; this.focus = next; el.focus();
  }
}
