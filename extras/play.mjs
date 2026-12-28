// Exercise a game against a stationary opponent, including a reconnect midway.
import assert from 'node:assert/strict';
import { duel } from './duel.js';
export function simulate(rules) {
  const noop = () => {};
  const hands = [[0,0,1], [0,0,1]];
  const game = duel({ hands, aim: (s, d) => { hands[s] = d; }, isCpu: s => s === 1,
    say: noop, sound: noop, call: noop }, rules);
  game.begin(0);
  for (let frame = 1; frame < 60 * (rules.duration + 5) && !game.result(); frame++) {
    const now = frame / 60;
    if (frame === 600) game.begin(now + 3);
    game.update(now + (frame >= 600 ? 3 : 0));
    assert(game.players.every(p => Number.isFinite(p.score)));
  }
  assert.equal(game.result()?.winner, 1);
}
