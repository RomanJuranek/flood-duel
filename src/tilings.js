// A board is a list of polygons in unit coordinates. Adjacency, start cells, prize mirroring and drawing
// are all derived from the polygons, so any tiling (mixed, irregular, aperiodic) only needs a generator here.
const H = Math.sqrt(3) / 2; // height of a unit-side triangle

const key = p => Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4); // vertices that coincide get the same key
const ngon = (cx, cy, n, r, a0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(a0 + i * 2 * Math.PI / n), cy + r * Math.sin(a0 + i * 2 * Math.PI / n)]);
const grid = (w, h, cell) => Array.from({ length: w * h }, (_, i) => cell(i % w, (i / w) | 0)); // row-major: i = y * w + x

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
export const dims = (shape, w, h) => [w, (shape === 'triangle' && (w + h) % 2 === 0) || (shape === 'trihex' && h % 2) ? h + 1 : h];
export const cellCount = (shape, w, h) => GEN[shape](...dims(shape, w, h), 0).length;

// Two cells are neighbours when they share an edge (touching at a corner does not count).
function adjacency(cells) {
  const edges = new Map(), adj = cells.map(() => []);
  cells.forEach((poly, i) => poly.forEach((p, j) => {
    const a = key(p), b = key(poly[(j + 1) % poly.length]), e = a < b ? a + '|' + b : b + '|' + a, o = edges.get(e);
    if (o === undefined) edges.set(e, i); else { adj[i].push(o); adj[o].push(i); }
  }));
  return adj;
}

// Distance from the centroid to the nearest edge: the room a dot or number has inside the cell.
const inradius = (poly, [cx, cy]) => Math.min(...poly.map((p, j) => {
  const q = poly[(j + 1) % poly.length], dx = q[0] - p[0], dy = q[1] - p[1];
  return Math.abs(dx * (cy - p[1]) - dy * (cx - p[0])) / Math.hypot(dx, dy);
}));

export function tiling(shape, w, h) {
  const cells = GEN[shape](...dims(shape, w, h)), pts = cells.flat();
  const cen = cells.map(poly => [0, 1].map(d => poly.reduce((s, p) => s + p[d], 0) / poly.length));
  const lo = d => Math.min(...pts.map(p => p[d])), hi = d => Math.max(...pts.map(p => p[d]));
  return { cells, cen, adj: adjacency(cells), rad: cells.map((p, i) => inradius(p, cen[i])), box: [lo(0), lo(1), hi(0), hi(1)] };
}
