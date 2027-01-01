import { stage, part } from '../stage.js';
import { rules, house, travel } from './rules.js';
export const TITLE = 'Curling';
export const HOW = 'Tilt to aim, flick for power, then steer the stone as it slides.';
export const create = table => stage(table, rules, build, { focus: [0, 0, 0], reach: 4.5 });

const WIDE = 1.95, LONG = 3.22, START = 2.24, ICE = 0.02; // the same scale both ways, as the score measures it
function build(root, color, me) {
  part(root, 'Rink');
  const rings = part(root, 'House', color), stone = part(root, 'Stone', color);
  const marks = Array.from({ length: 7 }, () => part(root, 'Mark', color));
  me.root.visible = false; // the floor is out of an arm's reach from where the whole rink can be seen
  me.look(0, 1.9, 4.9, -0.34);
  return (p, t, [x, y]) => {
    const [a, b] = house(p.round), q = p.stone, u = q ? (t - q.at) / travel : 0, slide = u * (2 - u);
    rings.position.set(a * WIDE, 0, 0.5 - LONG * b);
    stone.position.set(q ? WIDE * (q.x * slide + q.curl) : 0, ICE, START - slide * (1.74 + LONG * (q?.power ?? 0)));
    stone.rotation.y = slide * Math.PI * 1.5;
    marks.forEach((d, i) => {
      d.visible = !q;
      const k = (i + 1) / 7;
      d.position.set(x * WIDE * k, ICE + 0.005, START - (1.74 + LONG * (0.5 + y * 0.36)) * k);
    });
    return q ? 'Tilt gently to curl' : 'Power goal ' + Math.round(100 * b) + '% • tilt up for more';
  };
}
