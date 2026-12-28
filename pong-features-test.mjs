import assert from 'node:assert/strict';
import * as rules from './pong-rules.js';

const g = rules.newGame();
rules.swing(g, 0, 0.5, 0, 0, 1);
assert.equal(g.ball.z1, 0.53);
rules.swing(g, 1, 0.5, g.ball.T, 0, 1);
assert.deepEqual([g.ball.z0, g.ball.z1], [0.53, -0.53]);
