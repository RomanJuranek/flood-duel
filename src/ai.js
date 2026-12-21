import { allowed, play, score } from './game.js';

const clone = g => ({ ...g, color: [...g.color], owner: [...g.owner], cur: [...g.cur], seen: { ...g.seen } }); // adj is read-only, shared
const pick = a => a[(Math.random() * a.length) | 0];

// level 0 random, 1 greedy (best immediate gain), 2 looks 3 plies ahead (me, opponent, me).
export function pickMove(g, level) {
  const me = g.turn;
  const moves = Array.from({ length: g.k }, (_, c) => c).filter(c => allowed(g, c));
  if (level === 0) return pick(moves);
  const search = (s, depth) => {
    if (depth === 0 || s.over) { const [a, b] = score(s); return me ? b - a : a - b; }
    const vals = Array.from({ length: s.k }, (_, c) => c).filter(c => allowed(s, c)).map(c => {
      const t = clone(s); play(t, c); return search(t, depth - 1);
    });
    return s.turn === me ? Math.max(...vals) : Math.min(...vals);
  };
  const next = moves.map(c => { const t = clone(g); play(t, c); return t; });
  // never pass while a capture exists: lookahead alone sometimes declines one and the game stalls
  const base = score(g)[me], capturing = moves.filter((_, i) => score(next[i])[me] > base);
  const cands = capturing.length ? capturing : moves;
  const vals = cands.map(c => search(next[moves.indexOf(c)], level === 1 ? 0 : 2));
  const best = Math.max(...vals);
  return pick(cands.filter((_, i) => vals[i] === best));
}
