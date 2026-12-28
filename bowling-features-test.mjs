import assert from 'node:assert/strict';
import * as rules from './bowling-rules.js';

assert.equal(rules.hook(0.5), 0);
for (const u of [-1, 0.1, 0.5, 0.9, 1]) {
  const curve = rules.hook(u);
  assert(Math.abs(curve) <= 0.48);
  assert.equal(rules.path(-0.1, curve, 0), -0.1);
  assert.equal(rules.path(-0.1, curve, 1), -0.1 + curve);
}

const ball = { x0: -0.33, curve: 0.42 };
for (const i of [0, 1, 2]) {
  assert(rules.trick(i, ball, 1));
  assert(!rules.trick(i, ball, 0));
  assert(!rules.trick(i, { x0: 0, curve: 0 }, 1));
}
