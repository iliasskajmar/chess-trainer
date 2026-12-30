// The app is one room. Every page is a table in it, and the view flies from table to table.
// `x` and `y` are places in the room. Seen from above, it is the menu.
export const TABLES = {
  weak: { x: 0.5, y: 0, label: 'How you play', near: { right: 'import', down: 'play' } },
  import: { x: 1.5, y: 0, label: 'Import', near: { left: 'weak', down: 'review' } },
  puzzles: { x: 0, y: 1, label: 'Puzzles', near: { up: 'weak', right: 'play', down: 'lessons' } },
  play: { x: 1, y: 1, label: 'Play', near: { left: 'puzzles', right: 'review', up: 'weak', down: 'openings' } },
  review: { x: 2, y: 1, label: 'Review', near: { left: 'play', up: 'import', down: 'openings' } },
  lessons: { x: 0.5, y: 2, label: 'Lessons', near: { up: 'puzzles', right: 'openings' } },
  openings: { x: 1.5, y: 2, label: 'Openings', near: { left: 'lessons', up: 'play' } },
};
const FLIGHT = 750, KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

// `go(name)` opens a page; 'home' is the whole room. `lane` holds the buttons around a table.
export function createClub(el, lane, go) {
  const world = document.createElement('div'), places = {}, hidden = document.createElement('div');
  world.className = 'world';
  el.prepend(world);
  for (const [name, t] of Object.entries(TABLES)) {
    const place = document.createElement('section');
    place.className = 'place';
    place.dataset.table = name;
    place.setAttribute('aria-label', t.label);
    place.innerHTML = '<i class="chair"></i><i class="chair"></i><div class="room" tabindex="-1"></div><button type="button" class="sign"></button>';
    place.room = place.children[2]; place.sign = place.children[3];
    place.sign.onclick = () => go(name);
    world.append(place);
    places[name] = place;
  }
  const arrows = {};
  for (const b of lane.querySelectorAll('[data-way]')) { arrows[b.dataset.way] = b; b.onclick = () => go(TABLES[here].near[b.dataset.way]); }
  let here = 'home', cam = { x: 0, y: 0, z: 1 }, W, H, edge;

  const put = () => { world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`; };
  function look() {
    if (here === 'home') {
      const top = edge.phone ? 116 : 86, foot = edge.phone ? 74 : 54, side = edge.phone ? 14 : 30;
      const w = world.offsetWidth, h = world.offsetHeight, z = Math.min((W - 2 * side) / w, (H - top - foot) / h);
      cam = { z, x: (W - w * z) / 2, y: top + (H - top - foot - h * z) / 2 };
    } else cam = { z: 1, x: edge.side - places[here].offsetLeft, y: edge.top - places[here].offsetTop };
    put();
  }
  // At its table a page has the whole window, less the floor around it where the ways out are.
  function measure() {
    W = el.clientWidth; H = el.clientHeight;
    const phone = W <= 700;
    edge = phone ? { phone, side: 6, top: 6, foot: 70 } : { phone, side: 52, top: 50, foot: 50 };
    const w = W - 2 * edge.side, h = H - edge.top - edge.foot, gap = Math.max(2 * edge.side, Math.min(W, H) * 0.16);
    Object.assign(world.style, { width: `${3 * w + 2 * gap}px`, height: `${3 * h + 2 * gap}px` });
    for (const [name, { x, y }] of Object.entries(TABLES)) Object.assign(places[name].style, { left: `${x * (w + gap)}px`, top: `${y * (h + gap)}px`, width: `${w}px`, height: `${h}px` });
    world.classList.add('still');
    look();
    world.offsetWidth; // the new size counts at once, without a flight
    world.classList.remove('still');
  }
  addEventListener('resize', measure);

  // Drag the floor beside a table to walk to the next one.
  let from = null;
  el.addEventListener('pointerdown', e => {
    if (here === 'home' || e.button || !(e.target === el || e.target === world || e.target.matches('.place, .chair'))) return;
    from = { px: e.clientX, py: e.clientY, x: cam.x, y: cam.y };
    el.setPointerCapture(e.pointerId);
    el.classList.add('walking');
  });
  el.addEventListener('pointermove', e => { if (from) { cam.x = from.x + e.clientX - from.px; cam.y = from.y + e.clientY - from.py; put(); } });
  const drop = e => {
    if (!from) return;
    const dx = e.clientX - from.px, dy = e.clientY - from.py, way = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'right' : 'left') : (dy < 0 ? 'down' : 'up');
    from = null;
    el.classList.remove('walking');
    const next = e.type === 'pointerup' && Math.max(Math.abs(dx), Math.abs(dy)) > 70 && TABLES[here].near[way];
    if (next) go(next); else look();
  };
  el.addEventListener('pointerup', drop);
  el.addEventListener('pointercancel', drop);

  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    const way = KEYS[e.key];
    if (here === 'home') {
      if (!way) return;
      e.preventDefault();
      const at = document.activeElement.closest?.('.place')?.dataset.table;
      places[at ? TABLES[at].near[way] ?? at : 'play'].sign.focus();
    } else if (e.key === 'Escape') go('home');
    // With a board on the table, the arrow keys belong to the moves.
    else if ((way === 'left' || way === 'right') && TABLES[here].near[way] && !places[here].room.querySelector('.board') && !e.target.closest?.('input, select, textarea')) go(TABLES[here].near[way]);
  });

  return {
    sign: name => places[name].sign,
    // Flies to a table and returns the empty room for its page.
    fly(name) {
      const old = here, room = places[name]?.room ?? hidden;
      here = name;
      el.classList.toggle('above', name === 'home');
      for (const [n, p] of Object.entries(places)) {
        p.classList.toggle('here', n === name);
        p.room.inert = n !== name;
        p.sign.inert = name !== 'home';
      }
      if (old !== name) {
        look();
        // The page you leave stays on its table until it is out of sight.
        if (places[old]) setTimeout(() => { if (here !== old) places[old].room.replaceChildren(); }, FLIGHT);
        if (name === 'home') places[old]?.sign.focus({ preventScroll: true, focusVisible: false }); else room.focus({ preventScroll: true });
      }
      for (const [way, b] of Object.entries(arrows)) {
        const to = TABLES[name]?.near[way];
        b.style.visibility = to ? '' : 'hidden';
        b.lastElementChild.textContent = to ? TABLES[to].label : '';
      }
      room.replaceChildren();
      room.scrollTop = 0;
      return room;
    },
    measure,
  };
}
