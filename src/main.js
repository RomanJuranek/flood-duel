import { newGame, play, allowed, score, fitBoard, genColors } from './game.js';
import { ping } from './telemetry.js';
import { pickMove } from './ai.js';
import { cellCount, dims, tiling } from './tilings.js';

const PALETTE = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6'];
const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d'), stage = $('stage');
const KEY = 'flood-duel';
$('ver').textContent = 'v' + __APP_VERSION__; // injected from package.json at build time
let g, dual, gid, ai = -1; // ai: computer level (0-2) playing Player 2, or -1 for two humans

// ---- setup screen -------------------------------------------------------
const cfg = { opp: 'ai', level: 1, shape: 'square', w: 12, h: 12, k: 6, c: 4, p: 0, manual: false }; // manual: size set by hand, not fitted to the screen
try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY))); } catch {}
const radio = (name, v) => document.querySelector(`input[name=${name}][value="${v}"]`);
const DEFAULTS = { opp: 'ai', level: 1 };
// the Escher tilings are still in tilings.js but not offered; [key, name, note, preview size]
const SHAPES = [['square', 'Squares', '', [5, 5]], ['hex', 'Hexagons', '', [5, 6]], ['triangle', 'Triangles', '', [6, 5]], ['rhombille', 'Rhombi', 'cubes', [3, 3]], ['kites', 'Kites', '', [3, 4]],
  ['tetris', 'Tetris pieces', '4 squares each', [8, 8]], ['pentomino', 'Pentominoes', '5 squares each', [10, 10]], ['polyomino', 'Mixed pieces', '3, 4 and 5 squares', [8, 8]], ['octagon', 'Octagons', 'with squares', [3, 3]], ['trihex', 'Hex mix', 'with squares and triangles', [3, 4]],
  ['penrose', 'Penrose', 'never repeats', [4, 4]], ['hat', 'The hat', 'one tile, never repeats', [6, 6]]];
if (!SHAPES.some(([k]) => k === cfg.shape)) cfg.shape = 'square'; // an unknown (or retired) saved shape falls back to squares
const looks = new Map(); // a small coloured board per shape, drawn once
function drawPreview(canvas, shape) {
  if (!looks.has(shape)) {
    const t = tiling(shape, ...SHAPES.find(([k]) => k === shape)[3]), color = genColors(t.adj, 5, 3);
    looks.set(shape, { ...t, color });
  }
  const { cells, box, color } = looks.get(shape), c = canvas.getContext('2d'), W = canvas.width, sc = (W - 8) / Math.max(box[2] - box[0], box[3] - box[1]);
  c.clearRect(0, 0, W, W); c.lineJoin = 'round'; c.lineWidth = Math.max(1, W / 60); c.strokeStyle = '#14141b';
  cells.forEach((poly, i) => {
    c.beginPath();
    poly.forEach(([x, y], j) => c[j ? 'lineTo' : 'moveTo'](W / 2 + (x - (box[0] + box[2]) / 2) * sc, W / 2 + (y - (box[1] + box[3]) / 2) * sc));
    c.closePath(); c.fillStyle = PALETTE[color[i]]; c.fill(); c.stroke();
  });
}
function showShape() {
  const [, name, note] = SHAPES.find(([k]) => k === cfg.shape);
  $('shapeName').textContent = name + (note ? ' · ' + note : '');
  drawPreview($('shapeCanvas'), cfg.shape);
}
$('shapeBtn').onclick = () => {
  const box = $('shapes');
  if (!box.children.length) { // build the buttons now, draw the boards one per tick so the hat does not freeze the screen
    SHAPES.forEach(([key, name, note]) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `<canvas width="240" height="240"></canvas><span></span><small></small>` });
      b.dataset.shape = key; b.children[1].textContent = name; b.children[2].textContent = note || '\u00a0';
      b.onclick = () => { cfg.shape = key; $('picker').close(); showShape(); syncSetup(); refit(); };
      box.append(b);
    });
  }
  // draw on every open: the desktop webview drops canvas contents while the dialog is closed (boards are cached, so this is cheap after the first time)
  [...box.children].forEach((b, i) => setTimeout(() => drawPreview(b.firstChild, b.dataset.shape), i * 20));
  [...box.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.shape === cfg.shape));
  $('picker').showModal();
};
$('pickerClose').onclick = () => $('picker').close();
for (const name in DEFAULTS) (radio(name, cfg[name]) ?? radio(name, DEFAULTS[name])).checked = true;
for (const id of ['w', 'h', 'k', 'c', 'p']) $(id).value = cfg[id];

