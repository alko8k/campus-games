import { stage, part } from '../stage.js';
import { rules, glide } from './rules.js';
export const TITLE = 'Book stack';
export const HOW = 'Tilt to nudge the moving book, then flick to drop it onto your stack.';
export const create = table => stage(table, rules, build, { reach: 1.6 });

const WIDE = 0.26 / 0.82, THICK = 0.04, TOP = 0.77, HIGH = 1.17; // a book tips when 0.41 of a full tilt off, half its width
function build(root, color, me) {
  part(root, 'Desk');
  const books = Array.from({ length: 8 }, (_, i) => part(root, 'Book', [color, '#d8d5cc', '#3c464e', '#8f989d'][i % 4], 'FabricCover'));
  me.look(0, 1.54, 0.86, -0.43, 60);
  return (p, t, [x]) => {
    const n = p.pile.length, hand = glide(p, t, x) * WIDE, sway = 0.05 * Math.sin(4 * t), ready = t >= p.reset;
    const off = p.drop ? Math.min(1, (t - p.drop.at) / 0.2) : ready ? Math.max(0, 1 - (t - p.reset) / 0.15) : 1; // lets go and pulls back, to show the stack
    me.grip(ready && !p.drop);
    const grab = (p.drop ? p.drop.x * WIDE : hand) + 0.12 + off * 0.25;
    me.hold([grab, HIGH - off * 0.2, off * 0.2], [0, 0.1, 1], [grab * 0.7 + 0.24, 0.92, 0.5 + off * 0.2]);
    books.forEach((g, i) => {
      g.visible = i < n || (i === n && ready);
      const fall = i < n ? 1 : p.drop ? Math.min(1, (t - p.drop.at) / 0.32) : 0, rest = TOP + (i + 0.5) * THICK;
      g.position.set((p.pile[i] ?? p.drop?.x ?? hand / WIDE) * WIDE, HIGH + (rest - HIGH) * fall ** 2, 0);
      g.rotation.z = (1 - fall) * sway;
    });
    return n + ' of 8 • flick to drop';
  };
}
