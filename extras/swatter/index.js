import { stage, part, mix } from '../stage.js';
import { rules, fly } from './rules.js';
export const TITLE = 'Fly swatter';
export const HOW = 'Point at a fly and flick to swat it. Gold flies score triple.';
export const create = table => stage(table, rules, build, { focus: [0, 1.3, 0], reach: 1.6 });

const WIDE = 0.3, EYE = [0, 1.6, 0.95];
function build(root, color, me) {
  const flies = [0, 1, 2].map(i => {
    const g = part(root, 'Fly', i === 2 ? '#c79a3e' : '#23292e', 'Shell');
    return { g, wings: [1, -1].map(s => { const w = part(g, 'Wing'); w.position.set(s * 0.006, 0.01, 0.012); w.scale.x = s; return w; }) };
  });
  part(me.hand, 'Swatter', color, 'Plastic');
  me.look(...EYE);
  return (p, t, [x, y]) => {
    flies.forEach(({ g, wings }, i) => {
      const [a, b] = fly(i, t), [c, d] = fly(i, t + 0.02);
      g.visible = t >= p.gone[i];
      g.position.set(a * WIDE, EYE[1] + b * WIDE, 0);
      g.rotation.set(-0.25, 0, 0.5 * Math.max(-1, Math.min(1, (a - c) * 30)) + 0.1 * Math.sin(9 * t + i));
      wings.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * (0.75 + 0.45 * Math.cos(70 * t)); });
    });
    // The net lies on the line from the eye to the aim, and snaps forward onto the flies' plane in a swat.
    const slap = Math.max(0, (p.next - t) / 0.4), hit = slap > 0.75 ? (1 - slap) * 4 : slap / 0.75, [u, f] = [0.78 - hit * 0.1, 0.35 + hit * 0.25];
    const head = mix(EYE, [x * WIDE, EYE[1] + y * WIDE, 0], 0.86 + hit * 0.13), r = -0.5, size = Math.hypot(r, u, f) / 0.42;
    const hand = [head[0] - r / size, head[1] - u / size, head[2] + f / size];
    me.hold(hand, [r, u, f], [hand[0] * 0.5 + 0.26, EYE[1] - 0.58 + y * 0.1, 0.8]);
    return slap ? 'Recovering…' : 'Aim and flick • gold +3';
  };
}