function syncSetup() {
  for (const name in DEFAULTS) cfg[name] = document.querySelector(`input[name=${name}]:checked`).value;
  $('levels').hidden = cfg.opp !== 'ai';
  for (const id of ['w', 'h', 'k', 'c', 'p']) $(id + 'v').textContent = cfg[id] = +$(id).value;
  $('swatches').replaceChildren(...PALETTE.slice(0, cfg.k).map(c => Object.assign(document.createElement('i'), { style: `background:${c}` })));
  const [cw, ch] = dims(cfg.shape, cfg.w, cfg.h);
  $('cells').textContent = `${cw} × ${ch} · ${['penrose', 'polyomino'].includes(cfg.shape) ? '≈ ' : ''}${cellCount(cfg.shape, cfg.w, cfg.h)} cells`;
  $('fit').hidden = !cfg.manual;
  try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {}
}
// estimate the board size from this screen: the game screen minus header (~120 px) and the color palette(s)
function fit() {
  const dual = cfg.opp === 'human' && matchMedia('(pointer: coarse)').matches;
  const palette = Math.min(60, innerWidth * 0.105);
  [cfg.w, cfg.h] = fitBoard(cfg.shape, innerWidth - 16, innerHeight - 120 - palette * (dual ? 2 : 1));
  $('w').value = cfg.w; $('h').value = cfg.h;
}
const refit = () => { if (!cfg.manual) { fit(); syncSetup(); } };
document.querySelector('#setup form').oninput = e => {
  syncSetup();
  if (e.target.id === 'w' || e.target.id === 'h') { cfg.manual = true; syncSetup(); } else refit();
};
$('fit').onclick = () => { cfg.manual = false; refit(); };
addEventListener('resize', () => !$('setup').hidden && refit());
showShape();
syncSetup();
refit();

const show = screen => { $('setup').hidden = screen !== 'setup'; $('game').hidden = screen !== 'game'; };
const openMenu = () => { $('resume').hidden = !g || g.over; show('setup'); refit(); };

function start() {
  ai = cfg.opp === 'ai' ? +cfg.level : -1;
  // two humans on a touch device: a second, upside-down palette for the player sitting opposite
  dual = ai < 0 && matchMedia('(pointer: coarse)').matches;
  g = newGame(cfg.shape, cfg.w, cfg.h, cfg.k, undefined, cfg.c, dual, cfg.p);
  $('palette2').hidden = !dual;
  gid = Math.random().toString(36).slice(2) + Date.now().toString(36); // crypto.randomUUID needs https
  const { opp, shape, manual } = cfg;
  ping('start', gid, { config: { opp, level: +cfg.level, shape, w: +cfg.w, h: +cfg.h, k: +cfg.k, c: +cfg.c, p: +cfg.p, manual: !!manual, dual } }); // explicit: localStorage may hold old keys
  for (const el of [$('palette'), $('palette2')]) el.replaceChildren(...PALETTE.slice(0, g.k).map((col, c) => {
    const b = document.createElement('button');
    b.type = 'button'; b.style.background = col; b.textContent = c + 1; b.ariaLabel = 'Color ' + (c + 1);
    b.onclick = () => { if (play(g, c)) { render(); g.over ? finish() : nextMove(); } };
    return b;
  }));
  show('game');
  render();
  nextMove();
}

function nextMove() { // let the computer answer after a short pause
  if (g.over || ai < 0 || g.turn !== 1) return;
  const cur = g;
  setTimeout(() => {
    if (g !== cur || g.over || g.turn !== 1 || $('game').hidden) return; // resume re-triggers it
    play(g, pickMove(g, ai));
    render();
    g.over ? finish() : nextMove();
  }, 600);
}

