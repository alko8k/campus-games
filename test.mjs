// Run with: node test.mjs
import assert from 'node:assert';
import { makeHand, makeFlick } from './motion.js';
import * as sword from './sword-rules.js';
import * as hoops from './hoops-rules.js';
import { newGame, swing, tick, height, restartPoint, receiver, WINDOW, LAG, BOUNCE, SERVE } from './pong-rules.js';

const rally = () => { const g = newGame(); swing(g, 0, 0.5, 10, 0); return g; };
const ideal = g => g.ball.t0 + g.ball.T;

let g = newGame();
assert.equal(swing(g, 1, 1, 0), null, 'only the server can serve');
assert.equal(swing(g, 0, 1, 0).type, 'hit');
assert.equal(swing(g, 0, 1, 0.5), null, 'cannot hit your own shot');

g = rally();
assert.equal(swing(g, 1, 0.5, ideal(g), 0).quality, 'perfect');
g = rally();
assert.equal(swing(g, 1, 0.5, ideal(g) + LAG).quality, 'perfect', 'phone delay is credited back');
assert.equal(WINDOW, 0.11);
for (const [off, q] of [[-0.04, 'perfect'], [-0.06, 'bit early'], [0.1, 'bit late']]) {
  g = rally();
  assert.equal(swing(g, 1, 0.5, ideal(g) + off, 0).quality, q);
}
g = rally();
assert.equal(swing(g, 1, 0.5, ideal(g) + 0.12, 0), null, 'too late');
g = rally();
assert.equal(swing(g, 1, 0.5, ideal(g) - 0.5, 0), null, 'backswing is ignored');
assert.equal(swing(g, 1, 0.5, ideal(g), 0).quality, 'perfect');
g = rally();
assert.equal(swing(g, 1, 0.5, ideal(g) - 0.2, 0).type, 'early');
assert.equal(swing(g, 1, 0.5, ideal(g), 0), null, 'no second try');
assert.equal(tick(g, ideal(g) + WINDOW + LAG + 0.01).side, 0, 'early swing loses the point');
g = rally();
swing(g, 1, 0.8, ideal(g) - 0.08, 0);
assert(g.ball.out, 'hard and mistimed goes out');
assert.deepEqual([tick(g, g.ball.t0 + g.ball.T).side, g.score], [0, [1, 0]]);
g = rally();
for (let i = 0; i < 20; i++) swing(g, receiver(g), 1, ideal(g), 0);
assert.equal(g.ball.T, 0.42, 'fastest flight');

g = rally();
assert.equal(tick(g, ideal(g) + WINDOW), null);
assert.equal(tick(g, ideal(g) + WINDOW + LAG + 0.01).type, 'point');
for (let start = 0; start < 0.26; start += 0.02) {
  g = rally();
  for (let t = g.ball.t0 + start; t < ideal(g) + 1; t += 0.26) swing(g, 1, 0.5, t);
  assert.equal(g.ball.from, 0, 'shaking the phone never returns the ball');
}
g = rally();
tick(g, ideal(g) + WINDOW + LAG + 0.01);
restartPoint(g, 20);
assert.deepEqual([g.phase, g.ball, g.score], ['serve', null, [1, 0]]);

assert.equal(tick(g, 20 + SERVE), null);
assert.deepEqual([tick(g, 20.1 + SERVE).type, g.score], ['point', [1, 1]], 'a server who stalls loses the point');

assert(height(0.5) > 0.22, 'clears the net');
assert(Math.abs(height(BOUNCE)) < 1e-9 && Math.abs(height(1) - 0.5) < 1e-9);

// Play many matches with random swings: each must end, with a legal score.
for (let n = 0; n < 300; n++) {
  g = newGame();
  let t = 0;
  while (g.phase !== 'over') {
    t += 0.02;
    assert(t < 5000, 'match never ended');
    if (n && Math.random() < 0.08) swing(g, Math.random() < 0.5 ? 0 : 1, Math.random(), t);
    tick(g, t);
  }
  const [hi, lo] = [Math.max(...g.score), Math.min(...g.score)];
  assert(hi >= 7 && hi - lo >= 2 && g.score[g.winner] === hi);
}

// ---- hand tracking ----
const near = (a, b, why) => a.forEach((n, i) => assert(Math.abs(n - b[i]) < 1e-6, `${why}: ${a}`));
for (const facing of [0, 77, 200]) {
  const h = makeHand();
  near(h.read(facing, 90, 0), [0, 1, 0], 'upright');
  h.calibrate();
  near(h.read(facing, 0, 0), [0, 0, 1], 'pointing at the screen');
  near(h.read(facing - 90, 0, 0), [1, 0, 0], 'pointing right');
}
const flicks = (degPerSec, ms) => {
  const f = makeFlick(), out = [];
  let angle = 0;
  for (let t = 0; t < 1000; t += 16) {
    if (t > 200 && t < 200 + ms) angle += degPerSec * 0.016 * Math.PI / 180;
    const r = f([Math.sin(angle), Math.cos(angle), 0], t, 5);
    if (r) out.push(r);
  }
  return out;
};
assert.equal(flicks(120, 500).length, 0, 'slow aiming is not a flick');
const [flick, ...more] = flicks(700, 120);
assert(flick.v[0] > 0.6 && flick.p > 0.3 && more.length === 0, 'one flick to the right');

