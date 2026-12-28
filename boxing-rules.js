// Pure boxing logic. Directions are -1 left, 0 middle, 1 right, each in that player's own frame.
export const LAND = 0.22, RECOVER = 0.4, MISSED = 1.1, COUNTER = 1.5, ROUND = 25, HEALTH = 100, DAMAGE = 12;
export const LEAN_MAX = 0.6, LEAN_REST = 0.3, WOBBLE = 1, BREAK = 2.5;
export const GUARD_WEAR = 0.25, GUARD_REST = 3;
export const RUSH = 0.25; // a punch thrown this soon after the last one recovers does half damage

export const target = (travel) => (!travel ? 0 : travel[0] < -0.5 ? -1 : travel[0] > 0.5 ? 1 : 0);

export function newGame() {
  const g = { wins: [0, 0], winner: null, round: 1 };
  startRound(g, 0);
  return g;
}

export function startRound(g, now) {
  Object.assign(g, {
    chain: [0, 0], landedAt: [-10, -10], lastDir: [null, null],
    energy: [100, 100], spentAt: [now, now],
    health: [HEALTH, HEALTH], ends: now + ROUND, sudden: false, nextAt: null,
    punch: [null, null], freeAt: [now - RUSH, now - RUSH], lean: [0, 0], leanSince: [null, null], wobbleUntil: [now, now], guard: [false, false],
    open: [now, now], restUntil: [now, now], blocks: [0, 0], blockedAt: [now, now],
  });
}

export const COST = 25;
export const stamina = (g, s, now) => Math.min(100, g.energy[s] + Math.max(0, now - g.spentAt[s]) * 20);

export function punch(g, s, travel, now) {
  if (g.winner !== null || g.nextAt !== null || g.punch[s] || now < g.freeAt[s]) return false;
  const energy = stamina(g, s, now);
  if (energy < COST) return false;
  g.energy[s] = energy - COST;
  g.spentAt[s] = now;
  const uppercut = !!travel && travel[1] > 0.78 && Math.abs(travel[0]) < 0.4;
  g.punch[s] = { dir: target(travel), at: now, uppercut, rushed: now < g.freeAt[s] + RUSH - 1e-9 };
  return true;
}

function posture(g, s, [right, up], now) {
  const tilt = right > 0.3 ? 1 : right < -0.3 ? -1 : 0;
  // Coming upright needs a short rest, or bobbing would renew the lean forever.
  if (!tilt) {
    if (g.leanSince[s] !== null) g.restUntil[s] = now + LEAN_REST;
    g.leanSince[s] = null;
  } else if (now >= g.wobbleUntil[s] && now >= g.restUntil[s]) {
    g.leanSince[s] ??= now;
    if (now - g.leanSince[s] > LEAN_MAX) { g.wobbleUntil[s] = now + WOBBLE; g.leanSince[s] = null; }
  }
  g.lean[s] = now < g.wobbleUntil[s] || now < g.restUntil[s] ? 0 : tilt;
  g.guard[s] = !tilt && up > 0.9;
}

// Damage multiplier of a punch against a defender; 0 is a miss. The two face each other, so left and right swap.
export function strength(dir, lean, guard) {
  if (!dir) return lean ? 0 : guard ? 0.5 : 1;
  return !lean ? 1 : lean === -dir ? 2 : 0;
}

export function tick(g, hands, now) {
  if (g.winner !== null) return [];
  if (g.nextAt !== null) {
    for (const s of [0, 1]) posture(g, s, hands[s], now);
    if (now < g.nextAt) return [];
    g.round++;
    startRound(g, now);
    return [{ type: 'newround' }];
  }
  for (const s of [0, 1]) posture(g, s, hands[s], now);
  const events = [];
  const landing = [0, 1].filter((s) => g.punch[s] && now >= g.punch[s].at + LAND)
    .sort((a, b) => g.punch[a].at - g.punch[b].at || (g.round % 2 ? b - a : a - b)); // dead level: sides take turns by round
  for (const s of landing) {
    const d = 1 - s, { dir, uppercut, rushed } = g.punch[s];
    const power = uppercut && !g.lean[d] ? 1.25 : strength(dir, g.lean[d], g.guard[d]);
    g.punch[s] = null;
    g.freeAt[s] = now + (power ? RECOVER : MISSED) + (uppercut ? 0.28 : 0);
    if (!power) { g.energy[d] = Math.min(100, g.energy[d] + 12); g.chain[s] = 0; g.open[s] = g.freeAt[s]; events.push({ type: 'miss', by: s, dir }); continue; }
    const counter = now < g.open[d];
    let damage = DAMAGE * power;
    if (power < 1) { // a guard wears out under repeated hits
      if (now - g.blockedAt[d] > GUARD_REST) g.blocks[d] = 0;
      damage = DAMAGE * Math.min(1, power + GUARD_WEAR * g.blocks[d]++);
      g.blockedAt[d] = now;
    }
    // Mix up the direction for successive clean hits. A miss, guard or interruption breaks the run.
    g.chain[d] = 0;
    const linked = now - g.landedAt[s] <= 1.35 && g.lastDir[s] !== dir;
    g.chain[s] = power < 1 ? 0 : linked ? g.chain[s] + 1 : 1;
    g.landedAt[s] = now;
    g.lastDir[s] = dir;
    damage += Math.max(0, Math.min(2, g.chain[s] - 1)) * 3;
    damage *= (counter ? COUNTER : 1) * (rushed ? 0.5 : 1);
    g.health[d] = Math.max(0, g.health[d] - damage);
    events.push({ type: 'hit', by: s, dir, uppercut, power, counter, rushed, combo: g.chain[s] });
    if (!g.health[d] || g.sudden) return [...events, ...endRound(g, s, now)];
  }
  if (!g.sudden && now >= g.ends) {
    const [a, b] = g.health;
    if (a !== b) events.push(...endRound(g, a > b ? 0 : 1, now));
    else { g.sudden = true; events.push({ type: 'sudden' }); }
  }
  return events;
}

function endRound(g, winner, now) {
  g.punch = [null, null];
  if (++g.wins[winner] === 2) { g.winner = winner; return [{ type: 'over', winner }]; }
  g.nextAt = now + BREAK;
  return [{ type: 'round', winner }];
}
