import assert from 'node:assert/strict';
import { drawCard } from './card.js';
const text = [];
globalThis.document = { createElement: () => ({ getContext: () => ({
  beginPath() {}, roundRect() {}, fill() {}, fillText(value) { text.push(value); },
}) }) };
const c = drawCard({ at: 1, names: ['A', 'B'], winner:1, text:'4 to 1' }, 'Bowling');
assert.deepEqual([c.width, c.height], [1200,630]);
for (const part of ['Bowling', 'B wins', 'Against A', '4 to 1']) assert(text.includes(part));