// ---- sword fight ----
const UP = [0, 1, 0], SIDE = [1, 0, 0], CHOP = [0, -1, 0], SWEEP = [1, 0, 0], AHEAD = [0, 0, 1];
assert(sword.blocks(CHOP, SIDE) && sword.blocks(SWEEP, UP), 'blade across the swing blocks');
assert(!sword.blocks(CHOP, UP) && !sword.blocks(SWEEP, SIDE) && !sword.blocks(CHOP, AHEAD));
assert(sword.blocks(AHEAD, UP) && !sword.blocks(AHEAD, AHEAD), 'any raised blade turns a straight poke');
const r = Math.SQRT1_2; // attacker sweeps up and to their right, which the defender sees as up and to the left
assert(!sword.blocks(CHOP, [0.77, 0.64, 0]) && sword.blocks(CHOP, [0.87, 0.5, 0]), 'needs a good angle');
assert(sword.blocks([r, r, 0], [r, r, 0]) && !sword.blocks([r, r, 0], [-r, r, 0]), 'mirrored');
let f = sword.newFight(0), now = 2, fell = 0;
sword.tick(f, now, [UP, UP]);
assert(sword.attack(f, 0, SWEEP, now));
assert.equal(sword.tick(f, now + 0.11, [UP, UP]).type, 'block');
assert(!sword.attack(f, 0, CHOP, now + 1.1), 'stunned after a block');
sword.attack(f, 0, CHOP, now + 1.3); sword.attack(f, 1, CHOP, now + 1.3);
assert.equal(sword.tick(f, now + 1.3, [UP, UP]).type, 'clash');
const land = s => { now += 2; sword.attack(f, s, CHOP, now); return sword.tick(f, now + 0.11, [UP, UP]); };
f.run = [0, 0];
assert.deepEqual([land(1).type, f.push], ['hit', -1]);
assert.deepEqual([land(1).type, f.push], ['hit', -3], 'a follow-up pushes double');
assert.deepEqual([land(0).type, f.push], ['hit', -2], 'a reply breaks the combo');
assert.deepEqual([land(1).type, f.push], ['hit', -3]);
assert.deepEqual([land(1).type, f.push, f.rounds], ['fell', -sword.EDGE, [0, 1]]);
f = sword.newFight(now); sword.tick(f, now += 2, [UP, UP]);
now += 2; sword.attack(f, 0, SWEEP, now);
assert.equal(sword.tick(f, now + 0.11, [UP, UP]).type, 'block');
assert.deepEqual([land(1).type, f.push], ['hit', -2], 'punishing a block pushes double');
f.rounds = [0, 1];
assert.deepEqual([land(1).type, f.winner, f.rounds], ['fell', 1, [0, 2]]);

// ---- basketball ----
let h = hoops.newShootout(0);
const throwAt = (s, t, miss = 0) => {
  assert(hoops.shoot(h, s, hoops.hoopAt(h, t + hoops.FLIGHT) + miss, t));
  return hoops.tick(h, t + hoops.FLIGHT + 0.01);
};
assert(hoops.shoot(h, 0, hoops.hoopAt(h, 1 + hoops.FLIGHT), 1));
assert(!hoops.shoot(h, 0, 0, 1.2), 'one ball at a time');
assert.equal(hoops.tick(h, 1.5), null);
assert.equal(hoops.tick(h, 1.8).points, 3);
assert.equal(hoops.tick(h, 1.9), null, 'counted once');
assert.equal(throwAt(0, 3, 0.1).points, 2);
assert.equal(throwAt(0, 5, 0.1).points, 3, 'third in a row earns extra');
assert.equal(throwAt(0, 7, 0.16).points, 0, 'small scoring zone');
assert.equal(h.streak[0], 0);
assert(!hoops.shoot(h, 0, 0, 8.2), 'a miss reloads slower');
assert.equal(throwAt(0, 8.6).points, 3, 'streak starts again');
assert.equal(hoops.hoopAt(h, 12.3), hoops.hoopAt(hoops.newShootout(0), 12.3), 'same hoop for everyone');
for (let t = 0; t < 60; t += 0.05) assert(Math.abs(hoops.hoopAt(h, t)) <= 0.9);
h = hoops.newShootout(0);
hoops.shoot(h, 0, hoops.hoopAt(h, 39.9 + hoops.FLIGHT), 39.9);
assert.equal(hoops.tick(h, 40.1), null, 'buzzer beater is still in the air');
hoops.tick(h, 40.7);
h.score = [3, 3];
assert.equal(hoops.tick(h, 40.8).type, 'overtime');
throwAt(1, 42, 0.1);
assert.deepEqual([hoops.tick(h, 51).type, h.winner, h.score], ['over', 1, [3, 5]]);
console.log('ok');
