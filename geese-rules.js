// Goose chase rules. Pure logic; t is seconds since the round started.
export const ROUND = 45, CAP = 75, SAFE = 0.5, RECHARGE = 2.2, SLOW = 1.2;
export const REACH = { time: 0.55, x: 0.45 }; // how soon and how far across a goose can be shooed
export const SIZE = { goose: 0.3, puddle: 0.33, coffee: 0.3 }; // half widths, where the path runs from -1 to 1

export const distance = t => 7 * t + 0.11 * t * t; // how far everyone has jogged, so it speeds up

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let a = Math.imul(seed ^ (seed >>> 15), seed | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}

// Everything on the path, by the time it reaches the players. Both sides read this one list.
export function course(seed) {
  const route = (seed >>> 0) % 3;
  const r = random(seed), items = [];
  for (let at = 2.5; at < CAP; at += Math.max(0.42, 1 - at * 0.014) * (0.85 + r() * 0.3)) {
    const k = r(), type = k < 0.6 ? 'goose' : k < 0.75 ? 'puddle' : 'coffee';
    const boost = type === 'coffee' && k > 0.88 ? (k > 0.94 ? 'shield' : 'refill') : null;
    const lane = r() * 1.7 - 0.85;
    // A zigzag through the quad, or pockets of coffee alongside a winding shore.
    const x = route === 1 ? 0.42 * Math.sign(Math.sin(at)) + lane * 0.57
      : route === 2 ? 0.45 * Math.sin(at * 0.8) + lane * 0.6 : lane;
    items.push({ at, type, boost, giant: type === 'goose' && at > 5 && k < 0.1, x });
  }
  return items;
}

export function newGame(seed) {
  const player = () => ({ x: 0, hearts: 3, points: 0, safe: 0, slow: 0, ready: 0, gone: new Map() });
  return { route: (seed >>> 0) % 3, items: course(seed), coin: seed & 1, t: 0, next: 0, players: [player(), player()], winner: null };
}

export const total = p => p.points + 3 * p.hearts;

export function flick(g, side, t) {
  const p = g.players[side];
  if (g.winner !== null || t < p.ready) return null;
  p.ready = t + RECHARGE;
  const i = g.items.findIndex((o, i) => o.type === 'goose' && !p.gone.has(i) && o.at > g.t && o.at - t <= REACH.time && Math.abs(o.x - p.x) < REACH.x * (o.giant ? 1.4 : 1)); // a giant hits from further across
  if (i < 0) return { type: 'miss', side };
  p.gone.set(i, { how: 'shoo', t });
  const points = g.items[i].giant ? 4 : 2;
  p.points += points;
  return { type: 'shoo', side, points };
}

// Moves both players towards target[side] (-1 to 1) and resolves whatever reaches them by time t.
export function step(g, t, target) {
  const events = [];
  if (g.winner !== null) return events;
  const dt = Math.max(0, t - g.t);
  g.t = t;
  g.players.forEach((p, side) => {
    const to = Math.max(-1, Math.min(1, target[side]));
    p.x += (to - p.x) * (1 - Math.exp(-dt * (t < p.slow ? 2 : 14)));
  });
  for (; g.next < g.items.length && g.items[g.next].at <= t; g.next++) {
    const o = g.items[g.next];
    g.players.forEach((p, side) => {
      if (p.gone.has(g.next) || Math.abs(o.x - p.x) >= (o.giant ? 0.51 : SIZE[o.type])) return;
      if (o.type === 'goose') {
        if (t < p.safe) return;
        p.hearts--;
        p.safe = t + SAFE;
      } else if (o.type === 'puddle') p.slow = t + SLOW;
      else {
        p.points++;
        if (o.boost === 'shield') p.safe = Math.max(p.safe, t + 2.5);
        if (o.boost === 'refill') { p.ready = t; p.slow = t; }
      }
      p.gone.set(g.next, { how: o.type, t });
      events.push({ type: o.type, side, boost: o.boost });
    });
  }
  const [a, b] = g.players, out = !a.hearts || !b.hearts, diff = total(a) - total(b);
  // Out of hearts loses. Both out, or time up, goes to points; CAP stops an endless tie.
  if (out && (a.hearts || b.hearts)) g.winner = a.hearts ? 0 : 1;
  else if (out || (t >= ROUND && diff) || t >= CAP) g.winner = diff > 0 ? 0 : diff < 0 ? 1 : g.coin;
  if (g.winner !== null) events.push({ type: 'over', side: g.winner });
  return events;
}
