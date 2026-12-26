// A board is a list of polygons in unit coordinates. Adjacency, start cells, prize mirroring and drawing
// are all derived from the polygons, so any tiling (mixed, irregular, aperiodic) only needs a generator here.
const H = Math.sqrt(3) / 2; // height of a unit-side triangle

const key = p => Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4); // vertices that coincide get the same key
const ngon = (cx, cy, n, r, a0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(a0 + i * 2 * Math.PI / n), cy + r * Math.sin(a0 + i * 2 * Math.PI / n)]);
// area centroid (the plain vertex average is off for polygons with extra collinear vertices or concave corners)
const centroid = poly => {
  let a = 0, x = 0, y = 0;
  poly.forEach(([x0, y0], i) => { const [x1, y1] = poly[(i + 1) % poly.length], c = x0 * y1 - x1 * y0; a += c; x += (x0 + x1) * c; y += (y0 + y1) * c; });
  return [x / (3 * a), y / (3 * a)];
};
// Where a dot or number goes: the centroid, except in a concave cell (an L tetromino's centroid hugs its inner corner),
// where it is the sampled point farthest from the border.
const anchor = poly => {
  const c = centroid(poly), turn = (a, b, d) => (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]);
  const signs = poly.map((p, i) => Math.sign(Math.round(turn(p, poly[(i + 1) % poly.length], poly[(i + 2) % poly.length]) * 1e6))).filter(Boolean);
  if (signs.every(v => v === signs[0])) return c; // convex
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const inside = ([x, y]) => poly.reduce((n, p, i) => { const q = poly[(i + 1) % poly.length]; return n ^ ((p[1] > y) !== (q[1] > y) && x < p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }, 0);
  let best = c, room = inside(c) ? inradius(poly, c) : -1;
  for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) {
    const q = [x0 + ((x1 - x0) * i) / 16, y0 + ((y1 - y0) * j) / 16], r = inside(q) ? inradius(poly, q) : -1;
    if (r > room * 1.15) { best = q; room = r; } // only move for a clear gain, so symmetric pieces keep their centroid
  }
  return best;
};
const grid = (w, h, cell) => Array.from({ length: w * h }, (_, i) => cell(i % w, (i / w) | 0)); // row-major: i = y * w + x

// A smooth random wiggle for a unit edge: [[position along, offset across], ...], zero at both ends.
// odd: only the harmonics that are point-symmetric about the middle of the edge (an S shape).
const smoothCurve = (odd = false) => {
  const a = [0.22, 0.14, 0.08, 0.05].map((m, k) => (odd && k % 2 === 0 ? 0 : (Math.random() * 2 - 1) * m));
  return Array.from({ length: 9 }, (_, i) => { const t = (i + 1) / 10; return [t, a.reduce((s, c, k) => s + c * Math.sin((k + 1) * Math.PI * t), 0)]; });
};

// No two edges of the polygon cross (neighbours may touch at their shared corner).
function isSimple(poly) {
  const n = poly.length, cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const [a, b, c, d] = [poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n]];
    if (cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0) return false;
  }
  return true;
}

const turn = ([x, y], [cx, cy], a) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];

// ---- Escher tiles. An outline curve is a list of [along, across] points on a unit edge, 0 < along < 1, across > 0 = to the left.
// squareTile: translation tile (p1) on the unit square, the top and bottom edge copies of D, the left and right edge copies of E.
export const squareTile = (D, E) => [[0, 0], ...D.map(([t, o]) => [t, o]), [1, 0], ...E.map(([t, o]) => [1 + o, t]), [1, 1],
  ...D.map(([t, o]) => [t, 1 + o]).reverse(), [0, 1], ...E.map(([t, o]) => [o, t]).reverse()];

