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
