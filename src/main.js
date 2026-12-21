import { newGame, play, allowed, score } from './game.js';

const PALETTE = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6'];
const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d'), stage = $('stage');
const KEY = 'color-wars';
let g;

// ---- setup screen -------------------------------------------------------
const portrait = innerHeight > innerWidth;
const cfg = { shape: 'square', w: portrait ? 12 : 18, h: portrait ? 18 : 12, k: 6 };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY))); } catch {}
if (!['square', 'hex'].includes(cfg.shape)) cfg.shape = 'square';
document.querySelector(`input[name=shape][value=${cfg.shape}]`).checked = true;
for (const id of ['w', 'h', 'k']) $(id).value = cfg[id];

function syncSetup() {
  cfg.shape = document.querySelector('input[name=shape]:checked').value;
  for (const id of ['w', 'h', 'k']) $(id + 'v').textContent = cfg[id] = +$(id).value;
  $('swatches').replaceChildren(...PALETTE.slice(0, cfg.k).map(c => Object.assign(document.createElement('i'), { style: `background:${c}` })));
  $('info').textContent = `${cfg.w} × ${cfg.h} = ${cfg.w * cfg.h} cells`;
  try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {}
}
document.querySelector('#setup form').oninput = syncSetup;
syncSetup();

const show = screen => { $('setup').hidden = screen !== 'setup'; $('game').hidden = screen !== 'game'; };
const openMenu = () => { $('resume').hidden = !g || g.over; show('setup'); };

function start() {
  g = newGame(cfg.shape, cfg.w, cfg.h, cfg.k);
  $('palette').replaceChildren(...PALETTE.slice(0, g.k).map((col, c) => {
    const b = document.createElement('button');
    b.type = 'button'; b.style.background = col; b.textContent = c + 1; b.ariaLabel = 'Color ' + (c + 1);
    b.onclick = () => { if (play(g, c)) { render(); g.over && finish(); } };
    return b;
  }));
  show('game');
  render();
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
    const o = g.owner[i];
    if (o >= 0) {
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, 0, 7);
      ctx.fillStyle = o ? '#000' : '#fff'; ctx.fill();
      ctx.strokeStyle = o ? '#fff' : '#000'; ctx.stroke();
    }
  });
  const s = score(g), n = w * h;
  s.forEach((v, p) => {
    $('n' + p).textContent = v;
    $('bar' + p).style.width = (v / n) * 100 + '%';
    $('p' + p).classList.toggle('active', !g.over && g.turn === p);
  });
  [...$('palette').children].forEach((btn, c) => {
    btn.disabled = g.over || !allowed(g, c);
    btn.classList.toggle('mine', g.cur[g.turn] === c);
  });
}

// ---- winner dialog ------------------------------------------------------
function finish() {
  const [a, b] = score(g), done = g;
  $('trophy').textContent = a === b ? '🤝' : '🏆';
  $('endTitle').textContent = a === b ? "It's a draw!" : `Player ${a > b ? 1 : 2} wins!`;
  $('endScore').textContent = `${a} : ${b}`;
  setTimeout(() => g === done && $('end').showModal(), 500); // let the last move be seen
}

$('setup').querySelector('form').onsubmit = e => { e.preventDefault(); start(); };
$('resume').onclick = () => { show('game'); render(); };
$('menu').onclick = openMenu;
$('again').onclick = () => { $('end').close(); start(); };
$('toSetup').onclick = () => { $('end').close(); openMenu(); };
$('view').onclick = () => $('end').close();
new ResizeObserver(() => g && render()).observe(stage);
addEventListener('keydown', e => { // 1-8 pick a color
  if (!$('game').hidden && !$('end').open) $('palette').children[+e.key - 1]?.click();
});
