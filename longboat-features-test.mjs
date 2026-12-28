import assert from 'node:assert/strict';
import * as rules from './longboat-rules.js';

const g = rules.newRace();
rules.start(g, 0);
for (let i = 0; i < 4; i++) {
  const before = g.boats[0].v;
  rules.stroke(g, 0, g.beats[i], 0);
  const gained = g.boats[0].v - before;
  assert(Math.abs(gained - 1.6 * (1 + 0.05 * i) - (i === 3 ? 0.24 : 0)) < 1e-8);
  rules.tick(g, g.beats[i]);
}
rules.stroke(g, 0, g.beats[4] + 0.1, 0);
assert.equal(g.boats[0].sync, 0);

for (const clear of [true, false]) {
  const race = rules.newRace();
  rules.start(race, 0);
  rules.tick(race, 1);
  const b = race.boats[0];
  b.d = rules.BREAKERS[0] - 0.1;
  b.v = 2;
  if (clear) rules.stroke(race, 0, 1, 0);
  rules.tick(race, 1.1);
  assert.equal(b.breaker, 1);
  assert.equal(b.crashAt < 0, clear);
}

{
  const race = rules.newRace();
  rules.start(race, 0);
  race.boats[0].d = rules.SPRINT;
  for (const s of [0, 1]) rules.stroke(race, s, 1, 0);
  assert(race.boats[0].v > race.boats[1].v);
}
