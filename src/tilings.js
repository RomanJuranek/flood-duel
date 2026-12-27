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
// A board is a window cut from a patch built with the substitution system of the hat paper: four metatiles H, T, P, F, each a cluster of
// hats, and a rule that assembles 29 of them into a patch that is again made of bigger H, T, P and F. Every level is a valid tiling,
// so there is no search. The metatile outlines and the assembly rules follow Craig S. Kaplan's "hatviz" (https://github.com/isohedral/hatviz):
//
//   BSD 3-Clause License. Copyright (c) 2023, Craig S. Kaplan. Redistribution and use in source and binary forms, with or without
//   modification, are permitted provided that the following conditions are met: 1. Redistributions of source code must retain the above
//   copyright notice, this list of conditions and the following disclaimer. 2. Redistributions in binary form must reproduce the above
//   copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the
//   distribution. 3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products
//   derived from this software without specific prior written permission. THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND
//   CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY
//   AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT,
//   INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
//   SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT,
//   STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF
//   THE POSSIBILITY OF SUCH DAMAGE.
//
// Affine maps are [a, b, tx, c, d, ty]; points are [x, y]. Hat units: the short edge is 1 and the area is 8 * sqrt(3).
const inPoly = (poly, [x, y]) => poly.reduce((c, p, i) => { const q = poly[(i + 1) % poly.length]; return c ^ ((p[1] > y) !== (q[1] > y) && x < p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }, 0);
const HR3 = Math.sqrt(3) / 2, hexPt = (x, y) => [x + 0.5 * y, HR3 * y];
const HAT = [[0, 0], [-1, -1], [0, -2], [2, -2], [2, -1], [4, -2], [5, -1], [4, 0], [3, 0], [2, 2], [0, 3], [0, 2], [-1, 2]].map(([x, y]) => hexPt(x, y));
const mmul = (A, B) => [A[0] * B[0] + A[1] * B[3], A[0] * B[1] + A[1] * B[4], A[0] * B[2] + A[1] * B[5] + A[2], A[3] * B[0] + A[4] * B[3], A[3] * B[1] + A[4] * B[4], A[3] * B[2] + A[4] * B[5] + A[5]];
const minv = T => { const d = T[0] * T[4] - T[1] * T[3]; return [T[4] / d, -T[1] / d, (T[1] * T[5] - T[2] * T[4]) / d, -T[3] / d, T[0] / d, (T[2] * T[3] - T[0] * T[5]) / d]; };
const mpt = (M, [x, y]) => [M[0] * x + M[1] * y + M[2], M[3] * x + M[4] * y + M[5]];
const mtrans = (x, y) => [1, 0, x, 0, 1, y], mrot = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0];
const mrotAbout = (p, a) => mmul(mtrans(p[0], p[1]), mmul(mrot(a), mtrans(-p[0], -p[1])));
const matchSeg = (p, q) => [q[0] - p[0], p[1] - q[1], p[0], q[1] - p[1], q[0] - p[0], p[1]]; // the unit interval onto p -> q
const matchTwo = (p1, q1, p2, q2) => mmul(matchSeg(p2, q2), minv(matchSeg(p1, q1))); // p1 -> q1 onto p2 -> q2
const lineHit = (p1, q1, p2, q2) => {
  const d = (q2[1] - p2[1]) * (q1[0] - p1[0]) - (q2[0] - p2[0]) * (q1[1] - p1[1]), u = ((q2[0] - p2[0]) * (p1[1] - p2[1]) - (q2[1] - p2[1]) * (p1[0] - p2[0])) / d;
  return [p1[0] + u * (q1[0] - p1[0]), p1[1] + u * (q1[1] - p1[1])];
};
const HAT_TILE = { shape: HAT, hat: true };
const meta = (shape, kids) => ({ shape, children: kids.map(([T, geom]) => ({ T, geom })) });
const [H_INIT, T_INIT, P_INIT, F_INIT] = (() => {
  const HO = [[0, 0], [4, 0], [4.5, HR3], [2.5, 5 * HR3], [1.5, 5 * HR3], [-0.5, HR3]], PO = [[0, 0], [4, 0], [3, 2 * HR3], [-1, 2 * HR3]], FO = [[0, 0], [3, 0], [3.5, HR3], [3, 2 * HR3], [-1, 2 * HR3]];
  const half = mmul(mtrans(0, 2 * HR3), mmul([0.5, HR3, 0, -HR3, 0.5, 0], [0.5, 0, 0, 0, 0.5, 0]));
  return [
    meta(HO, [[matchTwo(HAT[5], HAT[7], HO[5], HO[0]), HAT_TILE], [matchTwo(HAT[9], HAT[11], HO[1], HO[2]), HAT_TILE], [matchTwo(HAT[5], HAT[7], HO[3], HO[4]), HAT_TILE],
      [mmul(mtrans(2.5, HR3), mmul([-0.5, -HR3, 0, HR3, -0.5, 0], [0.5, 0, 0, 0, -0.5, 0])), HAT_TILE]]),
    meta([[0, 0], [3, 0], [1.5, 3 * HR3]], [[[0.5, 0, 0.5, 0, 0.5, HR3], HAT_TILE]]),
    meta(PO, [[[0.5, 0, 1.5, 0, 0.5, HR3], HAT_TILE], [half, HAT_TILE]]),
    meta(FO, [[[0.5, 0, 1.5, 0, 0.5, HR3], HAT_TILE], [half, HAT_TILE]]),
  ];
})();
// How a patch is assembled from the four metatiles: [tile] places the first; [i, edge, tile, edge'] glues a tile's edge onto an edge of
// the i-th placed one; [i, a, j, b, tile, edge] glues it into the corner between two placed ones.
const PATCH_RULES = [['H'], [0, 0, 'P', 2], [1, 0, 'H', 2], [2, 0, 'P', 2], [3, 0, 'H', 2], [4, 4, 'P', 2], [0, 4, 'F', 3], [2, 4, 'F', 3], [4, 1, 3, 2, 'F', 0], [8, 3, 'H', 0], [9, 2, 'P', 0],
  [10, 2, 'H', 0], [11, 4, 'P', 2], [12, 0, 'H', 2], [13, 0, 'F', 3], [14, 2, 'F', 1], [15, 3, 'H', 4], [8, 2, 'F', 1], [17, 3, 'H', 0], [18, 2, 'P', 0], [19, 2, 'H', 2], [20, 4, 'F', 3],
  [20, 0, 'P', 2], [22, 0, 'H', 2], [23, 4, 'F', 3], [23, 0, 'F', 3], [16, 0, 'P', 2], [9, 4, 0, 2, 'T', 2], [4, 0, 'F', 3]];
