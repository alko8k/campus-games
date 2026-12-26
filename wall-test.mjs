import assert from 'node:assert/strict';
import { TOP, LIMIT, PAUSE, DIRS, readDir, newRace, arrow, flick, tick } from './wall-rules.js';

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
assert.equal(flick(r, 0, arrow(r, 0), 1), 'climb');
assert.equal(flick(r, 0, null, 2), 'climb');
assert.equal(flick(r, 0, arrow(r, p.step), 3), 'boost');
assert.equal(p.step, 4);
assert.equal(flick(r, 0, wrong(), 4), 'slip');
assert.equal(p.step, 3);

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
  q.start = 0;
  for (let now = 0; q.winner === null; now += 0.05) {
    assert.ok(now < LIMIT + 30);
    for (const s of [0, 1]) if (now >= next[s]) {
      next[s] = now + 0.7 + Math.random() * 0.5;
      flick(q, s, Math.random() < miss ? DIRS[(DIRS.indexOf(arrow(q, q.p[s].step)) + 1) % 4] : null, now);
    }
    tick(q, now);
  }
  assert.ok(q.p.every(c => c.step >= 0 && c.step <= TOP));
}
console.log('wall ok');
