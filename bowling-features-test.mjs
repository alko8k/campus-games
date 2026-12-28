import assert from 'node:assert/strict';
import * as rules from './bowling-rules.js';

assert.equal(rules.hook(0.5), 0);
for (const u of [-1, 0.1, 0.5, 0.9, 1]) {
  const curve = rules.hook(u);
  assert(Math.abs(curve) <= 0.48);
  assert.equal(rules.path(-0.1, curve, 0), -0.1);
  assert.equal(rules.path(-0.1, curve, 1), -0.1 + curve);
}
