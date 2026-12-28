export const TOP = 30, LIMIT = 60, PAUSE = 0.6;
export const TIME = 1.5, SLIP = 2, CLEAN = 5; // seconds to answer, steps lost, good flicks per boost
export const DIRS = ['up', 'left', 'right', 'down'];
const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function readDir(travel) {
  if (!travel) return null;
  const [r, u, f] = travel;
  if (f >= Math.abs(r) && f >= Math.abs(u)) return 'up';
  if (Math.abs(u) >= Math.abs(r)) return u > 0 ? 'up' : 'down';
  return r > 0 ? 'right' : 'left';
}

export function newRace(seed) {
  const player = () => ({ step: 0, streak: 0, until: 0, due: Infinity, last: null, lastAt: -9 });
  return { seed, seq: [], p: [player(), player()], start: null, sudden: false, winner: null };
}

// The hold above step `i`. It belongs to the wall, so both players see the same one there.
export function arrow(g, i) {
  while (g.seq.length <= i) {
    g.seed = (g.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(g.seed ^ (g.seed >>> 15), 1 | g.seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    const n = g.seq.length;
    const pool = DIRS.filter(d => !(d === g.seq[n - 1] && d === g.seq[n - 2]));
    g.seq.push(pool[((t ^ (t >>> 14)) >>> 0) % pool.length]);
  }
  return g.seq[i];
}

// Starts, or restarts after a pause, both prompt timers. The race clock is kept.
export function start(g, now) {
  g.start ??= now;
  for (const p of g.p) p.due = Math.max(now, p.until) + TIME;
}

function slip(p, now) {
  Object.assign(p, { step: Math.max(0, p.step - SLIP), streak: 0, until: now + PAUSE, due: now + PAUSE + TIME, last: null });
  return 'slip';
}

// Returns 'slip' when the prompt has gone unanswered too long.
export const late = (g, s, now) => (g.winner === null && now > g.p[s].due ? slip(g.p[s], now) : null);

// dir null (touch or computer) is always right. Returns 'climb', 'boost', 'slip', or null if ignored.
export function flick(g, s, dir, now) {
  const p = g.p[s];
  if (g.winner !== null || now < p.until) return null;
  const want = arrow(g, p.step);
  if (dir && dir !== want) {
    // The wrist springing back after a good flick is not a mistake.
    if (p.last && dir === BACK[p.last] && now - p.lastAt < 0.45) return null;
    return slip(p, now);
  }
  p.streak = (p.streak + 1) % CLEAN;
  p.due = now + TIME;
  p.step = Math.min(TOP, p.step + (p.streak ? 1 : 2));
  p.last = want;
  p.lastAt = now;
  if (p.step === TOP || g.sudden) g.winner = s;
  return p.streak ? 'climb' : 'boost';
}

// Returns 'sudden' when time runs out level, 'over' when it runs out with a leader.
export function tick(g, now) {
  if (g.winner !== null || g.sudden || g.start === null || now - g.start < LIMIT) return null;
  const [a, b] = g.p.map(p => p.step);
  if (a === b) { g.sudden = true; return 'sudden'; }
  g.winner = a > b ? 0 : 1;
  return 'over';
}
