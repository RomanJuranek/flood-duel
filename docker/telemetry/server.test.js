import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './server.js';

test('telemetry: one row per game, filled by start and end, junk rejected', async () => {
  const { server, db } = createApp(':memory:');
  await new Promise(r => server.listen(0, r));
  const post = body => fetch(`http://127.0.0.1:${server.address().port}/t`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }).then(r => r.status);
  const base = { id: 'a1aaaaaaaa', version: '0.7.0', time: '2026-12-25T10:00:00.000Z' };

  assert.equal(await post({ ...base, event: 'start', config: { shape: 'hex', k: 6, level: 1, manual: false } }), 204);
  assert.equal(await post({ ...base, event: 'end', time: '2026-12-25T10:05:00.000Z' }), 204);
  assert.equal(await post({ ...base, id: 'b2bbbbbbbb', event: 'start', config: { shape: 'square' } }), 204); // never finished
  assert.deepEqual(db.prepare('SELECT * FROM games ORDER BY id').all().map(r => ({ ...r })), [
    { id: 'a1aaaaaaaa', version: '0.7.0', config: '{"shape":"hex","k":6,"level":1,"manual":false}', started: base.time, finished: '2026-12-25T10:05:00.000Z' },
    { id: 'b2bbbbbbbb', version: '0.7.0', config: '{"shape":"square"}', started: base.time, finished: null },
  ]);

  for (const shape of ['square', 'hex', 'triangle', 'rhombille', 'kites', 'escher1', 'escher3', 'escher4', 'escher6', 'gulls', 'hat', 'tetris', 'pentomino', 'polyomino', 'octagon', 'trihex', 'penrose'])
    assert.equal(await post({ ...base, id: 'shape' + shape, event: 'start', config: { shape } }), 204, shape);
  db.prepare("DELETE FROM games WHERE id LIKE 'shape%'").run();

  for (const bad of ['not json', '{}', { ...base, event: 'start' }, { ...base, event: 'nope' }, { ...base, id: 'x'.repeat(65), event: 'end' }, { ...base, event: 'start', config: { a: 1 } }, { ...base, event: 'start', config: { k: 99 } }, { ...base, event: 'start', config: { shape: 'hex', extra: 1 } }, { ...base, id: 'Short', event: 'end' }, { ...base, version: 'x'.repeat(10), event: 'end' }])
    assert.equal(await post(bad), 400);
  assert.equal(await fetch(`http://127.0.0.1:${server.address().port}/t`).then(r => r.status), 404);
  assert.equal(db.prepare('SELECT count(*) n FROM games').get().n, 2);
  server.close();
});

test('telemetry: a full table refuses everything', async () => {
  const { server, db } = createApp(':memory:', 1);
  await new Promise(r => server.listen(0, r));
  const post = id => fetch(`http://127.0.0.1:${server.address().port}/t`, { method: 'POST', body: JSON.stringify({ id, event: 'end', time: 't', version: '1.0.0' }) }).then(r => r.status);
  assert.equal(await post('firstgame1'), 204);
  assert.equal(await post('secondgame'), 507);
  assert.equal(db.prepare('SELECT count(*) n FROM games').get().n, 1);
  server.close();
});
