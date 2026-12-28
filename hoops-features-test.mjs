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
