import assert from 'node:assert/strict';
import * as rules from './sword-rules.js';

const up = [0, 1, 0], side = [1, 0, 0];
function block(blade) {
  const g = rules.newFight(0);
  rules.tick(g, 2, [up, up]);
  rules.attack(g, 0, side, 2);
  const event = rules.tick(g, 2.11, [up, blade]);
  assert.equal(event.type, 'block');
  return { event, g };
}
const perfect = block(up), ordinary = block([0.4, 0.9, 0]);
assert(perfect.event.perfect && !ordinary.event.perfect);
assert(perfect.g.stun[0] > ordinary.g.stun[0]);

for (const [time, push] of [[2.55, -3], [3.15, -2]]) {
  const { g } = block(up);
  assert(rules.attack(g, 1, [0, -1, 0], time));
  rules.tick(g, time + 0.11, [up, up]);
  assert.equal(g.push, push);
}
