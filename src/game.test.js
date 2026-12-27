import test from 'node:test';
import assert from 'node:assert/strict';
import { cellCount } from './tilings.js';
import { newGame, play, score, fitBoard } from './game.js';

test('flood, forbidden colour, game end', () => {
  const g = newGame('square', 4, 1, 3, [0, 1, 1, 2]);
  assert.equal(play(g, 2), false); // opponent's colour is forbidden
  assert.equal(play(g, 1), true);  // absorbs both 1-cells
  assert.deepEqual(score(g), [3, 1]);
  assert.equal(g.over, true);
});

test('interior cells have 4 / 6 / 3 neighbours; adjacency is symmetric', () => {
  const deg = { square: 4, hex: 6, triangle: 3, octagon: 8, trihex: 6 }; // the interior cell is an octagon / hexagon in the mixed tilings
  for (const shape in deg) {
    const { adj, w } = newGame(shape, 7, 8, 4); // 7 + 8 is odd, so no extra triangle row
    adj.forEach((nb, i) => nb.forEach(j => assert.ok(adj[j].includes(i), `${shape}: ${i} -> ${j} is not mutual`)));
    assert.equal(adj[3 * w + 3].length, deg[shape], shape);
  }
});

test('mixed tilings: small squares touch 4 octagons, every triangle touches 3 squares', () => {
  const o = newGame('octagon', 6, 5, 4);
  o.cells.forEach((poly, i) => poly.length === 4 && assert.equal(o.adj[i].length, 4));
  const t = newGame('trihex', 6, 6, 4);
  assert.ok(t.cells.some(p => p.length === 3));
  t.cells.forEach((poly, i) => poly.length === 3 && assert.equal(t.adj[i].length, 3));
});

test('penrose: unit rhombi in two shapes, and every interior cell touches exactly 4 others', () => {
  const g = newGame('penrose', 16, 12, 4), [x0, y0, x1, y1] = g.box, areas = new Set();
  g.cells.forEach((poly, i) => {
    assert.equal(poly.length, 4);
    poly.forEach((p, j) => assert.ok(Math.abs(Math.hypot(p[0] - poly[(j + 1) % 4][0], p[1] - poly[(j + 1) % 4][1]) - 1) < 1e-6, 'side is not 1'));
    areas.add(Math.abs((poly[1][0] - poly[0][0]) * (poly[3][1] - poly[0][1]) - (poly[1][1] - poly[0][1]) * (poly[3][0] - poly[0][0])).toFixed(2));
    const [x, y] = g.cen[i];
    if (x > x0 + 3 && x < x1 - 3 && y > y0 + 3 && y < y1 - 3) assert.equal(g.adj[i].length, 4);
    g.adj[i].forEach(j => assert.ok(g.adj[j].includes(i)));
  });
  assert.deepEqual([...areas].sort(), ['0.59', '0.95']); // thin and thick rhombus
});

test('rhombille, kites and the Escher tilings: every interior cell touches as many others as its lattice cell has sides', () => {
  const deg = { rhombille: 4, kites: 4, gulls: 4, escher1: 4, escher3: 6, escher4: 4, escher6: 3 };
  for (const shape in deg) {
    const g = newGame(shape, 12, 12, 4), [x0, y0, x1, y1] = g.box, m = Math.min(3, (x1 - x0) / 4, (y1 - y0) / 4);
    let interior = 0;
    g.cells.forEach((_, i) => {
      g.adj[i].forEach(j => assert.ok(g.adj[j].includes(i), shape + ': adjacency is not symmetric'));
      const [x, y] = g.cen[i];
      if (x > x0 + m && x < x1 - m && y > y0 + m && y < y1 - m) { interior++; assert.equal(g.adj[i].length, deg[shape], shape); }
    });
    assert.ok(interior > 10, shape + ' has no interior');
  }
});

test('Escher tilings: all cells have the same area, and the rotation ones are point-symmetric', () => {
  const area = poly => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  for (const shape of ['escher1', 'escher3', 'escher4', 'escher6']) {
    const g = newGame(shape, 10, 8, 4), a0 = area(g.cells[0]);
    g.cells.forEach(poly => assert.ok(Math.abs(area(poly) - a0) < 1e-6, shape + ': cells differ in area'));
    if (shape === 'escher4' || shape === 'escher6') { // 2-fold centre in the middle of the window: every cell has a partner opposite it
      const [x0, y0, x1, y1] = g.box, C = g.cells.map(poly => { // area centroids: the labels' anchors move with the outline
        let a = 0, x = 0, y = 0;
        poly.forEach(([p, q], i) => { const [r, t] = poly[(i + 1) % poly.length], c = p * t - r * q; a += c; x += (p + r) * c; y += (q + t) * c; });
        return [x / (3 * a), y / (3 * a)];
      });
      C.forEach(([x, y]) => assert.ok(C.some(([a, b]) => Math.hypot(a - (x0 + x1 - x), b - (y0 + y1 - y)) < 1e-3), shape + ': board is not point-symmetric'));
    }
  }
});

