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

export function newGame(shape, w, h, k, color) {
  const n = w * h;
  color ??= Array.from({ length: n }, () => (Math.random() * k) | 0);
  const owner = Array(n).fill(-1);
  owner[0] = 0; owner[n - 1] = 1;
  return {
    shape, w, h, k, color, owner, turn: 0, over: false,
    adj: Array.from({ length: n }, (_, i) => neighbors(shape, w, h, i)),
    cur: [color[0], color[n - 1]], // each player's current region colour
  };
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
export const score = g => [0, 1].map(p => g.owner.filter(o => o === p).length);

const canGain = (g, p) =>
  Array.from({ length: g.k }, (_, c) => c).some(c => c !== g.cur[1 - p] && flood(g, p, c, false) > 0);

export function play(g, c) {
  if (g.over || !allowed(g, c)) return false;
  flood(g, g.turn, c, true);
  g.cur[g.turn] = c;
  g.turn = 1 - g.turn;
  // over when the board is full or nobody can gain anything any more
  g.over = !canGain(g, 0) && !canGain(g, 1);
  return true;
}
