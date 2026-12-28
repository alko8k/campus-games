import assert from 'node:assert';
import { newGame, course, step, flick, total, ROUND, CAP, SAFE, RECHARGE, REACH, distance } from './geese-rules.js';

assert.deepEqual(course(7), course(7));
assert.notDeepEqual(course(7), course(8));
assert.equal(newGame(7).players.length, 2);

// Faster and tighter than before, with short mercy and a long recharge.
assert(SAFE === 0.5 && RECHARGE >= 2 && REACH.time < 0.6 && REACH.time / 2 >= 0.06);
assert(distance(1) > 7 && distance(41) - distance(40) > distance(1));
const gaps = course(7).slice(1).map((o, i) => o.at - course(7)[i].at);
assert(Math.max(...gaps.slice(-10)) < Math.min(...gaps.slice(0, 5)));

const game = (...items) => Object.assign(newGame(2), { items });
const goose = (at, x = 0) => ({ at, x, type: 'goose' });
const run = (g, to, target = [0, 0]) => { const e = []; for (let t = g.t; t <= to; t += 0.02) e.push(...step(g, t, target)); return e; };

// Same course, same moves, same outcome on both sides.
let g = newGame(5);
run(g, 20, [0.3, 0.3]);
assert.equal(total(g.players[0]), total(g.players[1]));
assert.equal(g.players[0].hearts, g.players[1].hearts);

// Collision, safety window, puddle, coffee.
g = game(goose(1), goose(1 + SAFE / 2), goose(1 + SAFE + 0.3));
run(g, 1 + SAFE / 2 + 0.1, [0, 1]);
assert.deepEqual(g.players.map(p => p.hearts), [2, 3]);
run(g, 3, [0, 1]);
assert.equal(g.players[0].hearts, 1);
g = game({ at: 1, x: 0, type: 'puddle' }, { at: 1.2, x: 0, type: 'coffee' });
run(g, 1.3);
assert.equal(g.players[0].points, 1);
step(g, 1.4, [1, 1]);
assert.ok(g.players[0].x < 0.3, 'sluggish after a puddle');

// Shoo reach and recharge.
g = game(goose(5), goose(10, 0.8));
run(g, 1);
assert.equal(flick(g, 0, 1).type, 'miss', 'too far away');
assert.equal(flick(g, 0, 1 + RECHARGE - 0.1), null, 'recharging');
run(g, 5 - REACH.time + 0.05);
assert.equal(flick(g, 0, g.t).type, 'shoo');
assert.equal(g.players[0].points, 2);
run(g, 6);
assert.deepEqual(g.players.map(p => p.hearts), [3, 2]);
run(g, 9.6);
assert.equal(flick(g, 0, 9.6).type, 'miss', 'goose off to the side');

// Out of hearts: the other wins.
g = game(goose(1), goose(3), goose(5));
run(g, 6, [0, 1]);
assert.equal(g.winner, 1);

// A tie at the bell plays on until something changes.
g = game({ at: ROUND + 3, x: 0, type: 'coffee' });
run(g, ROUND + 1, [0, 1]);
assert.equal(g.winner, null);
run(g, ROUND + 4, [0, 1]);
assert.equal(g.winner, 0);

// Random games always finish with a winner.
for (let n = 0; n < 500; n++) {
  g = newGame(n);
  const target = [0, 0], same = n % 5 === 0;
  for (let t = 0; t <= CAP + 0.1 && g.winner === null; t += 1 / 30) {
    for (const s of [0, 1]) if (Math.random() < 0.05) { target[s] = Math.random() * 2 - 1; flick(g, s, t); }
    if (same) target[1] = target[0];
    step(g, t, target);
  }
  assert.ok(g.winner === 0 || g.winner === 1, `game ${n}`);
}
console.log('geese ok');
