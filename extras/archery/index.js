import { THREE } from '../../world.js';
import { stage, part, mix } from '../stage.js';
import { rules, target, wind, flight } from './rules.js';
export const TITLE = 'Archery';
export const HOW = 'Lead the target, aim against the wind and flick to loose an arrow.';
export const create = table => stage(table, rules, build, { focus: [0, 1, 0], reach: 4 });

const WIDE = 1.32, EYE = [0, 1.62, 3.6], FAR = -2.3, AHEAD = new THREE.Vector3(0, 0, -1);
function build(root, color, me) {
  const board = part(root, 'Target', color), sight = part(root, 'Sight'), arrow = part(root, 'Arrow', color), way = new THREE.Vector3();
  part(me.hand, 'Bow', color);
  me.look(...EYE);
  let last = null;
  const point = (x, y) => [x * WIDE, EYE[1] + y * WIDE, FAR];
  function fly(from, to) {
    arrow.position.set(...from);
    arrow.quaternion.setFromUnitVectors(AHEAD, way.set(...to).sub(arrow.position).normalize());
  }
  return (p, t, [x, y]) => {
    const [a, b] = target(t), q = p.shot, kick = Math.max(0, 1 - (t - (last?.at ?? -9)) / 0.3);
    board.position.set(...point(a, b));
    sight.position.set(...mix(EYE, point(x, y), 0.95));
    const hand = [0.15 + x * 0.05, 1.43 + y * 0.05, EYE[2] - 0.55];
    me.hold(hand, [0.3 + kick * 0.1, 1, kick * 0.25], [0.36, 1.2, EYE[2] - 0.1]);
    const start = mix([hand[0], hand[1] + 0.07, hand[2]], point(x, y), 0.07);
    if (q) {
      if (last !== q) Object.assign(last = q, { from: start });
      const at = u => { const [c, d, e] = mix(q.from, point(q.x + q.drift * u, q.y), u); return [c, d + 0.5 * u * (1 - u), e]; }, u = (t - q.at) / flight;
      fly(at(u), at(u + 0.05));
    } else if (last && t < p.next) { // it stays in the straw until the next one is ready
      const [c, d] = target(last.at + flight), off = [last.x + last.drift - c, last.y - d];
      arrow.visible = Math.hypot(...off) < 0.45;
      const stuck = point(a + off[0], b + off[1]);
      return fly([stuck[0], stuck[1], FAR - 0.06], [stuck[0], stuck[1] - 0.1, FAR - 1]), caption(p, t);
    } else fly(start, point(x, y));
    arrow.visible = true;
    return caption(p, t);
  };
}
function caption(p, t) {
  const w = wind(t);
  return 'Wind ' + (w < 0 ? '← ' : '→ ') + Math.round(Math.abs(w) * 100) + ' • ' + (t < p.next ? 'Reloading' : 'Flick to fire');
}