// chainTile: regular n-gon (n = 3, 4, 6) whose sides are all copies of the curve A, each the previous one turned about the corner between them.
export function chainTile(n, A) {
  const V = n === 4 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : n === 3 ? [[0, 0], [1, 0], [0.5, H]] : ngon(0, 0, 6, 1, Math.PI / 6);
  const [ux, uy] = [V[1][0] - V[0][0], V[1][1] - V[0][1]];
  let edge = A.map(([t, o]) => [V[0][0] + t * ux - o * uy, V[0][1] + t * uy + o * ux]);
  const sides = [edge];
  for (let i = 0; i < n - 1; i++) {
    const c = V[i + 1], p = V[i], q = V[(i + 2) % n], a = Math.atan2((p[0] - c[0]) * (q[1] - c[1]) - (p[1] - c[1]) * (q[0] - c[0]), (p[0] - c[0]) * (q[0] - c[0]) + (p[1] - c[1]) * (q[1] - c[1]));
    edge = edge.map(pt => turn(pt, c, a)).reverse(); sides.push(edge);
  }
  return { V, tile: V.flatMap((v, i) => [v, ...sides[i]]) };
}

// Cells of the rotation tilings above, in a W x T window centred on a lattice vertex (a 2-fold centre for p4 and p6, so the board is point-symmetric).
function rotationTiling(n, W, T) {
  const alpha = ((n - 2) * Math.PI) / n, inside = ([x, y]) => Math.abs(x) <= W / 2 + 1e-9 && Math.abs(y) <= T / 2 + 1e-9;
  for (let tries = 0; ; tries++) {
    // a triangle's three turns add up to a half turn, so its edge has to be point-symmetric (S-shaped) to close up
    const { V, tile } = chainTile(n, smoothCurve(n === 3));
    if (!isSimple(tile) && tries < 80) continue;
    const mid = V.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]), tiles = [{ poly: tile, corners: V, c: mid }], seen = new Set([key(mid)]);
    for (let i = 0; i < tiles.length; i++) for (const v of tiles[i].corners) for (const a of [alpha, -alpha]) {
      const c = turn(tiles[i].c, v, a), k = key(c);
      if (seen.has(k) || !inside(c)) continue;
      seen.add(k);
      tiles.push({ poly: tiles[i].poly.map(p => turn(p, v, a)), corners: tiles[i].corners.map(p => turn(p, v, a)), c });
    }
    return tiles.map(t => t.poly);
  }
}

// The "hat" (Smith, Myers, Kaplan and Goodman-Strauss, 2023): one 13-sided tile that tiles the plane only without repeating.
// It is a union of 8 kites of the deltoidal trihexagonal tiling (the kites above). Rather than the published substitution rules,
// the board is a random exact cover of a kite patch: every placement of the hat on the kite grid is found by trying its outline
// in all orientations at every kite vertex, then a depth-first search picks placements (reflected hats included) until
// every kite of the board is covered.
const HAT = [[0, 0], [-1, -1], [0, -2], [2, -2], [2, -1], [4, -2], [5, -1], [4, 0], [3, 0], [2, 2], [0, 3], [0, 2], [-1, 2]].map(([x, y]) => [x + y / 2, (y * Math.sqrt(3)) / 2]);

