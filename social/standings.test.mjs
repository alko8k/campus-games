import { weekStart } from './standings.mjs';
import assert from 'node:assert/strict';
const monday = Date.UTC(2026,11,28);
assert.equal(weekStart(monday - 1), monday - 7 * 86400000);
assert.equal(weekStart(monday), monday);
assert.equal(weekStart(Date.UTC(2027,0,2)), monday);