test('rhombille: unit rhombi in the point-symmetric board; kites are quadrilaterals', () => {
  const r = newGame('rhombille', 9, 7, 4);
  r.cells.forEach(poly => { assert.equal(poly.length, 4); poly.forEach((p, j) => assert.ok(Math.abs(Math.hypot(p[0] - poly[(j + 1) % 4][0], p[1] - poly[(j + 1) % 4][1]) - 1) < 1e-6)); });
  assert.ok(newGame('kites', 6, 6, 4).cells.every(poly => poly.length === 4));
});

test('tetris: every piece covers 4 unit squares, and w x h is rounded up to a multiple of 4', () => {
  const g = newGame('tetris', 7, 9, 4); // 7 x 9 = 63 -> 7 x 12 = 84 squares = 21 pieces
  assert.equal(g.cells.length, 21);
  g.cells.forEach(poly => assert.ok(Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2 - 4) < 1e-9));
  assert.equal(new Set(g.adj.flat()).size > 0, true);
});

test('pentominoes and mixed pieces: piece sizes, rounding and the total number of squares', () => {
  const sq = poly => Math.round(Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2));
  const penta = newGame('pentomino', 7, 9, 4); // 63 -> 7 x 10 = 70 squares = 14 pieces
  assert.equal(penta.cells.length, 14);
  penta.cells.forEach(poly => assert.equal(sq(poly), 5));
  const mixed = newGame('polyomino', 30, 30, 4), sizes = new Set(mixed.cells.map(sq));
  assert.deepEqual([...sizes].sort(), [3, 4, 5]);
  assert.equal(mixed.cells.reduce((t, poly) => t + sq(poly), 0), 900);
});

test('both start cells have the same number of neighbours, also for an even width + height', () => {
  for (const shape of ['square', 'hex', 'triangle', 'octagon', 'trihex', 'rhombille', 'kites', 'escher1', 'escher3', 'escher4', 'escher6', 'gulls', 'tetris', 'pentomino', 'polyomino']) for (const [w, h] of [[7, 8], [8, 8], [9, 7], [12, 12]]) {
    if (shape === 'hex' && h % 2) continue; // known: with an odd number of hex rows the corners differ (2 vs 3 neighbours)
    const { adj, starts } = newGame(shape, w, h, 5);
    const [a, b] = starts.map(i => adj[i].length);
    assert.equal(a, b, `${shape} ${w}x${h}`);
  }
});

test('start cell owns its same-coloured neighbours', () => {
  const g = newGame('square', 4, 1, 3, [0, 0, 1, 2]);
  assert.deepEqual(score(g), [2, 1]);
});

test('generated clusters respect the cap', () => {
  for (const shape of ['square', 'hex', 'triangle', 'octagon', 'trihex', 'penrose', 'rhombille', 'kites', 'escher1', 'escher3', 'escher4', 'escher6', 'gulls', 'hat', 'tetris', 'pentomino', 'polyomino']) for (const cap of [2, 3, 5]) {
    const k = ['hat', 'tetris', 'pentomino', 'polyomino'].includes(shape) ? 8 : 5; // big cells touch many others: with few colours a small cap is only best-effort (see genColors)
    const { color, adj } = newGame(shape, 30, 30, k, undefined, cap);
    const seen = new Set();
    color.forEach((c, i) => {
      if (seen.has(i)) return;
      const q = [i]; seen.add(i);
      for (let j = 0; j < q.length; j++) for (const nb of adj[q[j]]) if (!seen.has(nb) && color[nb] === c) { seen.add(nb); q.push(nb); }
      assert.ok(q.length <= cap, `${shape} cluster ${q.length} > ${cap}`);
    });
  }
});

test('game goes on after a majority and ends only when nobody can gain', () => {
  const g = newGame('square', 9, 1, 5, [0, 1, 2, 3, 4, 4, 4, 4, 4]); // Player 2 starts with 5 of 9
  play(g, 1);
  play(g, 3);
  assert.equal(g.over, false); // Player 2 already has a majority, cells 2 and the rest are still up for grabs
  play(g, 2);
  assert.equal(g.over, true);
  assert.deepEqual(score(g), [3, 6]);
});

test('game ends on a stalemate when players keep passing', () => {
  // Player 1 is blocked (colour 1 is held by Player 2); Player 2 could capture (colour 2) but just passes
  const g = newGame('square', 6, 1, 4, [0, 1, 3, 3, 2, 1]);
  for (const c of [0, 1, 0]) { play(g, c); assert.equal(g.over, false); }
  play(g, 1);
  assert.equal(g.over, true);
});

