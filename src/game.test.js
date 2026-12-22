import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, play, score, neighbors, fitBoard } from './game.js';

test('flood, forbidden colour, game end', () => {
  const g = newGame('square', 4, 1, 3, [0, 1, 1, 2]);
  assert.equal(play(g, 2), false); // opponent's colour is forbidden
  assert.equal(play(g, 1), true);  // absorbs both 1-cells
  assert.deepEqual(score(g), [3, 1]);
  assert.equal(g.over, true);
});

test('hex interior cell has 6 neighbours', () => {
  for (const y of [1, 2]) assert.equal(neighbors('hex', 5, 5, y * 5 + 2).length, 6);
});

test('start cell owns its same-coloured neighbours', () => {
  const g = newGame('square', 4, 1, 3, [0, 0, 1, 2]);
  assert.deepEqual(score(g), [2, 1]);
});

test('generated clusters respect the cap', () => {
  for (const shape of ['square', 'hex']) for (const cap of [2, 3, 5]) {
    const { color, adj } = newGame(shape, 30, 30, 5, undefined, cap);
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
});

test('game ends when a player is walled in, even if the other can still gain', () => {
  const g = newGame('square', 4, 1, 3, [0, 1, 2, 1]);
  g.color = [0, 2, 0, 1]; g.owner = [0, -1, 0, 1]; // Player 2 (cell 3) is enclosed; Player 1 could still take cell 1 with colour 2
  assert.equal(play(g, 0), true);
  assert.equal(g.over, true);
});

test('prize cells: mirrored pairs worth 2-5, counted in score and majority', () => {
  for (const shape of ['square', 'hex']) {
    const g = newGame(shape, 9, 9, 5, undefined, 4, false, 6), n = 81;
    const prizes = g.weight.flatMap((v, i) => (v > 1 ? [i] : []));
    assert.equal(prizes.length, 6);
    for (const i of prizes) {
      assert.ok(g.weight[i] >= 2 && g.weight[i] <= 5 && g.owner[i] < 0);
      assert.equal(g.weight[n - 1 - i], g.weight[i]);
    }
    assert.equal(g.total, n + g.weight.reduce((a, v) => a + v - 1, 0));
  }
  const g = newGame('square', 4, 1, 3, [0, 1, 1, 2]);
  g.weight = [1, 1, 3, 1]; g.total = 6; // the free cell 2 is a 3-point prize
  play(g, 1);
  assert.deepEqual(score(g), [5, 1]);
  assert.equal(g.over, true);
});
