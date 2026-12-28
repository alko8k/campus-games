import assert from 'node:assert/strict';
import * as rules from './hoops-rules.js';

// The hot-hand indicator follows the actual bonus, including the third make.
{
  const g = rules.newShootout(0);
  for (const t of [1, 2, 3]) {
    rules.shoot(g, 0, rules.hoopAt(g, t + rules.FLIGHT), t);
    assert.equal(rules.tick(g, t + rules.FLIGHT).points, t === 3 ? 4 : 3);
  }
  rules.shoot(g, 0, -5, 4);
  assert.equal(rules.tick(g, 5).streak, 0);
}

// The sixth ball adds two once. A miss still consumes it.
for (const miss of [false, true]) {
  const g = rules.newShootout(0);
  g.attempts[0] = 5;
  assert(rules.golden(g, 0) && !rules.golden(g, 1));
  rules.shoot(g, 0, miss ? -5 : rules.hoopAt(g, 1.75), 1);
  assert(!rules.golden(g, 0));
  assert.equal(rules.tick(g, 2).points, miss ? 0 : 5);
}
