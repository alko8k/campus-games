import assert from 'node:assert/strict';
import { achievements } from './achievements.js';
const p = { wins: 3, best: 3, played: 18, games: new Map([['geese', 2]]) };
assert.deepEqual(achievements(p).filter(a => a.earned).map(a => a.name), ['First win', 'Untouchable']);
p.games.set('geese', 3);
assert(achievements(p).find(a => a.name === 'Goose whisperer').earned);
