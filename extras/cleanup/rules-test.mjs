import assert from 'node:assert/strict';
import { simulate } from '../play.mjs';
import { rules, item } from './rules.js';
const p=rules.player();
for(let i=0;i<5;i++) {
  rules.flick(p,i,[item(p)-1]);
  rules.step(p,i+0.5);
}
assert.equal(p.score,7);
rules.flick(p,6,[-1]);
rules.step(p,6.5);
assert.equal(p.streak,0);
simulate(rules);
