import assert from 'node:assert/strict';
import { newGame, startRound, punch, tick, target, strength, LAND, RECOVER, MISSED, ROUND, HEALTH, DAMAGE, BREAK, COUNTER, LEAN_MAX, LEAN_REST, WOBBLE, GUARD_REST, RUSH } from './boxing-rules.js';

const UP = [0, 1, 0], STAND = [0, 0.6, 0.8], L = [-0.6, 0.8, 0], R = [0.6, 0.8, 0];
const LEFT = [-1, 0, 0], RIGHT = [1, 0, 0];
const fresh = () => { const g = newGame(); startRound(g, 0); return g; };
const throwAt = (travel, hand) => {
  const g = fresh();
  assert(punch(g, 0, travel, 1));
  return tick(g, [STAND, hand], 1 + LAND + 0.001)[0];
};

assert.equal(target(null), 0);
assert.equal(target([0.4, 0.9, 0]), 0);
assert.equal(target(LEFT), -1);
assert.equal(target(RIGHT), 1);

// travel, defender's hand, damage multiple. The attacker's left is the defender's right.
for (const [travel, hand, power] of [
  [null, STAND, 1], [null, UP, 0.5], [null, L, 0], [null, R, 0],
  [LEFT, STAND, 1], [LEFT, UP, 1], [LEFT, R, 2], [LEFT, L, 0],
  [RIGHT, STAND, 1], [RIGHT, L, 2], [RIGHT, R, 0],
]) {
  const e = throwAt(travel, hand);
  assert.equal(e.type, power ? 'hit' : 'miss', `${travel} ${hand}`);
  if (power) assert.equal(e.power, power);
}
assert.equal(strength(0, 0, false), 1);

// Timings
for (const [hand, wait] of [[STAND, RECOVER], [L, MISSED]]) {
  const g = fresh();
  punch(g, 0, null, 1);
  assert.deepEqual(tick(g, [STAND, hand], 1 + LAND - 0.01), []);
  const landed = 1 + LAND + 0.001;
  assert.equal(tick(g, [STAND, hand], landed).length, 1);
  assert(!punch(g, 0, null, landed + wait - 0.01));
  assert(punch(g, 0, null, landed + wait + 0.01));
}

// Lean is short; too long wobbles upright, and coming upright needs a rest before the next dodge
{
  assert(MISSED >= 1 && LEAN_MAX < 0.7);
  const g = fresh(), at = (t, hand = L) => { tick(g, [STAND, hand], t); return g.lean[1]; };
  assert.equal(at(1), -1);
  assert.equal(at(1 + LEAN_MAX - 0.05), -1);
  assert.equal(at(1 + LEAN_MAX + 0.05), 0);
  assert.equal(at(1 + LEAN_MAX + WOBBLE), 0);
  assert.equal(at(1 + LEAN_MAX + WOBBLE + 0.1), -1);
  assert.equal(at(3, STAND), 0);
  assert.equal(at(3 + LEAN_REST - 0.05), 0);
  assert.equal(at(3 + LEAN_REST + 0.05), -1);
}

// Hitting a rival who has just missed is a counter and hurts more
{
  const g = fresh();
  punch(g, 0, null, 1);
  tick(g, [STAND, L], 1 + LAND + 0.001);
  punch(g, 1, null, 1.4);
  const [e] = tick(g, [STAND, STAND], 1.4 + LAND + 0.001);
  assert(e.counter);
  assert.equal(g.health[0], HEALTH - DAMAGE * COUNTER);
  punch(g, 1, null, 4);
  assert(!tick(g, [STAND, STAND], 4 + LAND + 0.001)[0].counter);
}

// Mashing is weak: a punch right after the last one does half damage
for (const [wait, damage] of [[0.01, 0.5], [RUSH + 0.01, 1]]) {
  const g = fresh(), first = 1 + LAND + 0.001, again = first + RECOVER + wait;
  punch(g, 0, null, 1);
  tick(g, [STAND, STAND], first);
  punch(g, 0, null, again);
  assert.equal(tick(g, [STAND, STAND], again + LAND + 0.001)[0].rushed, damage < 1);
  assert.equal(g.health[1], HEALTH - DAMAGE * (1 + damage));
}

// Dead level punches in sudden death: neither side always wins
{
  const first = (round) => {
    const g = fresh();
    Object.assign(g, { round, sudden: true });
    for (const s of [0, 1]) punch(g, s, null, 1);
    return tick(g, [STAND, STAND], 1 + LAND + 0.001)[0].by;
  };
  assert.notEqual(first(1), first(2));
}

// A guard blocks less each time, and recovers after a rest
{
  const g = fresh(), lost = (t) => {
    const before = g.health[1];
    punch(g, 0, null, t);
    tick(g, [STAND, UP], t + LAND + 0.001);
    return (before - g.health[1]) / DAMAGE;
  };
  assert.deepEqual([lost(1), lost(2), lost(3), lost(4)], [0.5, 0.75, 1, 1]);
  assert.equal(lost(4 + GUARD_REST + 1), 0.5);
}

// Knockout, break, second round, match
{
  const g = fresh();
  let t = 0, events = [];
  const fight = () => { while (!events.some((e) => e.type === 'round' || e.type === 'over')) { punch(g, 0, null, t); events = tick(g, [STAND, STAND], (t += 0.05)); } };
  fight();
  assert.equal(g.health[1], 0);
  assert.deepEqual(g.wins, [1, 0]);
  assert(!punch(g, 0, null, t + 1));
  assert.equal(tick(g, [STAND, STAND], t + BREAK)[0].type, 'newround');
  assert.deepEqual(g.health, [HEALTH, HEALTH]);
  t += BREAK; events = [];
  fight();
  assert.equal(g.winner, 0);
}

// Time up: more health wins; equal health means next hit wins
{
  const g = fresh();
  g.health = [HEALTH, HEALTH - DAMAGE];
  assert.equal(tick(g, [STAND, STAND], ROUND)[0].winner, 0);
  const h = fresh();
  assert.equal(tick(h, [STAND, STAND], ROUND)[0].type, 'sudden');
  punch(h, 1, null, ROUND);
  assert.deepEqual(tick(h, [STAND, STAND], ROUND + LAND + 0.01).map((e) => e.type), ['hit', 'round']);
  assert.deepEqual(h.wins, [0, 1]);
}

// Random fights always finish
const pick = (a) => a[Math.floor(Math.random() * a.length)];
for (let n = 0; n < 500; n++) {
  const g = fresh(), hands = [STAND, STAND];
  let t = 0;
  while (g.winner === null && t < 600) {
    t += 1 / 60;
    for (const s of [0, 1]) {
      if (Math.random() < 0.03) hands[s] = pick([UP, STAND, L, R]);
      if (Math.random() < 0.03) punch(g, s, pick([null, LEFT, RIGHT]), t);
    }
    tick(g, hands, t);
  }
  assert(g.winner !== null, 'fight did not finish');
  assert.equal(g.wins[g.winner], 2);
}
console.log('boxing ok');
