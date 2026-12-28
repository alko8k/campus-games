import assert from 'node:assert/strict';
import { rivalries } from './rivals.js';
import { match } from './history.js';
const a = match({ names: ['Amy', 'Jo'], winner: 1 }, 1);
const b = match({ names: ['Jo', 'Amy'], winner: 0 }, 2);
const c = match({ names: ['Amy', 'Amy'], winner: 0 }, 3);
const d = match({ names: ['Jo', 'CPU'], winner: 0, cpu: [false,true] }, 4);
assert.deepEqual(rivalries([a,b,c,d]), [{ names:['Amy', 'Jo'], wins:[0,2], latest:b }]);
