import assert from 'node:assert/strict';
import { simulate } from '../play.mjs';
import { rules, lane, sway } from './rules.js';
const p = rules.player();
for (let i=1;i<=120;i++) rules.step(p,i/60,1/60,[lane(0),-sway(i/60)]);
assert.equal(p.score,3);
for (let i=121;i<=240;i++) rules.step(p,i/60,1/60,[lane(1),1]);
assert.equal(p.score,4);
simulate(rules);
