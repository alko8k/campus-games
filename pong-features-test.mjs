import assert from 'node:assert/strict';
import * as rules from './pong-rules.js';

const g = rules.newGame();
rules.swing(g, 0, 0.5, 0, 0, 1);
assert.equal(g.ball.z1, 0.53);
assert.equal(rules.across(g.ball, 1), 0.53);
rules.swing(g, 1, 0.5, g.ball.T, 0, 1);
assert.deepEqual([g.ball.z0, g.ball.z1], [0.53, -0.53]);

const b = { z0: 0, z1: 0.4, spin: -0.15 };
assert.equal(rules.across(b, 0), 0);
assert.equal(rules.across(b, 1), 0.4);
assert(rules.across(b, rules.BOUNCE) < b.z1 * rules.BOUNCE);

const rally = rules.newGame();
for (let i = 0; i < 4; i++) {
  const t = i ? rally.ball.t0 + rally.ball.T : 0;
  assert.equal(rules.swing(rally, i % 2, 0.5, t, 0).smash, i === 3);
}
assert(rally.ball.T < 0.6 && rally.ball.T >= 0.42);
