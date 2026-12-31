import assert from 'node:assert';
import { makeSync, delayFor, seeded, TICK } from './sync.js';
import { newGame, swing, tick, LAG } from './pong-rules.js';

// Two screens play ping pong over a bumpy connection and must agree on every point.
const delay = delayFor(90), wire = [];
let ms = 0;
const screens = [0, 1].map(me => ({ me, step: 0, stalls: 0, log: [], g: newGame(), random: seeded(me + 9), ready: 0,
  sync: makeSync(delay, (n, input) => {
    const other = wire.filter(w => w.to === 1 - me).at(-1);
    wire.push({ to: 1 - me, n, input, at: Math.max(other?.at ?? 0, ms + 30 + (n % 400 === 0 ? 300 : n % 7 * 4)) }); // in order, with hiccups
  }) }));
for (; ms < 400000 && screens.some(s => s.g.winner === null); ms += 1000 * TICK) {
  for (const w of wire.filter(w => w.at <= ms)) { screens[w.to].sync.receive(w.n, w.input); wire.splice(wire.indexOf(w), 1); }
  for (const s of screens) {
    if (s.g.winner !== null) { s.sync.next(() => null); continue; }
    const both = s.sync.next(() => (s.random() < 0.08 ? s.random() : null));
    if (!both) { s.stalls++; continue; }
    const now = ++s.step * TICK, bySide = s.me ? both.reverse() : both;
    bySide.forEach((p, side) => { if (p !== null) s.log.push([s.step, side, swing(s.g, side, p, now, LAG + delay * TICK)?.type]); });
    if (tick(s.g, now, delay * TICK)) s.log.push([s.step, ...s.g.score]);
  }
}
assert.notEqual(screens[0].g.winner, null);
assert.deepEqual(screens[0].log, screens[1].log);
assert(screens[0].stalls < 600, 'mostly smooth');
assert.equal(delayFor(0), 4);
assert.equal(delayFor(5000), 18);
const [a, b] = [seeded(5), seeded(5)];
for (let i = 0; i < 100; i++) { const v = a(); assert(v >= 0 && v < 1); assert.equal(v, b()); }
console.log('sync ok', screens[0].g.score, 'steps', screens[0].step, 'waits', screens[0].stalls);
