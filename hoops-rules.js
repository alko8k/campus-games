// Basketball rules. Both players shoot at a hoop that slides side to side, against the clock. Times are in seconds.
export const FLIGHT = 0.75;
export const IN = 0.14; // furthest from the middle that still drops
const SWISH = 0.06, HOT = 3, GAME = 40, OVERTIME = 10;

export const newShootout = now => ({ start: now, end: now + GAME, score: [0, 0], shots: [null, null], ready: [0, 0], attempts: [0, 0], streak: [0, 0], over: false, winner: null });

// Hoop position from -1 to 1. Two mixed swings, speeding up as the game goes on, the same for both players.
export const hoopAt = (g, t) => { const s = t - g.start; return 0.65 * Math.sin(s * 1.2 + s * s * 0.008) + 0.25 * Math.sin(s * 2.7); };

export const golden = (g, s) => g.attempts[s] % 6 === 5;

export function shoot(g, s, aim, now) {
  if (g.over || now >= g.end || now < g.ready[s]) return false;
  g.ready[s] = now + FLIGHT + 0.25;
  g.shots[s] = { aim, gold: golden(g, s), at: now, land: now + FLIGHT, off: Math.abs(aim - hoopAt(g, now + FLIGHT)), scored: false };
  g.attempts[s]++;
  return true;
}

export function tick(g, now) {
  if (g.over) return null;
  for (const s of [0, 1]) {
    const shot = g.shots[s];
    if (!shot || shot.scored || now < shot.land) continue;
    shot.scored = true;
    const swish = shot.off < SWISH, made = shot.off < IN;
    g.streak[s] = made ? g.streak[s] + 1 : 0;
    if (!made) g.ready[s] += 0.5;
    const points = made ? (swish ? 3 : 2) + (shot.gold ? 2 : 0) + (g.streak[s] >= HOT ? 1 : 0) : 0;
    shot.points = points;
    g.score[s] += points;
    return { type: 'shot', side: s, points, swish, streak: g.streak[s] };
  }
  if (now < g.end || g.shots.some(s => s && !s.scored)) return null; // a shot in the air still counts
  if (g.score[0] === g.score[1]) { g.end = now + OVERTIME; return { type: 'overtime' }; }
  g.over = true;
  g.winner = g.score[0] > g.score[1] ? 0 : 1;
  return { type: 'over', side: g.winner };
}
