// Pure game logic: no DOM. owner[i] is -1 (free), 0 or 1; color[i] is 0..k-1.
import { tiling } from './tilings.js';

// Random colouring where no same-colour connected cluster exceeds `cap` cells.
// shortcut: with very few colours (hex + 3) no colour may fit; then the smallest cluster is taken, so cap is best-effort.
export function genColors(adj, k, cap) {
  const n = adj.length, color = Array(n).fill(-1), root = Array.from({ length: n }, (_, i) => i), size = Array(n).fill(1);
  const find = i => (root[i] === i ? i : (root[i] = find(root[i])));
  for (let i = 0; i < n; i++) {
    const near = adj[i].filter(j => color[j] >= 0);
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

// w x h is the size asked for; the tiling decides the real cell count (see dims).
// swap: Player 1 starts bottom-right and Player 2 top-left (the player with the top palette starts on top)
// prizes: how many cells are worth more than 1 point (see addPrizes)
export function newGame(shape, w, h, k, color, maxCluster = 4, swap = false, prizes = 0) {
  const board = tiling(shape, w, h), { adj, cen } = board, n = adj.length;
  // the starts are the cells furthest apart along the diagonal: top-left and bottom-right
  const diag = cen.map(([x, y]) => x + y), tl = diag.indexOf(Math.min(...diag)), br = diag.indexOf(Math.max(...diag));
  const starts = swap ? [br, tl] : [tl, br];
  const make = color => {
    const owner = Array(n).fill(-1);
    owner[starts[0]] = 0; owner[starts[1]] = 1;
    const g = {
      shape, w, h, k, color, owner, turn: 0, over: false, starts, ...board,
      weight: Array(n).fill(1), total: n, // points per cell, and their sum
      cur: [color[starts[0]], color[starts[1]]], // each player's current region colour
      seen: {}, // how often each (colours, turn) position occurred since the last capture
    };
    // a start cell owns the same-coloured cells connected to it
    flood(g, 0, g.cur[0], true);
    flood(g, 1, g.cur[1], true);
    g.seen[g.cur + ',0'] = 1;
    return g;
  };
  let g = make(color ?? genColors(adj, k, maxCluster));
  // a random board can open with a player boxed in by the opponent's colour: draw again (not for a given board)
  // shortcut: gives up after 50 draws, which only matters for 3 colours on a tiny board
  for (let t = 0; !color && t < 50 && !(canGain(g, 0) && canGain(g, 1)); t++) g = make(genColors(adj, k, maxCluster));
  addPrizes(g, starts, prizes);
  return g;
}

// Prize cells are placed in point-mirrored pairs so neither start is favoured, and are worth 2-5 points:
// the further from the nearest start (in steps), the more.
// shortcut: the mirror is the cell nearest to the reflected centroid, so it is exact on symmetric boards and only close on irregular ones.
function addPrizes(g, starts, prizes) {
  const n = g.owner.length, dist = Array(n).fill(-1), q = [...starts];
  starts.forEach(s => (dist[s] = 0));
  for (let j = 0; j < q.length; j++)
    for (const nb of g.adj[q[j]]) if (dist[nb] < 0) { dist[nb] = dist[q[j]] + 1; q.push(nb); }
  const dmax = dist[q[q.length - 1]] || 1;
  const [x0, y0, x1, y1] = g.box;
  g.mirror = g.cen.map(([x, y]) => { // nearest cell to the point reflection of this one through the board centre
    let best = 0, bd = Infinity;
    g.cen.forEach(([a, b], j) => { const d = (a - (x0 + x1 - x)) ** 2 + (b - (y0 + y1 - y)) ** 2; if (d < bd) { bd = d; best = j; } });
    return best;
  });
  const free = [];
  const big = 0.4 * Math.max(...g.rad); // a number would be unreadable in the small cells of a mixed tiling
  for (let i = 0; i < n; i++) { const m = g.mirror[i]; if (i < m && g.mirror[m] === i && g.owner[i] < 0 && g.owner[m] < 0 && g.rad[i] >= big && g.rad[m] >= big) free.push(i); }
  for (let p = 0; p < prizes >> 1 && free.length; p++) {
    const i = free.splice((Math.random() * free.length) | 0, 1)[0];
    g.weight[i] = g.weight[g.mirror[i]] = 2 + Math.round(3 * dist[i] / dmax);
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
  const walled = [0, 1].find(p => stuck(g, p)); // this player can never gain again
  if (walled !== undefined) g.owner.forEach((o, i) => o < 0 && (g.owner[i] = 1 - walled)); // the other can still reach every free cell
  g.over = walled !== undefined
    || (!canGain(g, 0) && !canGain(g, 1))    // both are blocked by each other's colours
    || g.seen[key] >= 3;                     // same position 3 times without a capture: stalemate guard against endless passing
  return true;
}

// Board size that fills an aw x ah px area with comfortable cells (pitch >= 28 px, ~11 cells across the short side).
export function fitBoard(shape, aw, ah) {
  shape = { escher3: 'hex', escher6: 'triangle' }[shape] ?? shape; // same cell grids; escher1, escher4 and gulls are square-like
  const p = Math.max(28, Math.min(aw, ah) / 11), r = p / Math.sqrt(3), t = 1.6 * p, m = 1.9 * p; // p: cell pitch, r: hex radius, t: triangle side, m: lattice pitch of the mixed tilings (small cells stay readable)
  const [w, h] = { hex: [aw / p - 0.5, (ah / r - 0.5) / 1.5], triangle: [2 * aw / t - 1, ah / (t * Math.sqrt(3) / 2)],
    octagon: [aw / m, ah / m], penrose: [aw / (1.1 * p), ah / (1.1 * p)], trihex: [aw / m - 0.5, ah / (m * Math.sqrt(3) / 2)],
    rhombille: [aw / (1.65 * p), ah / (1.43 * p)], kites: [aw / (3 * p) - 0.5, ah / (3 * p * Math.sqrt(3) / 2)], hat: [aw / (3 * p) - 0.5, ah / (3 * p * Math.sqrt(3) / 2)], tetris: [aw / (0.8 * p), ah / (0.8 * p)], pentomino: [aw / (0.8 * p), ah / (0.8 * p)], polyomino: [aw / (0.8 * p), ah / (0.8 * p)] }[shape] ?? [aw / p, ah / p]; // escher: unit cells like squares
  return [w, h].map(v => Math.min(40, Math.max(4, Math.floor(v))));
}
