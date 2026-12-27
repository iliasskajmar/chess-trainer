// Turns Chess.com, Lichess and PGN text into one game format.
import { Chess, DEFAULT_POSITION } from '../vendor/chess.js';

const uci = m => m.from + m.to + (m.promotion ?? '');

export function splitPgn(text) {
  const games = [];
  let cur = [], moves = false;
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const tag = /^\s*\[\w+\s+"/.test(line);
    if (tag && moves) { games.push(cur.join('\n')); cur = []; moves = false; }
    if (!tag && line.trim()) moves = true;
    cur.push(line);
  }
  if (cur.join('').trim()) games.push(cur.join('\n'));
  return games;
}

function speed(tc = '') {
  if (tc.includes('/')) return 'daily';
  const [base, inc = 0] = tc.split('+').map(Number);
  if (!base) return '';
  const t = base + 40 * inc;
  return t < 180 ? 'bullet' : t < 480 ? 'blitz' : t < 1500 ? 'rapid' : 'classical';
}

// This app's own bot, and the computer on Lichess.
export const isBot = name => /^(Club bot \d+|lichess AI\b|Stockfish\b)/i.test(name ?? '');

// Returns a game, or throws an Error whose message can be shown to the player.
export function parseGame(pgn, username = '') {
  const c = new Chess();
  const variant = /^\s*\[Variant\s+"([^"]*)"/m.exec(pgn)?.[1];
  if (variant && !/^(standard|from position|chess)$/i.test(variant)) throw new Error(`${variant} is a chess variant, which the coach does not know`);
  try { c.loadPgn(pgn); } catch { throw new Error('this game could not be read'); }
  const h = c.getHeaders();
  if (/\b(computer|bot|coach)\b/i.test(h.Event ?? '') || h.WhiteTitle === 'BOT' || h.BlackTitle === 'BOT' || [h.White, h.Black].some(isBot)) throw new Error('played against a bot');
  const history = c.history({ verbose: true });
  if (!history.length) throw new Error('this game has no moves');
  const known = s => s && !/^[?.]+$/.test(s) ? s : '';
  const white = known(h.White) || 'White', black = known(h.Black) || 'Black', me = username.trim().toLowerCase();
  const url = [h.Link, h.Site].find(u => /^https:\/\//.test(u ?? ''));
  return {
    white, black, whiteElo: +h.WhiteElo || null, blackElo: +h.BlackElo || null,
    result: h.Result ?? '*', date: (known(h.UTCDate) || known(h.Date)).replaceAll('.', '-'), speed: speed(h.TimeControl),
    opening: known(h.Opening) || decodeURIComponent(h.ECOUrl?.split('/').pop() ?? '').replace(/-?\d+\..*$/, '').replaceAll('-', ' '),
    url: url ?? null, side: me && me === white.toLowerCase() ? 'w' : me && me === black.toLowerCase() ? 'b' : null,
    startFen: history[0].before ?? DEFAULT_POSITION, moves: history.map(uci),
  };
}

export const gameKey = g => [g.white, g.black, g.date, g.startFen, ...g.moves].join('|').toLowerCase();

// Hundreds of games take a while to read, so the page gets a turn in between.
export async function parseMany(text, username, existing = [], onRead = () => {}) {
  const seen = new Set(existing.map(gameKey)), games = [], skipped = [];
  for (const [i, pgn] of splitPgn(text).entries()) {
    if (i % 20 === 19) { onRead(i + 1); await new Promise(r => setTimeout(r)); }
    try {
      const g = parseGame(pgn, username), key = gameKey(g);
      if (seen.has(key)) throw new Error('already imported');
      seen.add(key);
      games.push(g);
    } catch (e) { skipped.push(e.message); }
  }
  return { games, skipped };
}

async function get(url, site, signal, accept) {
  let r;
  try { r = await fetch(url, { signal, headers: { Accept: accept } }); }
  catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error(`Could not reach ${site}. Check your internet connection.`);
  }
  if (r.status === 404) throw new Error(`${site} has no player with that username.`);
  if (r.status === 429) throw new Error(`${site} is asking us to slow down. Wait a minute, then try again.`);
  if (!r.ok) throw new Error(`${site} returned an error (${r.status}). Try again later.`);
  return r;
}

// Public games as PGN text, newest first.
export async function fetchGames(site, username, signal, max = 30) {
  const user = username.trim();
  if (!/^[\w-]{2,30}$/.test(user)) throw new Error('That does not look like a username.');
  if (site === 'lichess')
    return (await get(`https://lichess.org/api/games/user/${user}?max=${max}&opening=true&clocks=false&evals=false`, 'Lichess', signal, 'application/x-chess-pgn')).text();
  const base = `https://api.chess.com/pub/player/${user.toLowerCase()}/games/archives`;
  const months = (await (await get(base, 'Chess.com', signal, 'application/json')).json()).archives.reverse();
  let games = [];
  for (const url of max > 30 ? months : months.slice(0, 3)) {
    const month = (await (await get(url, 'Chess.com', signal, 'application/json')).json()).games.reverse();
    games = games.concat(month.filter(g => g.pgn).map(g => g.rules === 'chess' ? g.pgn : `[Variant "${g.rules}"]\n${g.pgn}`));
    if (games.length >= max) break;
  }
  return games.slice(0, max).join('\n\n');
}