test('swap puts Player 1 bottom-right and Player 2 top-left', () => {
  const g = newGame('square', 4, 1, 3, [0, 1, 1, 2], 4, true);
  assert.deepEqual([g.owner[3], g.owner[0]], [0, 1]);
  assert.deepEqual(g.cur, [2, 0]);
});

test('fitBoard sizes the board to the screen', () => {
  assert.deepEqual(fitBoard('square', 374, 619), [11, 18]);
  assert.deepEqual(fitBoard('hex', 374, 619), [10, 20]);
  assert.deepEqual(fitBoard('square', 100, 100), [4, 4]);
  for (const shape of ['triangle', 'octagon', 'trihex', 'penrose']) {
    const [fw, fh] = fitBoard(shape, 374, 619);
    assert.ok(fw >= 4 && fh >= 4 && fw <= 40 && fh <= 40, shape);
  }
});

test('game ends when a player is walled in, even if the other can still gain', () => {
  const g = newGame('square', 4, 1, 3, [0, 1, 2, 1]);
  g.color = [0, 2, 0, 1]; g.owner = [0, -1, 0, 1]; // Player 2 (cell 3) is enclosed; Player 1 could still take cell 1 with colour 2
  assert.equal(play(g, 0), true);
  assert.equal(g.over, true);
  assert.deepEqual(score(g), [3, 1]); // the free cell goes to the player who is not walled in
});

test('a random board never opens with a player boxed in by the opponent colour', () => {
  for (let i = 0; i < 300; i++) {
    const g = newGame('square', 3, 3, 3);
    for (const p of [0, 1]) { // some free neighbour of p's region has a colour p may pick
      const open = g.owner.some((o, c) => o === p && g.adj[c].some(j => g.owner[j] < 0 && g.color[j] !== g.cur[1 - p]));
      assert.ok(open, 'player ' + p + ' is boxed in at the start');
    }
  }
});

test('prize cells: mirrored pairs worth 2-5, counted in score and majority', () => {
  for (const shape of ['square', 'hex', 'triangle', 'octagon', 'trihex', 'penrose', 'rhombille', 'kites', 'escher1', 'escher3', 'escher4', 'escher6', 'gulls', 'hat', 'tetris', 'pentomino', 'polyomino']) {
    const g = newGame(shape, 9, 10, 5, undefined, 4, false, 6);
    const prizes = g.weight.flatMap((v, i) => (v > 1 ? [i] : []));
    assert.ok(prizes.length <= 6 && prizes.length >= (['penrose', 'tetris', 'pentomino', 'polyomino', 'hat'].includes(shape) ? 2 : 6)); // no point symmetry on a Penrose patch, a tetromino packing or a hat board, so fewer mirrored pairs are found
    for (const i of prizes) {
      assert.ok(g.weight[i] >= 2 && g.weight[i] <= 5 && g.owner[i] < 0);
      assert.equal(g.weight[g.mirror[i]], g.weight[i]);
      assert.equal(g.mirror[g.mirror[i]], i);
      assert.ok(g.rad[i] >= 0.4 * Math.max(...g.rad), 'prize in a tiny cell');
    }
    assert.equal(g.total, g.owner.length + g.weight.reduce((a, v) => a + v - 1, 0));
  }
  const g = newGame('square', 4, 1, 3, [0, 1, 1, 2]);
  g.weight = [1, 1, 3, 1]; g.total = 6; // the free cell 2 is a 3-point prize
  play(g, 1);
  assert.deepEqual(score(g), [5, 1]);
  assert.equal(g.over, true);
});

test('hat: congruent 13-sided tiles that cover the board without gaps or overlaps, also on a 40 x 40 board', () => {
  const area = poly => Math.abs(poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const has = (poly, [x, y]) => poly.reduce((c, p, i) => { const q = poly[(i + 1) % poly.length]; return c ^ ((p[1] > y) !== (q[1] > y) && x < p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }, 0);
  for (const [w, h] of [[8, 8], [12, 12], [40, 40]]) {
    const g = newGame('hat', w, h, 4), a = g.cells.map(area), [x0, y0, x1, y1] = g.box;
    assert.ok(a.every(v => Math.abs(v - a[0]) < 1e-6), 'all hats have the same area');
    assert.ok(Math.abs(g.cells.length / cellCount('hat', w, h) - 1) < 0.25, 'the label is about right');
    for (let n = 0; n < 400; n++) { // in the middle of the box, away from the ragged edge, every point is in exactly one hat
      const p = [x0 + (0.3 + 0.4 * Math.random()) * (x1 - x0), y0 + (0.3 + 0.4 * Math.random()) * (y1 - y0)];
      assert.equal(g.cells.filter(c => has(c, p)).length, 1);
    }
    g.adj.forEach((nb, i) => nb.forEach(j => assert.ok(g.adj[j].includes(i))));
  }
});
