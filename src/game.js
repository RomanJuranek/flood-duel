// Pure game logic: no DOM. owner[i] is -1 (free), 0 or 1; color[i] is 0..k-1.
const DIRS = {
  square: [[[1, 0], [-1, 0], [0, -1], [0, 1]]],
  // odd-r offset hex grid: neighbours depend on row parity
  hex: [[[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]],
        [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]]],
};

export function neighbors(shape, w, h, i) {
  const x = i % w, y = (i / w) | 0;
  const d = DIRS[shape][shape === 'hex' ? y & 1 : 0];
  return d.map(([dx, dy]) => [x + dx, y + dy])
    .filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h)
    .map(([a, b]) => b * w + a);
}

// Random colouring where no same-colour connected cluster exceeds `cap` cells.
// shortcut: with very few colours (hex + 3) no colour may fit; then the smallest cluster is taken, so cap is best-effort.
export function genColors(shape, w, h, k, cap) {
  const n = w * h, color = Array(n).fill(-1), root = Array.from({ length: n }, (_, i) => i), size = Array(n).fill(1);
  const find = i => (root[i] === i ? i : (root[i] = find(root[i])));
  for (let i = 0; i < n; i++) {
    const near = neighbors(shape, w, h, i).filter(j => color[j] >= 0);
    const sizes = Array.from({ length: k }, (_, c) =>
      1 + [...new Set(near.filter(j => color[j] === c).map(find))].reduce((s, r) => s + size[r], 0));
    const fits = sizes.flatMap((s, c) => (s <= cap ? [c] : []));
    const pool = fits.length ? fits : [sizes.indexOf(Math.min(...sizes))];
    const c = pool[(Math.random() * pool.length) | 0];
    color[i] = c;
    for (const j of near) if (color[j] === c && find(j) !== find(i)) { size[find(i)] += size[find(j)]; root[find(j)] = find(i); }
  }
  return color;
}

// swap: Player 1 starts bottom-right and Player 2 top-left (the player with the top palette starts on top)
// prizes: how many cells are worth more than 1 point (see addPrizes)
export function newGame(shape, w, h, k, color, maxCluster = 4, swap = false, prizes = 0) {
  const n = w * h, starts = swap ? [n - 1, 0] : [0, n - 1];
  color ??= genColors(shape, w, h, k, maxCluster);
  const owner = Array(n).fill(-1);
  owner[starts[0]] = 0; owner[starts[1]] = 1;
  const g = {
    shape, w, h, k, color, owner, turn: 0, over: false,
    weight: Array(n).fill(1), total: n, // points per cell, and their sum
    adj: Array.from({ length: n }, (_, i) => neighbors(shape, w, h, i)),
    cur: [color[starts[0]], color[starts[1]]], // each player's current region colour
    seen: {}, // how often each (colours, turn) position occurred since the last capture
  };
  // a start cell owns the same-coloured cells connected to it
  flood(g, 0, g.cur[0], true);
  flood(g, 1, g.cur[1], true);
  g.seen[g.cur + ',0'] = 1;
  addPrizes(g, starts, prizes);
  return g;
}

// Prize cells are placed in point-mirrored pairs so neither start is favoured, and are worth 2-5 points:
// the further from the nearest start (in steps), the more.
// shortcut: on hex boards the mirror is only approximate (row parity), and distance ignores colours; fine for fairness by eye.
function addPrizes(g, starts, prizes) {
  const n = g.owner.length, dist = Array(n).fill(-1), q = [...starts];
  starts.forEach(s => (dist[s] = 0));
  for (let j = 0; j < q.length; j++)
    for (const nb of g.adj[q[j]]) if (dist[nb] < 0) { dist[nb] = dist[q[j]] + 1; q.push(nb); }
  const dmax = dist[q[q.length - 1]] || 1;
  const free = [];
  for (let i = 0; i < n >> 1; i++) if (g.owner[i] < 0 && g.owner[n - 1 - i] < 0) free.push(i);
  for (let p = 0; p < prizes >> 1 && free.length; p++) {
    const i = free.splice((Math.random() * free.length) | 0, 1)[0];
    g.weight[i] = g.weight[n - 1 - i] = 2 + Math.round(3 * dist[i] / dmax);
  }
  g.total = g.weight.reduce((a, b) => a + b);
}

// Colour p's region c and absorb every connected free c-cell; returns how many were absorbed.
function flood(g, p, c, apply) {
  const q = [], seen = new Set();
  g.owner.forEach((o, i) => o === p && q.push(i));
  for (let j = 0; j < q.length; j++)
    for (const nb of g.adj[q[j]])
      if (g.owner[nb] < 0 && g.color[nb] === c && !seen.has(nb)) { seen.add(nb); q.push(nb); }
  if (apply) { q.forEach(i => (g.color[i] = c)); seen.forEach(i => (g.owner[i] = p)); }
  return seen.size;
}

export const allowed = (g, c) => c !== g.cur[1 - g.turn];
export const score = g => g.owner.reduce((s, o, i) => { if (o >= 0) s[o] += g.weight[i]; return s; }, [0, 0]);

const canGain = (g, p) =>
  Array.from({ length: g.k }, (_, c) => c).some(c => c !== g.cur[1 - p] && flood(g, p, c, false) > 0);

// Owned cells never become free again, so a region with no free neighbour can never grow.
const stuck = (g, p) => !g.owner.some((o, i) => o === p && g.adj[i].some(j => g.owner[j] < 0));

export function play(g, c) {
  if (g.over || !allowed(g, c)) return false;
  const gain = flood(g, g.turn, c, true);
  g.cur[g.turn] = c;
  g.turn = 1 - g.turn;
  if (gain) g.seen = {};
  const key = g.cur + ',' + g.turn;
  g.seen[key] = (g.seen[key] ?? 0) + 1;
  // play on even after a majority: the remaining points still change the final score
  g.over = stuck(g, 0) || stuck(g, 1)        // a player can never gain again
    || (!canGain(g, 0) && !canGain(g, 1))    // both are blocked by each other's colours
    || g.seen[key] >= 3;                     // same position 3 times without a capture: stalemate guard against endless passing
  return true;
}

// Board size that fills an aw x ah px area with comfortable cells (pitch >= 28 px, ~11 cells across the short side).
export function fitBoard(shape, aw, ah) {
  const p = Math.max(28, Math.min(aw, ah) / 11), r = p / Math.sqrt(3); // p: cell pitch, r: hex radius
  const [w, h] = shape === 'hex' ? [aw / p - 0.5, (ah / r - 0.5) / 1.5] : [aw / p, ah / p];
  return [w, h].map(v => Math.min(40, Math.max(4, Math.floor(v))));
}
