// Preview with a private clock and players. Never send practice events to the match.
export function demo(module, level) {
  const hands = [[0,.7,.7], [0,.7,.7]], noop = () => {};
  const table = {
    hands, difficulty:level, isCpu: () => true, nameOf: s => ['Gold','Coral'][s],
    aim: (s, d) => { hands[s] = d; }, touch: () => false,
    sound:noop, shake:noop, call:noop, recenter:noop, say:noop,
  };
  const game = module.create(table);
  game.begin(0);
  let last = 0, start;
  return {
    draw(ctx, now, view) {
      start ??= now;
      const t = now - start;
      if (!game.result()) {
        game.update(t);
        if (t - last > 0.83) {
          // Also exercise games whose single CPU plays only the first available side.
          game.swing(1, .5, null, t, 0);
          last = t;
        }
      }
      game.draw(ctx, t, view);
    }
  };
}
