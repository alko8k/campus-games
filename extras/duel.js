// Two equal lanes, one clock. Input and scoring stay independent of WebGL.
export const clamp = (v, min = -1, max = 1) => Math.max(min, Math.min(max, v));
export const aim = ([r,u]) => [clamp(r * 2), clamp(u * 2)];

export function duel(table, rules) {
  const players = [rules.player(), rules.player()];
  let last = null, t = 0, winner = null, overtime = false;
  function cue(s, message) {
    if (!message) return;
    const p = players[s];
    p.note = message;
    p.until = t + 0.7;
    table.say(s, message, rules.hint, 30);
    table.sound(p.score > p.previous ? 720 : 280, 0.15, 0.07);
  }
  function swing(s, power, travel, now) {
    if ((t >= rules.duration && !overtime) || last === null || winner !== null || !rules.flick) return;
    const p = players[s];
    p.previous = p.score;
    cue(s, rules.flick(p, t, aim(table.hands[s]), power));
  }
  return {
    players, swing,
    get time() { return t; },
    begin(now) {
      last = now;
      for (const s of [0,1]) table.say(s, 'Ready', rules.hint);
    },
    update(now) {
      if (last === null || winner !== null) return;
      const dt = clamp(now - last, 0, 0.1);
      last = now;
      t += dt;
      for (const s of [0,1]) {
        const p = players[s];
        if (table.isCpu(s)) {
          const [x, y, fire, power = 0.5] = rules.cpu(p, t, table.difficulty ?? 1);
          const r = clamp(x) / 2, u = clamp(y) / 2;
          table.aim(s, [r, u, Math.sqrt(1 - r*r - u*u)]);
          if (fire) swing(s, power, null, now);
        }
        p.previous = p.score;
        cue(s, rules.step(p, t, dt, aim(table.hands[s])));
      }
      if (t < rules.duration) return;
      // Finish flights that were released before the buzzer before awarding the match.
      if (players.some(p => rules.pending?.(p))) return;
      const gap = players[0].score - players[1].score;
      if (!gap && !overtime) {
        overtime = true;
        table.call('Next lead wins');
      }
      if (gap) {
        winner = gap > 0 ? 0 : 1;
        for (const s of [0,1]) table.say(s, winner === s ? 'You win!' : 'So close', rules.hint);
      }
    },
    result() {
      return winner === null ? null : { winner, text: players[winner].score + ' to ' + players[1-winner].score };
    },
  };
}
