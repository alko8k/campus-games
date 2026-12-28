import assert from 'node:assert/strict';
import { TOP, LIMIT, PAUSE, TIME, SLIP, CLEAN, DIRS, readDir, newRace, start, arrow, flick, late, tick } from './wall-rules.js';

assert.equal(readDir([0, 1, 0]), 'up');
assert.equal(readDir([0, -0.9, 0.3]), 'down');
assert.equal(readDir([-0.8, 0.5, 0.2]), 'left');
assert.equal(readDir([0.8, -0.5, 0.2]), 'right');
assert.equal(readDir([0.3, -0.4, 0.87]), 'up');
assert.equal(readDir([0.6, 0, -0.8]), 'right'); // backwards is not forward
assert.equal(readDir(null), null);

const g = newRace(1), h = newRace(1);
for (let i = 0; i < 500; i++) {
  assert.equal(arrow(g, i), arrow(h, i));
  assert.ok(i < 2 || !(arrow(g, i) === arrow(g, i - 1) && arrow(g, i) === arrow(g, i - 2)));
}
assert.equal(new Set(g.seq).size, 4);

const r = newRace(2), p = r.p[0];
const wrong = () => DIRS.find(d => d !== arrow(r, p.step) && d !== { up: 'down', down: 'up', left: 'right', right: 'left' }[p.last]);
assert.equal(flick(r, 0, wrong(), 0), 'slip');
assert.equal(p.step, 0); // never below the ground
assert.equal(flick(r, 0, arrow(r, 0), PAUSE - 0.1), null);
// five clean flicks for a boost, and a wrong one slips two steps
assert.deepEqual([SLIP, CLEAN], [2, 5]);
assert.deepEqual([1, 2, 3, 4, 5].map(t => flick(r, 0, arrow(r, p.step), t)), ['climb', 'climb', 'climb', 'climb', 'boost']);
assert.equal(p.step, 6);
assert.equal(flick(r, 0, wrong(), 7), 'slip');
assert.equal(p.step, 4);

// an unanswered prompt slips; a flick or a restart renews the time
const q = newRace(5), c = q.p[0];
assert.equal(late(q, 0, 99), null, 'no limit before the start');
start(q, 0);
assert.equal(late(q, 0, TIME - 0.01), null);
flick(q, 0, null, 1); flick(q, 0, null, 2);
assert.equal(late(q, 0, 2 + TIME - 0.01), null);
assert.equal(late(q, 0, 2 + TIME + 0.01), 'slip');
assert.equal(c.step, 0);
assert.equal(late(q, 0, c.until + TIME - 0.01), null, 'time starts after the pause');
start(q, 50);
assert.equal(q.start, 0);
assert.equal(late(q, 0, 50 + TIME - 0.01), null);
assert.equal(late(q, 0, 50 + TIME + 0.01), 'slip');

// spring-back right after a good flick is ignored
const b = newRace(3);
while (arrow(b, 0) === arrow(b, 1) || { up: 'down', down: 'up', left: 'right', right: 'left' }[arrow(b, 0)] === arrow(b, 1)) b.seq = [], b.seed++;
flick(b, 0, arrow(b, 0), 0);
assert.equal(flick(b, 0, { up: 'down', down: 'up', left: 'right', right: 'left' }[arrow(b, 0)], 0.3), null);

const t = newRace(4);
t.start = 0;
assert.equal(tick(t, LIMIT - 1), null);
assert.equal(tick(t, LIMIT), 'sudden');
assert.equal(flick(t, 1, null, LIMIT + 1), 'climb');
assert.equal(t.winner, 1);

for (let seed = 0; seed < 500; seed++) {
  const q = newRace(seed), next = [1, 1], miss = Math.random() * 0.6;
  start(q, 0);
  for (let now = 0; q.winner === null; now += 0.05) {
    assert.ok(now < LIMIT + 30);
    for (const s of [0, 1]) if (now >= next[s]) {
      next[s] = now + 0.7 + Math.random() * 0.5;
      flick(q, s, Math.random() < miss ? DIRS[(DIRS.indexOf(arrow(q, q.p[s].step)) + 1) % 4] : null, now);
    }
    for (const s of [0, 1]) late(q, s, now);
    tick(q, now);
  }
  assert.ok(q.p.every(c => c.step >= 0 && c.step <= TOP));
}
console.log('wall ok');