const inPoly = (poly, [x, y]) => poly.reduce((c, p, i) => { const q = poly[(i + 1) % poly.length]; return c ^ ((p[1] > y) !== (q[1] > y) && x < p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }, 0);
const area = poly => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

const hatCache = new Map();
function hatBoard(w, h) {
  if (!hatCache.has(w + ',' + h)) hatCache.set(w + ',' + h, hatPlaces(w, h));
  const { patch, places, by, order, clash } = hatCache.get(w + ',' + h), n = patch.length;
  // Exact cover by depth-first search with forward checking: `count[k]` is the number of hats that can still cover kite k,
  // and a kite left with none ends the branch at once. Branch on the kite with the fewest, among the first 40 still open.
  for (let tries = 0; tries < 60; tries++) {
    const at = new Int8Array(n).fill(-1), live = new Uint8Array(places.length).fill(1), count = Int32Array.from(by, l => l.length), put = []; let budget = 20000, from = 0;
    const fill = () => {
      while (from < order.length && at[order[from]] >= 0) from++;
      if (from === order.length) return true;
      const saved = from; let best = -1;
      for (let q = from, seen = 0; q < order.length && seen < 40; q++) if (at[order[q]] < 0) { seen++; if (best < 0 || count[order[q]] < count[best]) best = order[q]; }
      for (const j of by[best].filter(j => live[j]).sort(() => Math.random() - 0.5)) {
        if (--budget < 0) break;
        const dropped = []; let dead = false;
        places[j].forEach(i => (at[i] = 1));
        for (const c of clash[j]) if (live[c]) { live[c] = 0; dropped.push(c); for (const i of places[c]) if (--count[i] === 0 && at[i] < 0) dead = true; }
        put.push(j);
        if (!dead && fill()) return true;
        put.pop(); places[j].forEach(i => (at[i] = -1));
        for (const c of dropped) { live[c] = 1; for (const i of places[c]) count[i]++; }
        from = saved;
      }
      from = saved;
      return false;
    };
    if (fill()) return put.map(j => places[j].map(i => patch[i]));
  }
  throw new Error('no hat packing');
}

// All hats that fit on the kite patch of a w x h board, and the kites a board has to cover (the middle of the patch).
function hatPlaces(w, h) {
  const patch = GEN.kites(w + 8, h + 8), n = patch.length, cen = patch.map(centroid), pts = new Map();
  patch.forEach(k => k.forEach(p => pts.set(key(p), p)));
  // hat edges are 1 and sqrt(3) long, the kite's short and long sides: scale the hat so its unit is the kite's short side
  const side = Math.min(...patch[0].map((p, i) => Math.hypot(p[0] - patch[0][(i + 1) % 4][0], p[1] - patch[0][(i + 1) % 4][1])));
  const cell = 1.5, bin = new Map(); // spatial hash of kite centres
  cen.forEach((c, i) => { const b = Math.floor(c[0] / cell) + ',' + Math.floor(c[1] / cell); if (!bin.has(b)) bin.set(b, []); bin.get(b).push(i); });
  const near = (x0, y0, x1, y1) => { const out = []; for (let a = Math.floor(x0 / cell); a <= Math.floor(x1 / cell); a++) for (let b = Math.floor(y0 / cell); b <= Math.floor(y1 / cell); b++) out.push(...(bin.get(a + ',' + b) ?? [])); return out; };
  const found = new Map();
  for (const [vx, vy] of pts.values()) for (let r = 0; r < 24; r++) for (const m of [1, -1]) { // every vertex, rotation (15 degree steps) and reflection
    const c = Math.cos((r * Math.PI) / 12), sn = Math.sin((r * Math.PI) / 12);
    const poly = HAT.map(([x, y]) => [vx + side * (c * x - sn * m * y), vy + side * (sn * x + c * m * y)]);
    if (!poly.every(p => pts.has(key(p)))) continue; // a real hat has all its corners on kite corners
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), inside = near(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)).filter(i => inPoly(poly, cen[i]));
    // all 8 kites must lie wholly inside (a corner nudged towards the kite's centre stays inside the hat)
    if (inside.length !== 8 || !inside.every(i => patch[i].every(q => inPoly(poly, [q[0] + 0.02 * (cen[i][0] - q[0]), q[1] + 0.02 * (cen[i][1] - q[1])])))) continue;
    found.set(inside.sort((a, b) => a - b).join(), inside);
  }
  const places = [...found.values()], by = Array.from({ length: n }, () => []);
  places.forEach((pl, j) => pl.forEach(i => by[i].push(j)));
  // the board is the middle of the patch: the kites inside a window of the size of a w x h kites board
  const box = pts => [0, 1].map(d => [Math.min(...pts.map(p => p[d])), Math.max(...pts.map(p => p[d]))]), small = box(GEN.kites(w, h).map(centroid)), all = box(cen);
  const win = small.map(([lo, hi], d) => [(all[d][0] + all[d][1] - (hi - lo)) / 2, (all[d][0] + all[d][1] + (hi - lo)) / 2]);
  const order = cen.map((c, i) => i).filter(i => [0, 1].every(d => cen[i][d] >= win[d][0] - 1e-6 && cen[i][d] <= win[d][1] + 1e-6));
  const clash = places.map(pl => [...new Set(pl.flatMap(i => by[i]))]); // the hats that share a kite with this one, itself included
  return { patch, places, by, clash, order: order.sort((a, b) => cen[a][1] - cen[b][1] || cen[a][0] - cen[b][0]) };
}

