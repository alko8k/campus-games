import { stage, part, group } from '../stage.js';
import { rules, lanes, slot } from './rules.js';
export const TITLE = 'Goose defense';
export const HOW = 'Tilt to guard a lane and flick to shoo the geese. Giants take two hits.';
export const create = table => stage(table, rules, build, { focus: [0, 0, 0], reach: 4.5 });

const WIDE = 1.1, END = 1.25; // lanes are 0.8 m apart; the geese reach lunch at z = END
function build(root, color, me) {
  const birds = lanes.map(a => {
    const g = group(root), flap = [1, -1].map(s => { const w = part(g, s > 0 ? 'WingL' : 'WingR'); w.position.set(s * 0.1, 0.41, 0.06); return w; });
    g.position.x = a * WIDE;
    part(g, 'Goose');
    const lunch = part(root, 'Lunch');
    lunch.position.set(a * WIDE, 0.008, 1.62);
    lunch.rotation.y = a;
    return { g, flap, was: null, left: -9 };
  });
  part(root, 'Cloth').position.z = 1.62;
  part(me.hand, 'Broom', color);
  me.look(0, 1.62, 3.7, -0.35);
  let at = 0;
  return (p, t, [x]) => {
    at += (lanes[slot(x)] - at) * 0.3;
    const push = Math.sin(Math.max(0, (p.next - t) / 0.32) * Math.PI), hand = [0.16 + at * 0.55, 0.86 + push * 0.04, 2.62 - push * 0.16];
    const foot = [at * WIDE, 0.03 + push * 0.22, 1.1 - push * 0.35], dir = [foot[0] - hand[0], foot[1] - hand[1], hand[2] - foot[2]];
    me.hold(hand, dir, [0.3 + at * 0.4, 0.84, 3.06]);
    birds.forEach((bird, i) => {
      const b = p.birds[i], { g, flap, was } = bird;
      if (!b && was && t < was.arrival) bird.left = t; // shooed, so it flies off
      bird.was = b;
      const away = t - bird.left;
      g.visible = !!b || away < 0.7;
      if (b) g.position.z = bird.z = END - 5.4 * (b.arrival - t) / b.duration;
      else g.position.z = bird.z - away * 5;
      g.position.y = b ? Math.abs(Math.sin(11 * t + i)) * 0.03 : away * 2.4;
      g.rotation.set(b?.hp === 1 && b.big ? 0.25 : 0, b ? 0 : Math.PI, b ? Math.sin(11 * t + i) * 0.07 : 0);
      if (b) g.scale.setScalar(b.big ? 1.5 : 1.08);
      flap.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * (0.65 + 0.4 * Math.sin((b ? 13 : 24) * t)); });
    });
    return 'Wave ' + Math.min(5, 1 + Math.floor(t / 10)) + ' • guard your lunch';
  };
}
