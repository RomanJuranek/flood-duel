// Telemetry collector: stores one row per game (started, finished, version, config) in SQLite. No dependencies.
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';

const str = (v, max) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);
const int = (lo, hi) => v => Number.isInteger(v) && v >= lo && v <= hi;
// the only settings the game sends (ranges as on the setup screen); anything else is rejected, so the endpoint is no free storage
const CONFIG = {
  opp: v => ['ai', 'human'].includes(v), level: int(0, 2), shape: v => ['square', 'hex', 'triangle', 'rhombille', 'kites', 'escher1', 'escher3', 'escher4', 'escher6', 'gulls', 'hat', 'tetris', 'pentomino', 'polyomino', 'octagon', 'trihex', 'penrose'].includes(v),
  w: int(4, 40), h: int(4, 40), k: int(3, 8), c: int(1, 12), p: int(0, 12), manual: v => typeof v === 'boolean', dual: v => typeof v === 'boolean',
};
const validConfig = c => c && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).length <= Object.keys(CONFIG).length && Object.entries(c).every(([k, v]) => CONFIG[k]?.(v));

// maxRows: games are never deleted, so this bounds the file size; shortcut: a full table refuses everything, prune by hand
export function createApp(dbPath, maxRows = 1e6) {
  const db = new DatabaseSync(dbPath);
  db.exec('CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, version TEXT NOT NULL, config TEXT, started TEXT, finished TEXT)');
  const start = db.prepare('INSERT INTO games (id, version, config, started) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET config = excluded.config, started = excluded.started');
  const end = db.prepare('INSERT INTO games (id, version, finished) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET finished = excluded.finished');

  const rows = db.prepare('SELECT max(rowid) n FROM games'); // cheap, unlike count(*)

  const server = createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/t') return res.writeHead(404).end();
    let body = '';
    req.on('data', d => { body += d; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      try { // anything from the internet: check every field, store only what fits
        const m = JSON.parse(body), id = /^[a-z0-9]{8,40}$/.test(m.id) ? m.id : null, version = /^\d+\.\d+\.\d+$/.test(m.version) ? m.version : null, time = str(m.time, 40);
        if (!id || !version || !time) throw new Error('fields');
        if ((rows.get().n ?? 0) >= maxRows) return res.writeHead(507).end();
        if (m.event === 'start') {
          if (!validConfig(m.config)) throw new Error('config');
          start.run(id, version, JSON.stringify(m.config), time);
        } else if (m.event === 'end') end.run(id, version, time);
        else throw new Error('event');
        res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
    });
  });
  return { server, db };
}

if (import.meta.main) createApp(process.env.DB ?? '/data/telemetry.db').server.listen(3000);
