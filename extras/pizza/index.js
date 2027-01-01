import { stage, part } from '../stage.js';
import { rules, target } from './rules.js';
export const TITLE = 'Pizza toss';
export const HOW = 'Flick to toss the pizza, then tilt to catch it on the paddle.';
export const create = table => stage(table, rules, build, { focus: [0, 1, 0], reach: 1.8 });

const WIDE = 0.38, HIGH = 1.12; // the catch is good to 0.31 of a full tilt: about half the pizza still on the peel
function build(root, color, me) {
  part(root, 'Counter').position.z = -0.05;
  part(me.hand, 'Peel', color);
  const pizza = part(root, 'Pizza'), shade = part(root, 'Shade');
  shade.castShadow = false;
  me.look(0, 1.62, 1.06, -0.36, 58);
  return (p, t, [x]) => {
    const u = p.toss ? (t - p.toss.at) / p.toss.duration : 0, kick = u && u < 0.15 ? Math.sin(u / 0.15 * Math.PI) * 0.05 : 0, at = x * WIDE;
    me.hold([at, HIGH - 0.012 + kick, 0.42], [0, 0, 1], [at * 0.6 + 0.24, 0.95, 0.85]);
    pizza.position.set((p.toss ? target(p, t) : x) * WIDE, HIGH + 1.75 * u * (1 - u), 0);
    pizza.rotation.set(0.35 * Math.sin(Math.PI * u), u * 2 * Math.PI * (p.toss?.turns ?? 0), 0.16 * Math.sin(6 * u) * (1 - u));
    shade.position.set(pizza.position.x, 0.902, 0);
    shade.visible = !!p.toss;
    return p.toss ? 'Catch it!' : 'Flick to toss • streak ' + p.streak;
  };
}
