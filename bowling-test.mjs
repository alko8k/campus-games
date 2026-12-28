import assert from 'node:assert/strict';
import { newGame, roll, score, knock, rack, PINS } from './bowling-rules.js';

const play = (g, ...balls) => balls.map((n) => roll(g, g.standing.flatMap((up, i) => (up ? [i] : [])).slice(0, n)));

// Strike and spare take the next ball; no extra balls at the end.
let g = newGame();
assert.equal(play(g, 10)[0].type, 'strike');
assert.equal(g.turn, 1);
assert.equal(play(g, 4, 6)[1].type, 'spare');
assert.equal(g.turn, 0);
play(g, 3, 2, /* p1 */ 5, 1);
assert.deepEqual([score(g, 0), score(g, 1)], [18, 21]);
play(g, 4, 6, /* p1 */ 10);
assert.deepEqual([score(g, 0), score(g, 1), g.winner], [28, 31, 1]);

// Tie: one ball each until they differ, and player 0 goes first.
g = newGame();
for (let i = 0; i < 6; i++) play(g, 1, 1);
assert.deepEqual([g.winner, g.frame, g.turn], [null, 3, 0]);
play(g, 7); assert.equal(g.turn, 1);
play(g, 7); assert.equal(g.winner, null);
play(g, 8, 2); assert.equal(g.winner, 0);
assert.equal(score(g, 0), 6);

let seed = 1;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const strikes = (x, power) => {
  let n = 0;
  for (let i = 0; i < 20000; i++) n += knock(rack(), x + (rand() - 0.5) * 0.06, rand, power).length === 10;
  return n / 20000;
};
const hard = strikes(0, 1), soft = strikes(0, 0.2), wide = strikes(0.15, 1);
console.log('strike rate: hard', hard, 'soft', soft, 'off the pocket', wide);
assert.ok(hard > 0.3 && hard < 0.45, 'a true hard ball strikes often, not always');
assert.ok(soft < 0.1, 'power matters');
assert.ok(wide < 0.08, 'narrow pocket');
assert.equal(knock(rack(), 1.2, rand).length, 0);
assert.equal(knock(PINS.map(() => false), 0, rand).length, 0);

for (let n = 0; n < 2000; n++) {
  g = newGame();
  let balls = 0;
  while (g.winner === null) { roll(g, knock(g.standing, rand() * 2 - 1, rand)); assert.ok(++balls < 200); }
}
console.log('ok');
