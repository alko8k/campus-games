import assert from 'node:assert/strict';
import { newGame, startRound, punch, tick, target, strength, LAND, RECOVER, MISSED, ROUND, HEALTH, DAMAGE, BREAK } from './boxing-rules.js';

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

// Leaning too long wobbles upright, then works again
{
  const g = fresh(), at = (t) => { tick(g, [STAND, L], t); return g.lean[1]; };
  assert.equal(at(1), -1);
  assert.equal(at(2.4), -1);
  assert.equal(at(2.6), 0);
  assert.equal(at(3.3), 0);
  assert.equal(at(3.5), -1);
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
