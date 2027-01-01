import { stage, part, mix } from '../stage.js';
import { rules, gate } from './rules.js';
export const TITLE = 'Paper plane';
export const HOW = 'Flick to launch and tilt to steer through campus hoops. Aim for the centre.';
export const create = table => stage(table, rules, build, { deck: false, focus: [0, 1, -1], reach: 3.5 });

const WIDE = 0.8, EYE = 1.62, PACE = 4; // a hoop is as wide as the miss the rules allow
function build(root, color, me) {
  const plane = part(root, 'Dart', color);
  plane.scale.setScalar(1.4);
  const hoops = [-1, 0, 1, 2].map(() => part(root, 'Hoop', color)), posts = Array.from({ length: 12 }, () => part(root, 'Post'));
  me.look(0, EYE + 0.55, 2.3, -0.2); // from a little above, where the sun catches the paper
  return (p, t, [x, y]) => {
    const run = p.launch === null ? 0 : t - p.launch, left = p.launch === null ? 2.25 : p.next - t, gone = Math.min(1, run / 0.7);
    posts.forEach((o, i) => o.position.set((i % 2 ? 1 : -1) * 3.2, -0.9, (Math.floor(i / 2) * 5 + run * PACE) % 30 - 26));
    hoops.forEach((ring, k) => {
      const i = k - 1, [a, b] = gate(p.n + i);
      ring.visible = p.n + i >= 0;
      ring.position.set(a * WIDE, EYE + b * WIDE, -PACE * (left + i * Math.max(1.05, 2 - 0.045 * p.n)));
    });
    const hand = [0.12 + x * 0.06, 1.76 + y * 0.05 + gone * 0.1, 1.38 - Math.sin(gone * Math.PI) * 0.2];
    me.grip(!run);
    me.hold([hand[0], hand[1] - Math.max(0, gone - 0.4) * 1.2, hand[2]], [0, 0.25 - gone, 1], [0.38, 1.47, 1.82]);
    plane.position.set(...mix([hand[0], hand[1] + 0.055, hand[2] - 0.08], [p.x * WIDE, EYE + p.y * WIDE, 0], gone * (2 - gone)));
    plane.rotation.set(0.3 + 0.35 * (y - p.y) + 0.06 * Math.sin(3 * t), 0.5 * (p.x - x), -0.9 * (x - p.x) - 0.06 * Math.sin(2 * t));
    return p.launch === null ? 'Flick to launch' : 'Fly through • streak ' + p.streak;
  };
}
