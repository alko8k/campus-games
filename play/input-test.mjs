import assert from 'node:assert/strict';
import {swipe, sensitivity, lagEstimate} from './inputs.js';
assert.equal(swipe(3,5), null);
assert.deepEqual(swipe(0,-20), [0,1,0]);
assert.equal(sensitivity([1,0,0]), 3);
assert.equal(sensitivity([0.5,1,0]), 5);
assert.equal(lagEstimate(undefined, 600), 0.13);
assert.equal(lagEstimate(0.02, 120), 0.03);