// The outline of a union of kites: the sides that belong to one kite only, chained into a polygon with a vertex at every kite corner.
function kiteUnion(kites) {
  const edges = kites.flatMap(k => k.map((p, i) => [p, k[(i + 1) % 4]])), has = new Set(edges.map(([a, b]) => key(a) + '>' + key(b)));
  const next = new Map(edges.filter(([a, b]) => !has.has(key(b) + '>' + key(a))).map(([a, b]) => [key(a), [a, b]])), first = [...next.values()][0], poly = [];
  for (let e = first, i = 0; i <= edges.length; e = next.get(key(e[1])), i++) { poly.push(e[0]); if (key(e[1]) === key(first[0])) return poly; }
  throw new Error('kites do not form one outline');
}

// The 19 orientations of the 7 tetrominoes; type groups a piece with its mirror image (S/Z, L/J).
const ORIENTATIONS = (() => {
  const base = { I: [[0, 0], [1, 0], [2, 0], [3, 0]], O: [[0, 0], [1, 0], [0, 1], [1, 1]], T: [[0, 0], [1, 0], [2, 0], [1, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]], L: [[0, 0], [0, 1], [0, 2], [1, 2]] };
  const seen = new Set(), out = [];
  for (const [type, cells] of Object.entries(base)) for (let m = 0; m < 2; m++) for (let r = 0; r < 4; r++) {
    let c = cells.map(([x, y]) => [m ? -x : x, y]);
    for (let i = 0; i < r; i++) c = c.map(([x, y]) => [-y, x]);
    const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
    c = c.map(([x, y]) => [x - mx, y - my]).sort((p, q) => p[1] - q[1] || p[0] - q[0]); // row-major: c[0] is the cell met first
    const id = c.join(';');
    if (!seen.has(id)) { seen.add(id); out.push({ type, cells: c }); }
  }
  return out;
})();

// Random tetromino packing of a w x h square grid by depth-first search (first free cell, random piece); null if it takes too long.
// A placement is rejected at once when it leaves a small closed pocket whose size is not a multiple of 4: without that the search
// drowns in dead ends on big boards.
function packTetrominoes(w, h) {
  const at = new Int32Array(w * h).fill(-1), pieces = []; let budget = 20000;
  const pocketOk = sq => {
    const seen = new Set();
    for (const [X, Y] of sq) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const sx = X + dx, sy = Y + dy;
      if (sx < 0 || sx >= w || sy < 0 || sy >= h || at[sy * w + sx] >= 0 || seen.has(sy * w + sx)) continue;
      const comp = [sy * w + sx], mark = new Set(comp);
      for (let i = 0; i < comp.length && comp.length <= 12; i++) { // grow up to 13 cells: a bigger region is not a pocket
        const cx = comp[i] % w, cy = (comp[i] / w) | 0;
        for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + ex, ny = cy + ey, n = ny * w + nx;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && at[n] < 0 && !mark.has(n)) { mark.add(n); comp.push(n); }
        }
      }
      comp.forEach(c => seen.add(c));
      if (comp.length <= 12 && comp.length % 4) return false;
    }
    return true;
  };
  const fill = from => {
    let pos = from; while (pos < w * h && at[pos] >= 0) pos++;
    if (pos === w * h) return true;
    const x = pos % w, y = (pos / w) | 0;
    for (const o of [...ORIENTATIONS].sort(() => Math.random() - 0.5)) {
      const sq = o.cells.map(([cx, cy]) => [x + cx - o.cells[0][0], y + cy]);
      if (!sq.every(([X, Y]) => X >= 0 && X < w && Y < h && at[Y * w + X] < 0) || --budget < 0) continue;
      sq.forEach(([X, Y]) => (at[Y * w + X] = pieces.length)); pieces.push({ type: o.type, squares: sq });
      if (pocketOk(sq) && fill(pos)) return true;
      pieces.pop(); sq.forEach(([X, Y]) => (at[Y * w + X] = -1));
    }
    return false;
  };
  return fill(0) ? pieces : null;
}

