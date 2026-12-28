export const TOP = 30, LIMIT = 60, PAUSE = 0.6;
export const TIME = 1.5, SLIP = 2, CLEAN = 5; // seconds to answer, steps lost, good flicks per boost
export const QUICK = 0.82, FALL = 1.35; // seconds to answer on a shortcut, and for a rock to land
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
  const player = () => ({ step: 0, rockAt: 0, rockStep: 0, shortcut: false, streak: 0, until: 0, due: Infinity, last: null, lastAt: -9 });
  return { seed, seq: [], p: [player(), player()], start: null, nextRock: 8, sudden: false, winner: null };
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
  for (const p of g.p) p.due = Math.max(now, p.until) + (p.shortcut ? QUICK : TIME);
}

// A fork offers a second direction. Choose it to take a faster, more demanding route.
export function fork(g, p) {
  if (g.sudden || p.shortcut || ![7, 15, 23].includes(p.step)) return null;
  return DIRS[(DIRS.indexOf(arrow(g, p.step)) + 1) % 4];
}

// Every 8 seconds a rock falls on both climbers. Whoever has not moved when it lands slips. `wait` lets late flicks in.
export function rocks(g, now, wait = 0) {
  if (g.start === null || g.winner !== null || g.sudden) return [];
  const hits = [];
  if (now - g.start >= g.nextRock) {
    g.nextRock += 8;
    for (const p of g.p) {
      p.rockAt = now + FALL;
      p.rockStep = p.step;
    }
  }
  g.p.forEach((p, side) => {
    if (!p.rockAt || now < p.rockAt + wait) return;
    const moved = p.step !== p.rockStep || p.lastAt >= p.rockAt - FALL;
    p.rockAt = 0;
    if (!moved && now >= p.until) {
      slip(p, now);
      hits.push(side);
    }
  });
  return hits;
}

function slip(p, now) {
  Object.assign(p, { step: Math.max(0, p.step - SLIP), shortcut: false, streak: 0, until: now + PAUSE, due: now + PAUSE + TIME, last: null });
  return 'slip';
}

// Returns 'slip' when the prompt has gone unanswered too long.
export const late = (g, s, now) => (g.winner === null && now > g.p[s].due ? slip(g.p[s], now) : null);

// dir null is reserved for assisted local controls. Returns 'climb', 'boost', 'slip', or null if ignored.
export function flick(g, s, dir, now) {
  const p = g.p[s];
  if (g.winner !== null || now < p.until) return null;
  const want = arrow(g, p.step);
  // The wrist springing back after a good flick is not a mistake, or a choice.
  if (dir && dir !== want && p.last && dir === BACK[p.last] && now - p.lastAt < 0.45) return null;
  const shortcut = !!dir && dir === fork(g, p);
  if (dir && !shortcut && dir !== want) return slip(p, now);
  p.streak = (p.streak + 1) % CLEAN;
  const leap = p.shortcut;
  p.shortcut = shortcut;
  p.due = now + (shortcut ? QUICK : TIME);
  p.step = Math.min(TOP, p.step + (p.streak ? 1 : 2) + (leap ? 2 : 0));
  p.last = dir || want;
  p.lastAt = now;
  if (p.step === TOP || g.sudden) g.winner = s;
  return leap ? 'shortcut' : p.streak ? 'climb' : 'boost';
}

// Returns 'sudden' when time runs out level, 'over' when it runs out with a leader.
export function tick(g, now) {
  if (g.winner !== null || g.sudden || g.start === null || now - g.start < LIMIT) return null;
  const [a, b] = g.p.map(p => p.step);
  if (a === b) { g.sudden = true; return 'sudden'; }
  g.winner = a > b ? 0 : 1;
  return 'over';
}