function hatPatch([H, T, P, F]) {
  const shapes = { H, T, P, F }, kids = [];
  for (const r of PATCH_RULES) {
    if (r.length === 1) { kids.push({ T: [1, 0, 0, 0, 1, 0], geom: shapes[r[0]] }); continue; }
    let from, to, tile, edge; // glue edge `edge` of `tile` onto the segment from -> to
    if (r.length === 4) {
      const c = kids[r[0]], poly = c.geom.shape;
      from = mpt(c.T, poly[(r[1] + 1) % poly.length]); to = mpt(c.T, poly[r[1]]); [, , tile, edge] = r;
    } else {
      const a = kids[r[0]], b = kids[r[2]];
      from = mpt(b.T, b.geom.shape[r[3]]); to = mpt(a.T, a.geom.shape[r[1]]); [, , , , tile, edge] = r;
    }
    const g = shapes[tile], q = g.shape;
    kids.push({ T: matchTwo(q[edge], q[(edge + 1) % q.length], from, to), geom: g });
  }
  return { shape: [], children: kids };
}
// The next level: the patch's children regrouped into bigger H, T, P and F metatiles.
function hatMetatiles(patch) {
  const ev = (n, i) => mpt(patch.children[n].T, patch.children[n].geom.shape[i]), sub = (p, q) => [p[0] - q[0], p[1] - q[1]], add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const bps1 = ev(8, 2), bps2 = ev(21, 2), rbps = mpt(mrotAbout(bps1, -2 * Math.PI / 3), bps2), p72 = ev(7, 2), p252 = ev(25, 2);
  const llc = lineHit(bps1, rbps, ev(6, 2), p72);
  let w = sub(ev(6, 2), llc);
  const ho = [llc, bps1]; w = mpt(mrot(-Math.PI / 3), w);
  ho.push(add(ho[1], w), ev(14, 2)); w = mpt(mrot(-Math.PI / 3), w);
  ho.push(sub(ho[3], w), ev(6, 2));
  const pick = ids => ids.map(i => [patch.children[i].T, patch.children[i].geom]);
  const po = [p72, add(p72, sub(bps1, llc)), bps1, llc], fo = [bps2, ev(24, 2), ev(25, 0), p252, add(p252, sub(llc, bps1))];
  const bbb = add(ho[1], sub(ho[4], ho[5])), aaa = ho[2], to = [bbb, mpt(mrotAbout(bbb, -Math.PI / 3), aaa), aaa];
  return [meta(ho, pick([0, 9, 16, 27, 26, 6, 1, 8, 10, 15])), meta(to, pick([11])), meta(po, pick([7, 2, 3, 4, 28])), meta(fo, pick([21, 20, 22, 23, 24, 25]))];
}
const hatsOf = (m, T = [1, 0, 0, 0, 1, 0], out = []) => { if (m.hat) out.push(T); else for (const c of m.children) hatsOf(c.geom, mmul(T, c.T), out); return out; };