// Outline of a polyomino with a vertex at every unit step, so neighbouring pieces share identical edges.
function outline(squares) {
  const next = new Map(), has = new Set();
  const edge = (a, b) => `${a}>${b}`;
  for (const [x, y] of squares) for (const [a, b] of [[[x, y], [x + 1, y]], [[x + 1, y], [x + 1, y + 1]], [[x + 1, y + 1], [x, y + 1]], [[x, y + 1], [x, y]]]) has.add(edge(a, b));
  for (const [x, y] of squares) for (const [a, b] of [[[x, y], [x + 1, y]], [[x + 1, y], [x + 1, y + 1]], [[x + 1, y + 1], [x, y + 1]], [[x, y + 1], [x, y]]])
    if (!has.has(edge(b, a))) next.set(a.join(), b); // an edge shared by two squares of the piece is inside it
  const start = [...next.values()][0], poly = [start];
  for (let p = next.get(start.join()); p.join() !== start.join(); p = next.get(p.join())) poly.push(p);
  return poly;
}

const GEN = {
  square: (w, h) => grid(w, h, (x, y) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]),
  // pointy-top hexagons of radius 1, odd rows shifted right
  hex: (w, h) => grid(w, h, (x, y) => {
    const cx = Math.sqrt(3) * (x + 0.5 + 0.5 * (y & 1)), cy = 1 + 1.5 * y;
    return Array.from({ length: 6 }, (_, a) => [cx + Math.cos(Math.PI / 6 + a * Math.PI / 3), cy + Math.sin(Math.PI / 6 + a * Math.PI / 3)]);
  }),
  // unit-side triangles, pointing up when x + y is even
  triangle: (w, h) => grid(w, h, (x, y) => {
    const l = x / 2, t = y * H, b = t + H;
    return (x + y) % 2 ? [[l, t], [l + 1, t], [l + 0.5, b]] : [[l, b], [l + 1, b], [l + 0.5, t]];
  }),
  // 4.8.8: octagons on a square lattice with a small square in every gap (unit edge length)
  octagon: (w, h) => {
    const A = 1 + Math.SQRT2, R = 1 / (2 * Math.sin(Math.PI / 8)); // lattice pitch, octagon radius
    return [...grid(w, h, (x, y) => ngon(A * (x + 0.5), A * (y + 0.5), 8, R, Math.PI / 8)),
      ...grid(w - 1, h - 1, (x, y) => ngon(A * (x + 1), A * (y + 1), 4, Math.SQRT1_2, 0))];
  },
  // 3.4.6.4: hexagons on a triangular lattice, a square on every lattice edge, a triangle in every lattice triangle
  trihex: (w, h) => {
    const D = 1 + Math.sqrt(3), id = (x, y) => y * w + x; // D: distance between hexagon centres
    const at = (x, y) => [D * (x + 0.5 * (y & 1)), D * H * y];
    const near = (x, y) => (y & 1 ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]])
      .map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h);
    const hexes = grid(w, h, (x, y) => ngon(...at(x, y), 6, 1, Math.PI / 6)), squares = [], triangles = [];
    hexes.forEach((_, i) => {
      const x = i % w, y = (i / w) | 0, nb = near(x, y);
      for (const q of nb) if (id(...q) > i) {
        const [ax, ay] = at(x, y), [bx, by] = at(...q), ux = (bx - ax) / D, uy = (by - ay) / D;
        squares.push([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, t]) => [(ax + bx) / 2 + 0.5 * (s * ux - t * uy), (ay + by) / 2 + 0.5 * (s * uy + t * ux)]));
        for (const r of nb) if (id(...r) > id(...q) && near(...q).some(n => n[0] === r[0] && n[1] === r[1])) {
          const P = [at(x, y), at(...q), at(...r)], gx = (P[0][0] + P[1][0] + P[2][0]) / 3, gy = (P[0][1] + P[1][1] + P[2][1]) / 3;
          triangles.push(P.map(([px, py]) => [gx + (px - gx) / D, gy + (py - gy) / D])); // vertex pulled in so the edge is 1
        }
      }
    });
    return [...hexes, ...squares, ...triangles];
  },
  // rhombille ("tumbling cubes"): rhombi of three orientations. From a triangular lattice with vertices coloured 0/1/2,
  // every triangle is merged with its neighbour across the edge that joins a 1 and a 2. The board is the rhombi whose centre
  // lies in a w x h rectangle centred on a rhombus, so it is point-symmetric and both starts are alike.
  rhombille: (w, h) => {
    const dirs = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], pos = (i, j) => [i + j / 2, j * H], cls = (i, j) => (((i - j) % 3) + 3) % 3;
    const W = 1.5 * w, T = 1.3 * h, cx = 1.5, cy = 0, rows = Math.ceil(T / (2 * H)) + 2, out = [];
    for (let j = -rows; j <= rows; j++) for (let i = Math.floor(cx - W / 2 - j / 2) - 2; i <= Math.ceil(cx + W / 2 - j / 2) + 2; i++) {
      if (cls(i, j) !== 1) continue;
      for (const k of [0, 2, 4]) { // the three neighbours of class 2
        const [di, dj] = dirs[k], [pi, pj] = dirs[(k + 5) % 6], [qi, qj] = dirs[(k + 1) % 6], u = pos(i, j), v = pos(i + di, j + dj);
        const c = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
        if (Math.abs(c[0] - cx) <= W / 2 + 1e-9 && Math.abs(c[1] - cy) <= T / 2 + 1e-9) out.push([u, pos(i + pi, j + pj), v, pos(i + qi, j + qj)]);
      }
    }
    return out;
  },
  // kites (deltoidal trihexagonal): the dual of 3.4.6.4. Every interior vertex of the trihex tiling becomes a kite
  // through the centres of the four cells around it. w x h counts the hexagons of the underlying board.
  kites: (w, h) => {
    const base = GEN.trihex(w, h), around = new Map();
    base.forEach((poly, i) => poly.forEach(p => { const k = key(p); if (!around.has(k)) around.set(k, { p, cells: [] }); around.get(k).cells.push(i); }));
    const cen = base.map(centroid);
    return [...around.values()].filter(v => v.cells.length === 4).map(({ p, cells }) =>
      cells.map(i => cen[i]).sort((a, b) => Math.atan2(a[1] - p[1], a[0] - p[0]) - Math.atan2(b[1] - p[1], b[0] - p[0])));
  },
  // Escher-style tilings: every cell has the same organic outline (random each game, redrawn until it is a simple polygon).
  // escher1: translation only (p1): top and bottom edges are copies of one curve, left and right of another.
  escher1: (w, h) => {
    for (let tries = 0; ; tries++) {
      const tile = squareTile(smoothCurve(), smoothCurve());
      if (isSimple(tile) || tries > 60) return grid(w, h, (x, y) => tile.map(([a, b]) => [x + a, y + b]));
    }
  },
  // escher3 / escher4 / escher6: a regular hexagon / square / triangle whose edges are all copies of one curve, each the
  // previous one turned about the vertex between them. The tiling is the tile turned by its corner angle about every
  // corner, so the cells are rotated copies of one another (plane groups p3, p4, p6) and the board is the cells in a window.
  escher3: (w, h) => rotationTiling(6, Math.sqrt(3) * w, 1.5 * h + 0.5),
  escher4: (w, h) => rotationTiling(4, w, h),
  escher6: (w, h) => rotationTiling(3, w / 2 + 0.5, h * H),
  // The hat: see hatBoard. Redrawn until both starts have as many neighbours; w x h counts the hexagons of the kite patch.
  hat: (w, h) => {
    for (let attempt = 0; ; attempt++) {
      const cells = hatBoard(w, h).map(kiteUnion), adj = adjacency(cells), d = cells.map(anchor).map(c => c[0] + c[1]);
      const [a, b] = [Math.min(...d), Math.max(...d)].map(v => d.indexOf(v));
      if (adj[a].length === adj[b].length || attempt > 30) return cells;
    }
  },
  // Gulls: a hand-drawn translation tile (p1): wings up (the V in the top and bottom edge), a head on the right edge.
  gulls: (w, h) => {
    const tile = squareTile(Array.from({ length: 15 }, (_, i) => { const t = (i + 1) / 16; return [t, 0.5 * (1 - Math.abs(2 * t - 1)) ** 1.2]; }),
      Array.from({ length: 15 }, (_, i) => { const t = (i + 1) / 16; return [t, -0.28 * Math.exp(-(((t - 0.62) / 0.13) ** 2))]; }));
    return grid(w, h, (x, y) => tile.map(([a, b]) => [x + a, y + b]));
  },
  // Tetris: the board is packed with random tetrominoes (made of unit squares). Redrawn until the pieces on both starts
  // have as many neighbours. w * h must be a multiple of 4 (see dims).
  // shortcut: only the neighbour count is matched, not the piece shape (matching both took seconds on a 40 x 40 board).
  tetris: (w, h) => {
    for (let attempt = 0; ; attempt++) {
      const pieces = packTetrominoes(w, h);
      if (!pieces) continue;
      const cells = pieces.map(p => outline(p.squares)), cen = cells.map(anchor), adj = adjacency(cells);
      const d = cells.map((_, i) => cen[i][0] + cen[i][1]), [a, b] = [Math.min(...d), Math.max(...d)].map(v => d.indexOf(v));
      if (adj[a].length === adj[b].length || attempt > 100) return cells;
    }
  },
  // Penrose P3 (thick and thin rhombi, never repeating): deflate a wheel of ten Robinson triangles, glue the halves
  // into rhombi, keep those whose centre lies in a w x h rectangle. rot: random, so every game gets another patch.
  // shortcut: the label's cell count (rot = 0) can differ by a few cells from the real board; no point-symmetry, so prizes and starts are only roughly fair.
  penrose: (w, h, rot = Math.random() * 2 * Math.PI) => {
    const F = (1 + Math.sqrt(5)) / 2, lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    // the wheel must cover the rectangle (inscribed radius = 0.95 R) plus a margin for the unpaired fringe
    const n = Math.max(2, Math.ceil(Math.log((0.5 * Math.hypot(w, h) + 3) / 0.95) / Math.log(F))), R = F ** n; // R: so the final edge is 1
    let tris = Array.from({ length: 10 }, (_, i) => {
      let B = [R * Math.cos((2 * i - 1) * Math.PI / 10 + rot), R * Math.sin((2 * i - 1) * Math.PI / 10 + rot)];
      let C = [R * Math.cos((2 * i + 1) * Math.PI / 10 + rot), R * Math.sin((2 * i + 1) * Math.PI / 10 + rot)];
      if (i % 2 === 0) [B, C] = [C, B];
      return [0, [0, 0], B, C]; // [kind, apex or corner A, B, C]; kind 0: golden triangle (36° apex), 1: gnomon (108° apex)
    });
    for (let k = 0; k < n; k++) tris = tris.flatMap(([c, A, B, C]) => {
      if (c === 0) { const P = lerp(A, B, 1 / F); return [[0, C, P, B], [1, P, C, A]]; }
      const Q = lerp(B, A, 1 / F), S = lerp(B, C, 1 / F);
      return [[1, S, C, A], [1, Q, S, B], [0, S, Q, A]];
    });
    const half = new Map(), rhombi = [];
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    for (const [c, ...V] of tris) { // two triangles of one kind sharing their base (the side opposite the apex) make a rhombus
      const i = V.findIndex((v, j) => Math.abs(d(v, V[(j + 1) % 3]) - d(v, V[(j + 2) % 3])) < 1e-6), apex = V[i], p = V[(i + 1) % 3], q = V[(i + 2) % 3];
      const a = key(p), b = key(q), id = c + (a < b ? a + '|' + b : b + '|' + a), twin = half.get(id);
      if (twin) { rhombi.push([apex, p, twin, q]); half.delete(id); } else half.set(id, apex);
    }
    return rhombi.filter(poly => {
      const x = poly.reduce((s, p) => s + p[0], 0) / 4, y = poly.reduce((s, p) => s + p[1], 0) / 4;
      return Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2;
    });
  },
};