// ---- game screen --------------------------------------------------------
function render() {
  const { cells, cen, rad, box: [x0, y0, x1, y1] } = g;
  const dpr = devicePixelRatio || 1, aw = stage.clientWidth * dpr, ah = stage.clientHeight * dpr;
  if (!aw || !ah) return; // screen hidden
  const sc = Math.min(aw / (x1 - x0), ah / (y1 - y0)); // px per unit
  canvas.width = Math.ceil((x1 - x0) * sc);
  canvas.height = Math.ceil((y1 - y0) * sc);
  canvas.style.width = canvas.width / dpr + 'px';
  canvas.style.height = canvas.height / dpr + 'px';
  ctx.lineWidth = Math.max(1, Math.min(...rad) * sc * 0.07);
  g.color.forEach((c, i) => {
    ctx.beginPath();
    cells[i].forEach(([x, y], j) => ctx[j ? 'lineTo' : 'moveTo']((x - x0) * sc, (y - y0) * sc));
    ctx.closePath();
    ctx.fillStyle = PALETTE[c]; ctx.fill();
    ctx.strokeStyle = '#14141b'; ctx.stroke();
    const cx = (cen[i][0] - x0) * sc, cy = (cen[i][1] - y0) * sc, r = rad[i] * sc; // r: room inside the cell
    const o = g.owner[i], v = g.weight[i]; // v > 1: bonus cell, shows its points
    if (o >= 0) {
      ctx.beginPath(); ctx.arc(cx, cy, r * (v > 1 ? 0.6 : 0.3), 0, 7);
      ctx.fillStyle = o ? '#000' : '#fff'; ctx.fill();
      ctx.strokeStyle = o ? '#fff' : '#000'; ctx.stroke();
    }
    if (v > 1) {
      ctx.save();
      ctx.font = `bold ${r * (o >= 0 ? 0.8 : 1.1)}px system-ui, sans-serif`; ctx.textAlign = 'center';
      const m = ctx.measureText(v), tx = cx + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, ty = cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; // centre the ink, not the em box
      ctx.lineWidth = r * 0.25; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
      if (o < 0) ctx.strokeText(v, tx, ty);
      ctx.fillStyle = o === 0 ? '#000' : '#fff'; ctx.fillText(v, tx, ty);
      ctx.restore();
    }
  });
  const s = score(g), n = g.total;
  s.forEach((v, p) => {
    $('n' + p).textContent = v;
    $('bar' + p).style.width = (v / n) * 100 + '%';
    $('p' + p).classList.toggle('ahead', 2 * v > n);
    const active = !g.over && g.turn === p;
    $('p' + p).classList.toggle('active', active);
    $('p' + p).querySelector('small').textContent = active ? (ai >= 0 && p ? 'Thinking…' : 'Your move') : name(p);
  });
  [$('palette'), $('palette2')].forEach((el, p) => [...el.children].forEach((btn, c) => {
    btn.disabled = g.over || !allowed(g, c) || (dual ? g.turn !== p : ai >= 0 && g.turn === 1);
    btn.classList.toggle('mine', g.cur[dual ? p : g.turn] === c);
  }));
}

const name = p => (ai >= 0 ? ['You', 'Computer'] : ['Player 1', 'Player 2'])[p];

// ---- winner dialog ------------------------------------------------------
function finish() {
  const [a, b] = score(g), done = g;
  ping('end', gid);
  $('trophy').textContent = a === b ? '🤝' : ai >= 0 && a < b ? '🤖' : '🏆';
  $('endTitle').textContent = a === b ? "It's a draw!" : ai >= 0 ? (a > b ? 'You win!' : 'Computer wins!') : `Player ${a > b ? 1 : 2} wins!`;
  $('endScore').textContent = `${a} : ${b}`;
  setTimeout(() => g === done && $('end').showModal(), 500); // let the last move be seen
}

$('setup').querySelector('form').onsubmit = e => { e.preventDefault(); start(); };
$('resume').onclick = () => { show('game'); render(); nextMove(); };
$('menu').onclick = openMenu;
$('again').onclick = () => { $('end').close(); start(); };
$('toSetup').onclick = () => { $('end').close(); openMenu(); };
$('view').onclick = () => $('end').close();
// fullscreen (unsupported on iPhone Safari: the button stays hidden)
const fsButtons = document.querySelectorAll('.fs');
fsButtons.forEach(b => {
  b.hidden = !document.fullscreenEnabled;
  b.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
});
document.onfullscreenchange = () => fsButtons.forEach(b => (b.textContent = document.fullscreenElement ? '⤡' : '⤢'));
new ResizeObserver(() => g && render()).observe(stage);
addEventListener('keydown', e => { // 1-8 pick a color
  if (!$('game').hidden && !$('end').open) [$('palette'), $('palette2')][dual ? g.turn : 0].children[+e.key - 1]?.click();
});

if (window.__TAURI_INTERNALS__) import('./native.js'); // desktop (Tauri) build only: quit button, Esc, window fullscreen
