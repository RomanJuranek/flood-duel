import { newGame, play, allowed, score, fitBoard } from './game.js';
import { pickMove } from './ai.js';

const PALETTE = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6'];
const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d'), stage = $('stage');
const KEY = 'flood-duel';
$('ver').textContent = 'v' + __APP_VERSION__; // injected from package.json at build time
let g, dual, ai = -1; // ai: computer level (0-2) playing Player 2, or -1 for two humans

// ---- setup screen -------------------------------------------------------
const cfg = { opp: 'ai', level: 1, shape: 'square', w: 12, h: 12, k: 6, c: 4, p: 4, manual: false }; // manual: size set by hand, not fitted to the screen
try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY))); } catch {}
const radio = (name, v) => document.querySelector(`input[name=${name}][value="${v}"]`);
const DEFAULTS = { opp: 'ai', level: 1, shape: 'square' };
for (const name in DEFAULTS) (radio(name, cfg[name]) ?? radio(name, DEFAULTS[name])).checked = true;
for (const id of ['w', 'h', 'k', 'c', 'p']) $(id).value = cfg[id];

function syncSetup() {
  for (const name in DEFAULTS) cfg[name] = document.querySelector(`input[name=${name}]:checked`).value;
  $('levels').hidden = cfg.opp !== 'ai';
  for (const id of ['w', 'h', 'k', 'c', 'p']) $(id + 'v').textContent = cfg[id] = +$(id).value;
  $('swatches').replaceChildren(...PALETTE.slice(0, cfg.k).map(c => Object.assign(document.createElement('i'), { style: `background:${c}` })));
  $('cells').textContent = `${cfg.w} × ${cfg.h} = ${cfg.w * cfg.h} cells`;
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
  const { shape, w, h } = g, hex = shape === 'hex';
  const dpr = devicePixelRatio || 1, aw = stage.clientWidth * dpr, ah = stage.clientHeight * dpr;
  if (!aw || !ah) return; // screen hidden
  const r = hex ? Math.min(aw / (Math.sqrt(3) * (w + 0.5)), ah / (1.5 * h + 0.5)) : Math.min(aw / w, ah / h) / 2;
  const cw = hex ? Math.sqrt(3) * r : 2 * r;
  canvas.width = Math.ceil(hex ? cw * (w + 0.5) : cw * w);
  canvas.height = Math.ceil(hex ? r * (1.5 * h + 0.5) : cw * h);
  canvas.style.width = canvas.width / dpr + 'px';
  canvas.style.height = canvas.height / dpr + 'px';
  ctx.lineWidth = Math.max(1, r * 0.07);
  g.color.forEach((c, i) => {
    const x = i % w, y = (i / w) | 0;
    const cx = hex ? cw * (x + 0.5 + 0.5 * (y & 1)) : cw * (x + 0.5);
    const cy = hex ? r * (1 + 1.5 * y) : cw * (y + 0.5);
    ctx.beginPath();
    if (hex) for (let a = 0; a < 6; a++) ctx.lineTo(cx + r * Math.cos(Math.PI / 6 + a * Math.PI / 3), cy + r * Math.sin(Math.PI / 6 + a * Math.PI / 3));
    else ctx.rect(cx - r, cy - r, cw, cw);
    ctx.closePath();
    ctx.fillStyle = PALETTE[c]; ctx.fill();
    ctx.strokeStyle = '#14141b'; ctx.stroke();
    const o = g.owner[i], v = g.weight[i]; // v > 1: prize cell, shows its points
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