// the hat outline with a vertex at every unit step (its one edge of length 2 is cut in two), so neighbouring hats share identical edges
const HAT_STEPS = HAT.flatMap((p, i) => { const q = HAT[(i + 1) % HAT.length], n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.2); return n > 1 ? [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]] : [p]; });
// A patch of `level` substitutions, built once per level and kept.
const hatLevels = [];
function hatLevel(n) {
  while (hatLevels.length <= n) {
    const patch = hatPatch(hatLevels.length ? hatMetatiles(hatLevels[hatLevels.length - 1].patch) : [H_INIT, T_INIT, P_INIT, F_INIT]);
    hatLevels.push({ patch, hats: hatsOf(patch).map(T => HAT_STEPS.map(p => mpt(T, p).map(v => 2 * v))) }); // the metatile outlines are drawn at half the size of the hat
  }
  return hatLevels[n];
}
// hats whose centre lies in a w x h window (hat units) in the middle of the patch, in a random orientation and place. The edge of a
// substitution patch is ragged, so the window is only accepted when a grid of points over all of it falls inside hats.
function hatBoard(width, height) {
  const centreOf = poly => poly.reduce((c, p) => [c[0] + p[0] / poly.length, c[1] + p[1] / poly.length], [0, 0]);
  for (let level = 0; ; level++) {
    const hats = hatLevel(level).hats, cen = hats.map(centreOf), mid = cen.reduce((c, p) => [c[0] + p[0] / cen.length, c[1] + p[1] / cen.length], [0, 0]);
    const ext = cen.reduce((m, p) => Math.max(m, Math.hypot(p[0] - mid[0], p[1] - mid[1])), 0), half = 0.5 * Math.hypot(width, height);
    if (ext < half + 4) continue; // too small even for the middle
    for (let tries = 0; tries < 8; tries++) {
      const turn = (Math.floor(Math.random() * 6) * Math.PI) / 3, M = mmul(mrot(turn), [Math.random() < 0.5 ? -1 : 1, 0, 0, 0, 1, 0]);
      const spread = Math.max(0, ext / 2 - half - 4), cx = (Math.random() - 0.5) * spread, cy = (Math.random() - 0.5) * spread;
      const pos = [], c2 = [];
      hats.forEach((poly, i) => { // only the hats near the window are turned
        const [x, y] = mpt(M, [cen[i][0] - mid[0], cen[i][1] - mid[1]]);
        if (Math.abs(x - cx) <= width / 2 + 6 && Math.abs(y - cy) <= height / 2 + 6) { pos.push(poly.map(p => mpt(M, [p[0] - mid[0], p[1] - mid[1]]))); c2.push([x, y]); }
      });
      const covered = Array.from({ length: 17 * 17 }, (_, k) => [cx + ((k % 17) / 16 - 0.5) * width, cy + (((k / 17) | 0) / 16 - 0.5) * height]).every(pt => pos.some(poly => inPoly(poly, pt)));
      if (covered) return pos.filter((_, i) => Math.abs(c2[i][0] - cx) <= width / 2 && Math.abs(c2[i][1] - cy) <= height / 2);
    }
  }
}

// All orientations (turned and mirrored) of a set of polyominoes; type groups a piece with its mirror image (S/Z, L/J).
function orientations(base) {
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
}
const TROMINOES = orientations({ I: [[0, 0], [1, 0], [2, 0]], V: [[0, 0], [0, 1], [1, 1]] }); // 6 orientations
const TETROMINOES = orientations({ I: [[0, 0], [1, 0], [2, 0], [3, 0]], O: [[0, 0], [1, 0], [0, 1], [1, 1]], T: [[0, 0], [1, 0], [2, 0], [1, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]], L: [[0, 0], [0, 1], [0, 2], [1, 2]] }); // 19
const PENTOMINOES = orientations({ F: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], I: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], L: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]], N: [[1, 0], [1, 1], [0, 2], [1, 2], [0, 3]],
  P: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], T: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]], U: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], V: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  W: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], X: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], Y: [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]], Z: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]] }); // 63
const MIXED = [...TROMINOES, ...TETROMINOES, ...PENTOMINOES];

