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

{
  const g = rules.newGame(1);
  g.items = [{ type: 'goose', giant: true, at: 1, x: 0.42 }];
  g.players[0].x = -0.1; // a giant can be shooed from anywhere it can hit
  assert.equal(rules.flick(g, 0, 0.8).points, 4);
  rules.step(g, 1, [0, 0]);
  assert.deepEqual(g.players.map(p => p.hearts), [3, 2]);
}

for (let seed = 0; seed < 9; seed++) {
  const g = rules.newGame(seed);
  assert.equal(g.route, seed % 3);
  assert(g.items.every(o => Math.abs(o.x) <= 1));
}
