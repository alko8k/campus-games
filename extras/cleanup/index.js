import { stage, part, mix } from '../stage.js';
import { rules, names, item, bin } from './rules.js';
export const TITLE = 'Dorm cleanup';
export const HOW = 'Tilt to match each item to a bin and flick to toss it. Five in a row earns a bonus.';
export const create = table => stage(table, rules, build, { focus: [0, 0.3, 0], reach: 3 });

const THINGS = ['Tee', 'Book', 'Bottle'], BINS = ['Hamper', 'Crate', 'Bin'], APART = 0.78, BACK = -0.75;
const thing = (root, i) => part(root, THINGS[i], i === 1 && '#8c5a4a', 'FabricCover');
function build(root, color, me) {
  const ring = part(root, 'Ring', color);
  BINS.forEach((name, i) => {
    part(root, name).position.set((i - 1) * APART, 0, BACK);
    // What is already inside tells you what goes in.
    for (let k = 0; k < 3; k++) {
      const o = thing(root, i), x = (i - 1) * APART + (k - 1) * 0.1;
      if (i === 0) { o.position.set(x * 1.06 + 0.05, 0.5 + k * 0.012, BACK + 0.13 - k * 0.11); o.rotation.set(1.45, 0, k * 2.3 + 0.4); o.scale.setScalar(0.5); }
      if (i === 1) { o.position.set(x, 0.47 + k * 0.02, BACK); o.rotation.set(0.15, 0, Math.PI / 2 - 0.06 * k); }
      if (i === 2) { o.position.set(x, 0.52, BACK + (k % 2) * 0.08); o.rotation.set(0.25, 0, 0.16 * (1 - k)); }
    }
  });
  const held = THINGS.map((_, i) => thing(root, i));
  held[0].scale.setScalar(0.62);
  const loose = Array.from({ length: 9 }, (_, i) => {
    const o = thing(root, i % 3);
    o.position.set((i % 2 ? 1 : -1) * (1.42 + i * 2 % 3 * 0.12), [0.05, 0.021, 0.037][i % 3], -1.5 + (i >> 1) * 0.5);
    o.rotation.set(i % 3 === 1 ? 0 : Math.PI / 2, i % 3 === 1 ? i : 0, i % 3 === 1 ? 0 : i * 2);
    return o;
  });
  me.look(0, 1.62, 1.75, -0.3);
  return (p, t, [x]) => {
    const choice = p.shot?.bin ?? bin(x), u = p.shot ? (t - p.shot.at) / 0.48 : 0, i = item(p), ready = t >= p.next;
    ring.position.set((choice - 1) * APART, 0, BACK);
    const hand = [0.28 + x * 0.14, 1.17 + Math.sin(Math.min(1, u * 2) * Math.PI) * 0.16, 1.0 - Math.sin(Math.min(1, u * 2) * Math.PI) * 0.1];
    me.grip(ready && !p.shot);
    me.hold(hand, [x * 0.2, 1, 0.1 + u * 0.6], [0.46, 1.0, 1.42]);
    held.forEach((g, k) => {
      g.visible = k === i && (ready || !!p.shot);
      const [a, b, c] = mix(hand, [(choice - 1) * APART, 0.45, BACK], u);
      g.position.set(a, b + 2.2 * u * (1 - u), c);
      g.rotation.set(-0.15 - Math.PI * 2 * u, 0, (i === 1 ? Math.PI / 2 : 0) - 0.15 * x);
      if (i === 1) g.position.x -= 0.09 * (1 - u); // held by the spine
    });
    loose.forEach((g, k) => { g.visible = k >= p.n % 9; });
    return names[i] + ' → ' + names[choice] + ' • streak ' + p.streak;
  };
}
