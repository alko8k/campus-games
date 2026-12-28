// Sword fight rules. Hits push your rival back along a dock, further when chained; three in a row and they fall in. Times are in seconds.
export const EDGE = 4;
const LAND = 0.1, ROUNDS = 2;

export const newFight = now => ({ phase: 'ready', since: now, push: 0, rounds: [0, 0], attacks: [null, null], counterUntil: [0, 0], stun: [0, 0], open: [0, 0], run: [0, 0], fell: null, winner: null });

// v is the swing's travel [right, up, forward] in the attacker's own view.
export function attack(g, s, v, now) {
  if (g.phase !== 'fight' || g.attacks[s] || now < g.stun[s]) return false;
  g.attacks[s] = { v, at: now + LAND, counter: now < g.counterUntil[s] };
  g.counterUntil[s] = 0;
  g.open[s] = now + 0.5; // cannot guard mid-swing
  return true;
}

// A guard works when the blade lies across the path of the swing. The players face each other, so left and right swap.
export function blocks(v, blade, threshold = 0.82) {
  const travel = Math.hypot(v[0], v[1]), length = Math.hypot(blade[0], blade[1]);
  if (length < 0.35) return false;
  if (travel < 0.2) return true; // A raised blade turns a straight poke.
  return Math.abs(-v[0] * blade[1] - v[1] * blade[0]) / (travel * length) > threshold;
}

// wait is the extra delay of an online match, so a counter still has time to arrive.
export function tick(g, now, blades, wait = 0) {
  if (g.phase === 'ready' && now - g.since > 1.5) { g.phase = 'fight'; return { type: 'fight' }; }
  if (g.phase === 'fell' && now - g.since > 2.6) {
    Object.assign(g, { phase: 'ready', since: now, push: 0, attacks: [null, null], counterUntil: [0, 0], stun: [0, 0], open: [0, 0], run: [0, 0], fell: null });
    return { type: 'ready' };
  }
  if (g.phase !== 'fight') return null;
  if (g.attacks[0] && g.attacks[1]) {
    g.attacks = [null, null];
    g.stun = [now + 0.4, now + 0.4];
    return { type: 'clash' };
  }
  const s = g.attacks.findIndex(a => a && now >= a.at);
  if (s < 0) return null;
  const { v, counter } = g.attacks[s], foe = 1 - s;
  g.attacks[s] = null;
  if (now >= g.open[foe] && blocks(v, blades[foe])) {
    const perfect = Math.hypot(v[0], v[1]) >= 0.2 && blocks(v, blades[foe], 0.98);
    g.stun[s] = g.open[s] = now + (perfect ? 1.18 : 1.1); // the blocker gets a free counter
    g.run[s] = 0;
    g.counterUntil[foe] = now + (perfect ? 0.95 : 0.65) + wait;
    g.run[foe] = 1; // ...which already counts as a follow-up
    return { type: 'block', side: s, v, perfect };
  }
  g.stun[s] = now + 0.45;
  g.stun[foe] = now + 0.25;
  g.run[foe] = 0;
  const step = Math.min(2, ++g.run[s]) + Number(counter);
  g.push = Math.max(-EDGE, Math.min(EDGE, g.push + (s ? -step : step)));
  if (Math.abs(g.push) < EDGE) return { type: 'hit', side: s, v, counter };
  g.rounds[s]++;
  g.fell = foe;
  g.since = now;
  g.phase = 'fell';
  if (g.rounds[s] === ROUNDS) { g.phase = 'over'; g.winner = s; }
  return { type: 'fell', side: s, v, counter };
}
