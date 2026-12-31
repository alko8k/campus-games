import assert from 'node:assert/strict';
import * as rules from './wall-rules.js';

for (const late of [true, false]) {
  const g = rules.newRace(12), p = g.p[0];
  rules.start(g, 0);
  p.step = 7;
  const alt = rules.fork(g, p);
  assert(alt && alt !== rules.arrow(g, 7));
  rules.flick(g, 0, alt, 1);
  assert(p.shortcut && p.step === 8);
  if (late) {
    assert.equal(rules.late(g, 0, 1.9), 'slip');
    assert.equal(p.step, 6);
  } else {
    assert.equal(rules.flick(g, 0, rules.arrow(g, 8), 1.5), 'shortcut');
    assert.equal(p.step, 11);
  }
}
{
  const g = rules.newRace(4);
  rules.start(g, 0);
  g.p.forEach(p => { p.step = 5; });
  rules.rocks(g, 8);
  rules.flick(g, 1, rules.arrow(g, 5), 8.4);
  assert.deepEqual(rules.rocks(g, 9.36), [0]);
  assert.deepEqual(g.p.map(p => p.step), [3, 6]);
}

{
  // The wrist springing back never picks the shortcut, but choosing it a moment later does.
  const back = { up: 'down', down: 'up', left: 'right', right: 'left' };
  let g, p, alt;
  for (let seed = 0; !alt || back[rules.arrow(g, 6)] !== alt; seed++) {
    g = rules.newRace(seed); p = g.p[0];
    rules.start(g, 0);
    p.step = 6;
    rules.flick(g, 0, rules.arrow(g, 6), 1);
    alt = rules.fork(g, p);
  }
  assert.equal(rules.flick(g, 0, alt, 1.3), null);
  assert(!p.shortcut);
  rules.flick(g, 0, alt, 1.5);
  assert(p.shortcut);
}
{
  // Online, a rock waits for a flick that was made in time but arrives late.
  const g = rules.newRace(4);
  rules.start(g, 0);
  rules.rocks(g, 8, 0.2);
  assert.deepEqual(rules.rocks(g, 9.4, 0.2), []);
  for (const s of [0, 1]) rules.flick(g, s, rules.arrow(g, 0), 9.45);
  assert.deepEqual(rules.rocks(g, 9.56, 0.2), []);
}
