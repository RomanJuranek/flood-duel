import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, play, score, neighbors } from './game.js';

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
