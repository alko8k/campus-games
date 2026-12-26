// Pure boxing logic. Directions are -1 left, 0 middle, 1 right, each in that player's own frame.
export const LAND = 0.22, RECOVER = 0.4, MISSED = 0.7, ROUND = 25, HEALTH = 100, DAMAGE = 12;
export const LEAN_MAX = 1.5, WOBBLE = 0.8, BREAK = 2.5;

export const target = (travel) => (!travel ? 0 : travel[0] < -0.5 ? -1 : travel[0] > 0.5 ? 1 : 0);

export function newGame() {
  const g = { wins: [0, 0], winner: null, round: 1 };
  startRound(g, 0);
  return g;
}

export function startRound(g, now) {
  Object.assign(g, {
    health: [HEALTH, HEALTH], ends: now + ROUND, sudden: false, nextAt: null,
    punch: [null, null], freeAt: [now, now], lean: [0, 0], leanSince: [null, null], wobbleUntil: [now, now], guard: [false, false],
  });
}

export function punch(g, s, travel, now) {
  if (g.winner !== null || g.nextAt !== null || g.punch[s] || now < g.freeAt[s]) return false;
  g.punch[s] = { dir: target(travel), at: now };
  return true;
}

function posture(g, s, [right, up], now) {
  const tilt = right > 0.3 ? 1 : right < -0.3 ? -1 : 0;
  if (!tilt) g.leanSince[s] = null;
  else if (now >= g.wobbleUntil[s]) {
    g.leanSince[s] ??= now;
    if (now - g.leanSince[s] > LEAN_MAX) { g.wobbleUntil[s] = now + WOBBLE; g.leanSince[s] = null; }
  }
  g.lean[s] = now < g.wobbleUntil[s] ? 0 : tilt;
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
  const landing = [0, 1].filter((s) => g.punch[s] && now >= g.punch[s].at + LAND).sort((a, b) => g.punch[a].at - g.punch[b].at);
  for (const s of landing) {
    const d = 1 - s, { dir } = g.punch[s], power = strength(dir, g.lean[d], g.guard[d]);
    g.punch[s] = null;
    g.freeAt[s] = now + (power ? RECOVER : MISSED);
    if (!power) { events.push({ type: 'miss', by: s, dir }); continue; }
    g.health[d] = Math.max(0, g.health[d] - DAMAGE * power);
    events.push({ type: 'hit', by: s, dir, power });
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