// Actual [columns, rows] of a w x h request. A triangle board is only point-symmetric (fair for both corners)
// when w + h is odd, so an even sum gets one extra row. Offset-row hexagon lattices (trihex) need an even number of rows.
// The tetrominoes cover w * h unit squares, so that must be a multiple of 4. Kites come from the trihex board.
export const dims = (shape, w, h) => {
  if (shape === 'tetris') { while ((w * h) % 4) h++; return [w, h]; }
  // shortcut: hat boards stop at 12 x 12 hexagons (~110 hats), the packing search gets slow beyond that; a smarter generator would grow the board from the published substitution rules
  if (shape === 'hat') return [Math.min(w, 12), Math.min(h + (h % 2), 12)];
  if (shape === 'escher4') return [w + (w % 2), h + (h % 2)]; // the window is centred on a vertex, so it holds an even number of cells
  return [w, (shape === 'triangle' && (w + h) % 2 === 0) || ((shape === 'trihex' || shape === 'kites' || shape === 'hat') && h % 2) ? h + 1 : h];
};
export const cellCount = (shape, w, h) => (shape === 'tetris' ? (w * dims(shape, w, h)[1]) / 4 : shape === 'hat' ? Math.round(GEN.kites(...dims(shape, w, h)).length / 8) : GEN[shape](...dims(shape, w, h), 0).length);