// Random packing of a w x h square grid with polyominoes by depth-first search (first free cell, random piece); null if it takes too long.
// Every piece size is equally likely, whatever the number of orientations it has. A placement is rejected at once when it leaves a small
// closed pocket whose size no sum of the piece sizes makes (a multiple of 4 for tetrominoes): without that the search drowns in dead ends on big boards.
function packPieces(w, h, orients) {
  const at = new Int32Array(w * h).fill(-1), pieces = []; let budget = 5000;
  const sizes = [...new Set(orients.map(o => o.cells.length))], perSize = Object.fromEntries(sizes.map(n => [n, orients.filter(o => o.cells.length === n).length]));
  const fillable = [true]; for (let n = 1; n <= 13; n++) fillable[n] = sizes.some(k => n >= k && fillable[n - k]);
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
      if (comp.length <= 12 && !fillable[comp.length]) return false;
    }
    return true;
  };
  const fill = from => {
    let pos = from; while (pos < w * h && at[pos] >= 0) pos++;
    if (pos === w * h) return true;
    const x = pos % w, y = (pos / w) | 0;
    for (const { o } of orients.map(o => ({ o, k: -Math.log(Math.random()) * perSize[o.cells.length] })).sort((a, b) => a.k - b.k)) { // random order, a piece size as likely as any other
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

function polyominoBoard(w, h, orients) {
  for (let attempt = 0; ; attempt++) {
    const pieces = packPieces(w, h, orients);
    if (!pieces) continue;
    const cells = pieces.map(p => outline(p.squares)), cen = cells.map(anchor), adj = adjacency(cells);
    const d = cells.map((_, i) => cen[i][0] + cen[i][1]), [a, b] = [Math.min(...d), Math.max(...d)].map(v => d.indexOf(v));
    if (adj[a].length === adj[b].length || attempt > 100) return cells;
  }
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
    // the window has the proportions of a w x h board of kites and the area of its kites (each one a eighth of a hat, sqrt(3) in hat units)
    const kites = GEN.kites(w, h), pts = kites.flat(), ext = d => Math.max(...pts.map(p => p[d])) - Math.min(...pts.map(p => p[d]));
    const k = Math.sqrt((kites.length * Math.sqrt(3)) / (ext(0) * ext(1))), span = d => ext(d) * k;
    for (let attempt = 0; ; attempt++) {
      const cells = hatBoard(span(0), span(1)), adj = adjacency(cells), d = cells.map(anchor).map(c => c[0] + c[1]);
      const [a, b] = [Math.min(...d), Math.max(...d)].map(v => d.indexOf(v));
      if (adj[a].length === adj[b].length || attempt > 100) return cells;
    }
  },
  // Gulls: a hand-drawn translation tile (p1): wings up (the V in the top and bottom edge), a head on the right edge.
  gulls: (w, h) => {
    const tile = squareTile(Array.from({ length: 15 }, (_, i) => { const t = (i + 1) / 16; return [t, 0.5 * (1 - Math.abs(2 * t - 1)) ** 1.2]; }),
      Array.from({ length: 15 }, (_, i) => { const t = (i + 1) / 16; return [t, -0.28 * Math.exp(-(((t - 0.62) / 0.13) ** 2))]; }));
    return grid(w, h, (x, y) => tile.map(([a, b]) => [x + a, y + b]));
  },
  // Tetris, pentominoes and mixed pieces: the board is packed with random polyominoes (made of unit squares). Redrawn until the pieces on
  // both starts have as many neighbours. w * h must be a multiple of the piece size (see dims); mixed pieces fit any size.
  // shortcut: only the neighbour count is matched, not the piece shape (matching both took seconds on a 40 x 40 board).
  tetris: (w, h) => polyominoBoard(w, h, TETROMINOES),
  pentomino: (w, h) => polyominoBoard(w, h, PENTOMINOES),
  polyomino: (w, h) => polyominoBoard(w, h, MIXED),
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
  if (shape === 'tetris' || shape === 'pentomino') { while ((w * h) % (shape === 'tetris' ? 4 : 5)) h++; return [w, h]; }
  if (shape === 'escher4') return [w + (w % 2), h + (h % 2)]; // the window is centred on a vertex, so it holds an even number of cells
  return [w, (shape === 'triangle' && (w + h) % 2 === 0) || ((shape === 'trihex' || shape === 'kites' || shape === 'hat') && h % 2) ? h + 1 : h];
};
export const cellCount = (shape, w, h) => (shape === 'tetris' || shape === 'pentomino' || shape === 'polyomino' ? (w * dims(shape, w, h)[1]) / { tetris: 4, pentomino: 5, polyomino: 4 }[shape] : shape === 'hat' ? Math.round(GEN.kites(...dims(shape, w, h)).length / 8) : GEN[shape](...dims(shape, w, h), 0).length);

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
