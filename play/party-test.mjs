import assert from 'node:assert/strict';
import {rotation,shuffled} from './party.js';
for (const first of [0,1]) for (const second of [0,1]) {
  let ids = ['a','b','c','d'];
  for (const [i,w] of [first,second].entries()) ids = rotation('four',i,w,4).map(s=>ids[s]);
  assert.deepEqual(ids.slice(0,2), ['ab'[first],'cd'[second]]);
  assert.equal(new Set(ids).size,4);
}
assert.deepEqual(rotation('hill',1,1,3),[1,2,0]);
assert.deepEqual(rotation('hill',2,0,4),[0,2,3,1]);
assert.equal(new Set(shuffled([0,1,2,3,4])).size,5);

import {outfit} from './wardrobe.js';
assert.equal(outfit({skin:300}).skin,0);
assert.equal(outfit({hat:3}).hat,0);
assert.equal(outfit({hat:3},['crown']).hat,3);
assert.equal(outfit({pin:1},['star']).pin,1);
assert.equal(outfit({hat:2},['goose']).hat,2);
