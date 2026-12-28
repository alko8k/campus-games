// Run with: node longboat-test.mjs
import assert from 'node:assert';
import { newRace, start, stroke, tick, interval, LIMIT, LAG } from './longboat-rules.js';

const race = () => { const g = newRace(); start(g, 10); return g; }; // first beat at 11

for (const [off, want] of [[0, 'perfect'], [0.07, 'perfect'], [-0.07, 'perfect'], [0.071, 'good'], [-0.13, 'good'], [0.13, 'good'], [0.131, 'off'], [-0.2, 'off']])
  assert.equal(stroke(race(), 0, 11 + off, 0), want, `${off}`);
assert.equal(stroke(race(), 0, 11 + LAG), 'perfect', 'phone delay is credited back');
assert.equal(stroke(race(), 0, 10.1, 0), null, 'too long before the first beat');

let g = race();
assert.equal(stroke(g, 0, 10.7, 0), 'off');
assert.equal(stroke(g, 0, 11, 0), null, 'one stroke per beat, even after a miss');
assert.equal(stroke(g, 1, 11, 0), 'perfect', 'lanes are separate');
assert.equal(stroke(g, 1, 11.1, 0), null);
assert.equal(stroke(g, 1, g.beats[1], 0), 'perfect');
assert.equal(g.boats[1].streak, 2);
tick(g, 14);
assert.equal(g.boats[1].streak, 0, 'a missed beat ends the streak');

// pause and restart
g = race();
stroke(g, 0, 11, 0); tick(g, 12);
const d = g.boats.map(b => b.d), elapsed = g.elapsed;
start(g, 100);
assert.deepEqual([g.boats.map(b => b.d), g.elapsed, g.beats[0]], [d, elapsed, 101]);
tick(g, 100.1);
assert(Math.abs(g.elapsed - elapsed - 0.1) < 1e-9, 'paused time does not count');
assert.equal(stroke(g, 0, 101, 0), 'perfect');
assert(interval(0) === 0.95 && interval(36) === 0.52 && interval(18) < 0.95);

// Shaking the phone is off beat, stroke after stroke.
g = race();
for (let t = 10.6; t < 20; t += 0.26) { assert.notEqual(stroke(g, 0, t), 'perfect'); tick(g, t); }

// Off beat and skipped beats drag the boat.
const drag = race(); drag.boats[0].v = 2;
stroke(drag, 0, 10.7, 0);
assert.equal(drag.boats[0].v, 1.5);
const skip = race(), coast = race();
for (const q of [skip, coast]) { q.boats[0].v = 2; }
coast.boats[0].used = 0;
tick(skip, 11.5); tick(coast, 11.5);
assert(Math.abs(skip.boats[0].v - coast.boats[0].v * 0.7) < 1e-9);

// Whole races: error(side) is each stroke's timing error, or null to skip it.
function play(error) {
  const g = race(), next = [null, null];
  for (let now = 10; g.winner === null; now += 1 / 60) {
    assert(g.elapsed < LIMIT + 1, 'race never ended');
    for (const s of [0, 1]) {
      next[s] ??= g.beats.find((t, i) => i > g.boats[s].used && t > now + 0.25) ?? null;
      if (next[s] === null) continue;
      const e = error(s);
      if (now >= next[s] + (e ?? 0)) { if (e !== null) stroke(g, s, now, 0); next[s] = null; }
    }
    tick(g, now);
  }
  return g;
}
const perfect = play(s => (s ? null : 0));
assert.equal(perfect.winner, 0);
assert(perfect.elapsed > 32 && perfect.elapsed < 42, `flawless race took ${perfect.elapsed}`);
const slow = play(s => (s ? null : 0.5));
assert(slow.elapsed <= LIMIT + 0.1);
// Sloppy strokes lose to tidy ones.
for (let i = 0; i < 20; i++) assert.equal(play(s => (Math.random() + Math.random() - 1) * (s ? 0.35 : 0.12)).winner, 0);
for (let i = 0; i < 200; i++) {
  const r = play(() => (Math.random() + Math.random() - 1) * 0.2);
  assert(r.winner === 0 || r.winner === 1);
  assert(r.elapsed > 33 && r.elapsed < 55, `decent race took ${r.elapsed}`);
  assert(r.boats[r.winner].d > r.boats[1 - r.winner].d);
}

// dead level at the time limit: race on until someone leads
g = race();
g.elapsed = LIMIT;
assert.equal(tick(g, 10.5), false);
stroke(g, 1, 11, 0);
assert.equal(tick(g, 11.1), true);
assert.equal(g.winner, 1);
console.log('longboat ok', perfect.elapsed.toFixed(1));
