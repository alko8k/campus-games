import { stage, part } from '../stage.js';
import { lane, rules } from './rules.js';
export const TITLE = 'Coffee run';
export const HOW = 'Steer through gates and tilt forward or back to keep the cup level.';
export const create = table => stage(table, rules, build, { deck: false, focus: [0, 0.5, -3], reach: 5 });

const WIDE = 1.45, PACE = 2.6, MUG = [0.15, 1.33, -0.56]; // metres for a full tilt, metres a second, and the hand from the feet
function build(root, color, me) {
  const pier = part(root, 'Pier');
  part(me.hand, 'Mug', color, 'Glaze');
  const coffee = part(me.hand, 'Coffee');
  const drops = Array.from({ length: 7 }, () => part(root, 'Drop'));
  const gates = [-1, 0, 1, 2].map(() => part(root, 'Gate', color));
  return (p, t) => {
    const x = p.x * WIDE, lean = p.tilt * 0.75, step = Math.sin(t * 9), y = MUG[1] + step * 0.008;
    me.look(x, 1.62 + step * 0.012, 0, -0.2);
    me.hold([x + MUG[0], y, MUG[2]], [0, Math.cos(lean), -Math.sin(lean)], [x + 0.3, 1.12, -0.12]);
    coffee.position.set(0.096, 0.042, 0);
    coffee.rotation.x = lean * 0.45; // the coffee tries to stay level
    drops.forEach((d, i) => {
      const u = (t * 2.6 + i / 7) % 1, way = Math.sign(p.tilt), dip = Math.abs(lean);
      d.visible = Math.abs(p.tilt) > 0.23;
      d.position.set(x + MUG[0] - 0.096 + Math.sin(i * 2.3) * 0.025, y + 0.068 * Math.cos(dip) - 0.06 * Math.sin(dip) - u * u * 0.35, MUG[2] + way * (0.062 * Math.cos(dip) + 0.068 * Math.sin(dip) + 0.05 * u)); // over the low side of the rim
    });
    gates.forEach((g, i) => {
      g.visible = p.gate + i > 0;
      if (g.visible) g.position.set(lane(p.gate + i - 1) * WIDE, 0, -PACE * ((p.gate + i) * 2 - t));
    });
    pier.position.z = t * PACE % 6 - 12;
    return Math.abs(p.tilt) < 0.23 ? 'Level • keep it steady' : p.tilt > 0 ? 'Tilt forward ↓' : 'Tilt back ↑';
  };
}
