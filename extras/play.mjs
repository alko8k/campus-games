// Match the hand smoothing in screen.js and reconnect halfway through play.
import assert from 'node:assert/strict';
import { duel } from './duel.js';
export function simulate(rules) {
  const noop = () => {};
  for (const difficulty of [0.7, 1, 1.3]) {
    const hands = [[0,0,1], [0,0,1]];
    let target = hands[1];
    const game = duel({ hands, difficulty, aim: (s, d) => { target = d; }, isCpu: s => s === 1,
      say: noop, sound: noop, call: noop }, rules);
    game.begin(0);
    for (let frame = 1; frame < 60 * (rules.duration + 5) && !game.result(); frame++) {
      const now = frame / 60;
      hands[1] = hands[1].map((v,i) => v + (target[i]-v) * (1-Math.exp(-28/60)));
      if (frame === 600) game.begin(now + 3);
      game.update(now + (frame >= 600 ? 3 : 0));
      assert(game.players.every(p => Number.isFinite(p.score)));
    }
    assert.equal(game.result()?.winner, 1, 'CPU should beat an idle player at level ' + difficulty);
  }
}
