// Longboat race rules. Times are in seconds, distances in metres.
export const PERFECT = 0.07, GOOD = 0.13, LAG = 0.08, LIMIT = 75, GOAL = 110;
const DRAG = 1.2; // how long a boat takes to lose most of its speed

export const SPRINT = GOAL - 14;
export const BREAKERS = [26, 54, 82];
export const interval = elapsed => Math.max(0.52, 0.95 - 0.43 * elapsed / 36);

export const newRace = () => ({
  boats: [0, 1].map(() => ({ d: 0, breaker: 0, clear: false, crashAt: -10, v: 0, streak: 0, sync: 0, used: -1, seen: 0 })),
  beats: [], last: null, elapsed: 0, winner: null,
});

// Starts, or restarts after a pause, the beat. Distances and the race clock are kept.
export function start(g, now) {
  g.beats = [now + 1];
  g.last = now;
  for (const b of g.boats) Object.assign(b, { v: 0, streak: 0, sync: 0, used: -1, seen: 0 });
}

function fill(g, t) {
  while (g.beats.at(-1) < t + 1.5) g.beats.push(g.beats.at(-1) + interval(g.elapsed + g.beats.at(-1) - g.last));
}

// Returns 'perfect', 'good' or 'off', or null when this beat already has its stroke.
export function stroke(g, side, now, lag = LAG) {
  if (g.winner !== null || g.last === null) return null;
  const t = now - lag, b = g.boats[side];
  fill(g, t);
  if (t < g.beats[0] - 0.5) return null;
  let k = 0;
  while (k + 1 < g.beats.length && Math.abs(g.beats[k + 1] - t) < Math.abs(g.beats[k] - t)) k++;
  if (k <= b.used) return null;
  b.used = k;
  const off = Math.abs(t - g.beats[k]);
  if (off > PERFECT + 1e-9) b.sync = 0;
  if (off > GOOD + 1e-9) { b.streak = 0; b.v *= 0.75; return 'off'; }
  const perfect = off <= PERFECT + 1e-9;
  b.v += (perfect ? 1.6 : 1.4) * (1 + 0.05 * Math.min(b.streak++, 8));
  // Time one good stroke in the marked approach to lift the bow over a breaker.
  if (BREAKERS[b.breaker] - b.d <= 5) b.clear = true;
  if (b.d >= SPRINT && perfect) b.v += 0.32;
  if (perfect && ++b.sync % 4 === 0) b.v += 0.24;
  return perfect ? 'perfect' : 'good';
}

// Moves the boats. Returns true once, when the race has just been won.
export function tick(g, now, wait = 0) {
  if (g.winner !== null || g.last === null) return false;
  const dt = Math.max(0, now - g.last);
  fill(g, now);
  g.elapsed += dt;
  g.last = now;
  const fade = Math.exp(-dt / DRAG);
  for (const b of g.boats) {
    b.d += b.v * DRAG * (1 - fade);
    b.v *= fade;
    if (b.d >= BREAKERS[b.breaker]) {
      if (!b.clear) { b.v *= 0.45; b.crashAt = now; }
      b.breaker++;
      b.clear = false;
    }
    // A beat that went by without a stroke ends the streak and drags the boat.
    for (; g.beats[b.seen] + GOOD + LAG + wait < now; b.seen++) if (b.used < b.seen) { b.sync = 0; b.streak = 0; b.v *= 0.7; }
  }
  const [a, b] = g.boats.map(q => q.d);
  if (a === b || (Math.max(a, b) < GOAL && g.elapsed < LIMIT)) return false;
  g.winner = a > b ? 0 : 1;
  return true;
}
