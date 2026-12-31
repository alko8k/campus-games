import assert from 'node:assert/strict';
import { rotation, shuffled, makeParty } from './party.js';
import { outfit } from './wardrobe.js';

for (const first of [0, 1]) for (const second of [0, 1]) {
  let ids = ['a', 'b', 'c', 'd'];
  for (const [i, w] of [first, second].entries()) ids = rotation('four', i, w, 4).map(s => ids[s]);
  assert.deepEqual(ids.slice(0, 2), ['ab'[first], 'cd'[second]]);
  assert.equal(new Set(ids).size, 4);
}
assert.deepEqual(rotation('hill', 1, 1, 3), [1, 2, 0]);
assert.deepEqual(rotation('hill', 2, 0, 4), [0, 2, 3, 1]);
assert.equal(new Set(shuffled([0, 1, 2, 3, 4])).size, 5);

const names = ['Ana', 'Bo'], cup = makeParty(['a', 'b', 'c', 'd', 'e', 'f']);
const play = w => { cup.begin(); cup.ended(w, names, cup.pool[0]); };
cup.reset('cup');
assert.equal(cup.pool.length, 5);
assert.equal(cup.chooser, null);
play(0);
assert.equal(cup.chooser, 1); // the loser picks
assert.equal(cup.pool.length, 4);
play(1); play(0); play(1);
assert(cup.sudden);
play(1);
assert.equal(cup.champion, 'Bo');
assert(!cup.sudden);

const hill = makeParty([]), four = ['Ana', 'Bo', 'Cy', 'Di'];
hill.reset('hill');
hill.ended(1, four, 'a');
assert.deepEqual(hill.move(4), [1, 2, 3, 0]);
assert.equal(hill.line(four), '1 in a row. Next: Bo v Cy');
hill.begin();
hill.ended(0, ['Bo', 'Cy', 'Di', 'Ana'], 'a');
assert.equal(hill.line(['Bo', 'Cy', 'Di', 'Ana']), '2 in a row. Next: Bo v Di');

const final = makeParty([]);
final.reset('four');
for (const w of [0, 1, 1]) { final.begin(); final.ended(w, four, 'a'); }
assert.equal(final.champion, 'Bo');

assert.equal(outfit({ skin: 300 }).skin, 0);
assert.equal(outfit({ hat: 3 }).hat, 0);
assert.equal(outfit({ hat: 3 }, ['crown']).hat, 3);
assert.equal(outfit({ pin: 1 }, ['star']).pin, 1);
assert.equal(outfit({ hat: 2 }, ['goose']).hat, 2);
