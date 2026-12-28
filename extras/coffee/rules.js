import { clamp } from '../duel.js';
export const lane = n => [-0.7, 0.45, 0, 0.75, -0.35, 0.6, -0.6][n % 7];
export const sway = t => 0.5 * Math.sin(2.4*t) + 0.18 * Math.sin(5*t);
export const rules = {
  duration: 42,
  hint: 'Steer through gates and tilt back or forward to level the cup.',
  player: () => ({ score: 0, gate: 0, x: 0, spill: 0, tilt: 0 }),
  cpu(p, t, skill) {
    return [lane(p.gate) + 0.38 * Math.sin(4*t) / skill, -sway(t) + 0.42 * Math.sin(3*t) / skill];
  },
  step(p, t, dt, [x,y]) {
    p.x += (x - p.x) * (1 - Math.exp(-7*dt));
    p.tilt = clamp(y + sway(t));
    p.spill += Math.max(0, Math.abs(p.tilt) - 0.23) * dt;
    if (t < (p.gate+1)*2) return;
    const through = Math.abs(p.x - lane(p.gate++)) < 0.36;
    const bonus = p.spill < 0.2;
    p.spill = 0;
    if (!through) return 'Missed gate';
    p.score += bonus ? 3 : 1;
    return bonus ? 'Full cup +3' : 'Spill +1';
  },
};
