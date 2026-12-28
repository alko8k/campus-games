import assert from 'node:assert/strict';
import * as rules from './geese-rules.js';

for (const boost of ['shield', 'refill']) {
  const g = rules.newGame(7), p = g.players[0];
  g.items = [{ type: 'coffee', boost, x: 0, at: 1 }, { type: 'goose', x: 0, at: 2 }];
  p.slow = p.ready = 3;
  rules.step(g, 1, [0, 0]);
  assert.equal(p.points, 1);
  assert.equal(p.ready, boost === 'refill' ? 1 : 3);
  rules.step(g, 2, [0, 0]);
  assert.equal(p.hearts, boost === 'shield' ? 3 : 2);
}
