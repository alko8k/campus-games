import assert from 'node:assert/strict';
import * as rules from './boxing-rules.js';

{
  const g = rules.newGame();
  const hands = [[0, 0, 1], [0, 0, 1]];
  for (let i = 0; i < 7; i++) {
    assert(rules.punch(g, 0, null, i * 0.65));
    rules.tick(g, hands, i * 0.65 + 0.23);
  }
  assert(!rules.punch(g, 0, null, 4.55));
  assert(rules.punch(g, 0, null, 5));
  assert.equal(rules.stamina(g, 1, 12), 100);
}

{
  const g = rules.newGame();
  const strike = (t, dir) => {
    assert(rules.punch(g, 0, dir, t));
    return rules.tick(g, [[0, 0, 1], [0, 0, 1]], t + 0.23)[0].combo;
  };
  assert.deepEqual([strike(0, null), strike(1, [1, 0, 0]), strike(2, null)], [1, 2, 3]);
  assert.equal(g.health[1], 100 - rules.DAMAGE * 3 - 9);
  assert.equal(strike(3, null), 1);
  assert.equal(strike(5, [1, 0, 0]), 1);
}

for (const lean of [0, 0.6]) {
  const g = rules.newGame();
  rules.punch(g, 0, [0, 1, 0], 0);
  rules.tick(g, [[0, 1, 0], [lean, 1, 0]], 0.23);
  assert.equal(g.health[1], lean ? 100 : 85);
  assert(!rules.punch(g, 0, null, 0.7));
}

{
  const g = rules.newGame();
  g.energy[1] = 10;
  rules.punch(g, 0, null, 0);
  rules.tick(g, [[0, 1, 0], [0.6, 0, 0]], 0.23);
  assert.equal(g.energy[1], 22);
}
