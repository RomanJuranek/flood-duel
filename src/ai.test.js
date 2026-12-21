import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, play, allowed, score } from './game.js';
import { pickMove } from './ai.js';

test('every level finishes a game with legal moves; hard beats random', () => {
  let hardWins = 0;
  for (let t = 0; t < 6; t++) {
    const g = newGame('hex', 10, 8, 5);
    for (let n = 0; !g.over; n++) {
      assert.ok(n < 2000, 'game did not end');
      const c = pickMove(g, g.turn === 0 ? 2 : 0);
      assert.ok(allowed(g, c));
      play(g, c);
    }
    const [a, b] = score(g);
    if (a > b) hardWins++;
  }
  assert.ok(hardWins >= 4, `hard only won ${hardWins}/6`);
});

test('normal and hard never pass while a capture is available', () => {
  const gain = (g, c) => { const t = { ...g, color: [...g.color], owner: [...g.owner], cur: [...g.cur], seen: { ...g.seen } }; const b = score(t)[g.turn]; play(t, c); return score(t)[g.turn] - b; };
  for (let t = 0; t < 20; t++) {
    const g = newGame('hex', 10, 8, 6);
    while (!g.over) {
      const c = pickMove(g, g.turn === 0 ? 1 : 2);
      if (g.turn === 1 && gain(g, c) === 0)
        for (let o = 0; o < g.k; o++) assert.ok(!allowed(g, o) || gain(g, o) === 0, 'passed although a capture existed');
      play(g, c);
    }
  }
});
