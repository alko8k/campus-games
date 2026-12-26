// Run with: node test.mjs
import assert from 'node:assert';
import { makeHand, makeFlick } from './motion.js';
import * as sword from './sword-rules.js';
import * as hoops from './hoops-rules.js';
import { newGame, swing, tick, height, restartPoint, WINDOW, LAG, BOUNCE } from './pong-rules.js';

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
g = rally();
assert.equal(swing(g, 1, 0.5, ideal(g) - 0.3, 0).type, 'early');
assert.equal(swing(g, 1, 0.5, ideal(g) - 0.1, 0), null, 'locked after an early swing');
g = rally();
swing(g, 1, 1, ideal(g) - 0.15, 0);
assert(g.ball.out, 'hard and mistimed goes out');
assert.deepEqual([tick(g, ideal(g)).side, g.score], [0, [1, 0]]);

g = rally();
assert.equal(tick(g, ideal(g) + WINDOW), null);
assert.equal(tick(g, ideal(g) + WINDOW + LAG + 0.01).type, 'point');
restartPoint(g, 20);
assert.deepEqual([g.phase, g.ball, g.score], ['serve', null, [1, 0]]);

assert(height(0.5) > 0.22, 'clears the net');
assert(Math.abs(height(BOUNCE)) < 1e-9 && Math.abs(height(1) - 0.5) < 1e-9);

// Play many matches with random swings: each must end, with a legal score.
for (let n = 0; n < 300; n++) {
  g = newGame();
  let t = 0;
  while (g.phase !== 'over') {
    t += 0.02;
    assert(t < 5000, 'match never ended');
    if (Math.random() < 0.08) swing(g, Math.random() < 0.5 ? 0 : 1, Math.random(), t);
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
const r = Math.SQRT1_2; // attacker sweeps up and to their right, which the defender sees as up and to the left
assert(sword.blocks([r, r, 0], [r, r, 0]) && !sword.blocks([r, r, 0], [-r, r, 0]), 'mirrored');
let f = sword.newFight(0), now = 2, fell = 0;
sword.tick(f, now, [UP, UP]);
assert(sword.attack(f, 0, SWEEP, now));
assert.equal(sword.tick(f, now + 0.11, [UP, UP]).type, 'block');
assert(!sword.attack(f, 0, CHOP, now + 0.5), 'stunned after a block');
sword.attack(f, 0, CHOP, now + 1); sword.attack(f, 1, CHOP, now + 1);
assert.equal(sword.tick(f, now + 1, [UP, UP]).type, 'clash');
while (f.phase !== 'over') { now += 0.7; sword.attack(f, 1, CHOP, now); for (let i = 0; i < 6; i++) if (sword.tick(f, now + i * 0.11, [UP, UP])?.type === 'fell') fell++; }
assert.deepEqual([fell, f.winner, f.rounds], [2, 1, [0, 2]]);

// ---- basketball ----
let h = hoops.newShootout(0);
assert(hoops.shoot(h, 0, hoops.hoopAt(h, 1 + hoops.FLIGHT), 1));
assert(!hoops.shoot(h, 0, 0, 1.2), 'one ball at a time');
assert.equal(hoops.tick(h, 1.5), null);
assert.equal(hoops.tick(h, 1.8).points, 3);
assert.equal(hoops.tick(h, 1.9), null, 'counted once');
hoops.shoot(h, 1, hoops.hoopAt(h, 39.9 + hoops.FLIGHT), 39.9);
assert.equal(hoops.tick(h, 40.1), null, 'buzzer beater is still in the air');
hoops.tick(h, 40.7);
assert.equal(hoops.tick(h, 40.8).type, 'overtime');
hoops.shoot(h, 1, hoops.hoopAt(h, 42 + hoops.FLIGHT) + 0.1, 42);
hoops.tick(h, 43);
assert.deepEqual([hoops.tick(h, 51).type, h.winner, h.score], ['over', 1, [3, 5]]);
console.log('ok');
