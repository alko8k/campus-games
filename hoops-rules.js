// Basketball rules. Both players shoot at a hoop that slides side to side, against the clock. Times are in seconds.
export const FLIGHT = 0.75;
const GAME = 40, OVERTIME = 10;

export const newShootout = now => ({ start: now, end: now + GAME, score: [0, 0], shots: [null, null], ready: [0, 0], over: false, winner: null });

// Hoop position from -1 to 1. It speeds up as the game goes on, and is the same for both players.
export const hoopAt = (g, t) => { const s = t - g.start; return 0.8 * Math.sin(s * 0.9 + s * s * 0.008); };

export function shoot(g, s, aim, now) {
  if (g.over || now >= g.end || now < g.ready[s]) return false;
  g.ready[s] = now + FLIGHT + 0.25;
  g.shots[s] = { aim, at: now, land: now + FLIGHT, off: Math.abs(aim - hoopAt(g, now + FLIGHT)), scored: false };
  return true;
}

export function tick(g, now) {
  if (g.over) return null;
  for (const s of [0, 1]) {
    const shot = g.shots[s];
    if (!shot || shot.scored || now < shot.land) continue;
    shot.scored = true;
    const points = shot.off < 0.07 ? 3 : shot.off < 0.2 ? 2 : 0;
    shot.points = points;
    g.score[s] += points;
    return { type: 'shot', side: s, points };
  }
  if (now < g.end || g.shots.some(s => s && !s.scored)) return null; // a shot in the air still counts
  if (g.score[0] === g.score[1]) { g.end = now + OVERTIME; return { type: 'overtime' }; }
  g.over = true;
  g.winner = g.score[0] > g.score[1] ? 0 : 1;
  return { type: 'over', side: g.winner };
}