// Two cells are neighbours when they share an edge (touching at a corner does not count).
function adjacency(cells) {
  const edges = new Map(), adj = cells.map(() => new Set());
  cells.forEach((poly, i) => poly.forEach((p, j) => {
    const a = key(p), b = key(poly[(j + 1) % poly.length]), e = a < b ? a + '|' + b : b + '|' + a, o = edges.get(e);
    if (o === undefined) edges.set(e, i); else { adj[i].add(o); adj[o].add(i); } // two cells may share several edges (wavy or stepped borders)
  }));
  return adj.map(s => [...s]);
}

// Distance from the centroid to the nearest edge: the room a dot or number has inside the cell.
const inradius = (poly, [cx, cy]) => Math.min(...poly.map((p, j) => {
  const q = poly[(j + 1) % poly.length], dx = q[0] - p[0], dy = q[1] - p[1];
  const t = Math.max(0, Math.min(1, ((cx - p[0]) * dx + (cy - p[1]) * dy) / (dx * dx + dy * dy))); // nearest point on the segment, for concave cells
  return Math.hypot(cx - p[0] - t * dx, cy - p[1] - t * dy);
}));

export function tiling(shape, w, h) {
  const cells = GEN[shape](...dims(shape, w, h)), pts = cells.flat();
  const cen = cells.map(anchor);
  const lo = d => Math.min(...pts.map(p => p[d])), hi = d => Math.max(...pts.map(p => p[d]));
  return { cells, cen, adj: adjacency(cells), rad: cells.map((p, i) => inradius(p, cen[i])), box: [lo(0), lo(1), hi(0), hi(1)] };
}
