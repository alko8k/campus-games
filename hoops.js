import { newShootout, shoot, tick, hoopAt, FLIGHT } from './hoops-rules.js';
import { scenery, split, buddy, scoreboard, text, COLORS, INK, SKIN } from './draw.js';

export const TITLE = 'Basketball';
export const HOW = 'Tilt to aim, flick to shoot at the sliding hoop.';

const REACH = 230, RIM = 330, HAND = 750;
const clamp = v => Math.max(-1, Math.min(1, v));

export function create(table) {
  const { isCpu, say, hands } = table;
  const aimOf = s => clamp(hands[s][0] / 0.5);
  const history = [[], []], popups = [null, null];
  let g = null, clock = 0, warned = false, cpuAt = null, cpuError = 0;

  function swing(side, power, travel, now) {
    if (!g || (travel && Math.abs(travel[0]) > 0.75)) return;
    // Flicking disturbs the aim, so use where the hand pointed just before.
    const before = history[side].findLast(h => h.at <= now - 0.1);
    if (!shoot(g, side, before ? before.aim : aimOf(side), now)) return;
    table.sound(500 + power * 200, 0.25);
  }

  function computer(now) {
    const s = [0, 1].find(isCpu);
    if (s === undefined) return;
    cpuAt ??= now + 1.3 + Math.random() * 0.6;
    // One error per shot, so the hand holds still on it instead of jittering.
    const r = clamp(hoopAt(g, Math.max(now, cpuAt) + FLIGHT) + cpuError) * 0.5;
    table.aim(s, [r, 0.6, Math.sqrt(0.64 - r * r)]);
    if (now < cpuAt) return;
    shoot(g, s, aimOf(s), now);
    cpuAt = null;
    cpuError = (Math.random() - 0.5) * 0.6;
  }

  function hoop(x, hx, shot, p) {
    x.fillStyle = INK; x.fillRect(hx - 9, 260, 18, 360);
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(hx - 112, 180, 224, 156, 14); x.fill();
    x.strokeStyle = INK; x.lineWidth = 8; x.stroke();
    x.strokeStyle = '#c2342d'; x.strokeRect(hx - 46, 250, 92, 66);
    const swish = shot?.points && p < 1.5 ? Math.sin((p - 1) * Math.PI * 4) * 14 : 0;
    x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath();
    for (let i = 0; i <= 4; i++) {
      const top = hx - 56 + i * 28, low = hx - 32 + i * 16;
      x.moveTo(top, RIM); x.lineTo(low + swish, RIM + 78);
      if (i < 4) { x.moveTo(top, RIM); x.lineTo(low + 16 + swish, RIM + 78); x.moveTo(top + 28, RIM); x.lineTo(low + swish, RIM + 78); }
    }
    x.stroke();
  }

  const rim = (x, hx) => {
    x.strokeStyle = INK; x.lineWidth = 16; x.beginPath(); x.ellipse(hx, RIM, 60, 13, 0, 0, 7); x.stroke();
    x.strokeStyle = '#ff7a2f'; x.lineWidth = 9; x.stroke();
  };

  function ball(x, bx, by, scale, spin) {
    x.save(); x.translate(bx, by); x.scale(scale, scale); x.rotate(spin);
    x.fillStyle = '#e8792b'; x.beginPath(); x.arc(0, 0, 70, 0, 7); x.fill();
    x.strokeStyle = INK; x.lineWidth = 6; x.stroke();
    x.beginPath(); x.moveTo(-70, 0); x.lineTo(70, 0); x.moveTo(0, -70); x.lineTo(0, 70); x.stroke();
    for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 100, 0, 72, s < 0 ? -0.75 : Math.PI - 0.75, s < 0 ? 0.75 : Math.PI + 0.75); x.stroke(); }
    x.restore();
  }

  // The ball in the air, then dropping through the net or bouncing off.
  function flying(x, shot, hx, p, late) {
    const to = shot.aim * REACH;
    if (p <= 1) {
      return ball(x, to, HAND + (RIM - 20 - HAND) * p - Math.sin(p * Math.PI) * 280, 1 - 0.55 * p, p * 9);
    }
    if (late > 0.5) return;
    if (shot.points) return ball(x, hx, RIM - 20 + late * 340, 0.45, 9);
    const away = Math.sign(to - hx) || 1;
    ball(x, to + away * late * 320, RIM - 20 - late * 500 + late * late * 2000, 0.45, 9 + late * 8 * away);
  }

  function half(x, s, view, now) {
    scenery(x, view, { horizon: 470, deck: 620, trees: false, center: 0 });
    x.fillStyle = '#c9774a'; x.beginPath(); x.moveTo(-290, 620); x.lineTo(290, 620); x.lineTo(470, 900); x.lineTo(-470, 900); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke();
    x.beginPath(); x.ellipse(0, 690, 130, 36, 0, 0, 7); x.stroke();

    const hx = hoopAt(g, now) * REACH, shot = g.shots[s], age = shot ? now - shot.at : 9, p = age / FLIGHT;
    const aim = aimOf(s), held = aim * REACH, late = age - FLIGHT;
    hoop(x, hx, shot, p);
    buddy(x, { x: held - 120, y: 900, side: s, facing: 'back', scale: 0.62, now, hand: null });
    x.strokeStyle = COLORS[s]; x.lineWidth = 28; x.lineCap = 'round'; x.beginPath(); x.moveTo(held - 90, 735); x.lineTo(held - 6, HAND); x.stroke();
    x.fillStyle = SKIN[s]; x.beginPath(); x.arc(held, HAND, 18, 0, 7); x.fill();

    x.fillStyle = COLORS[s];
    for (let i = 1; i < 8; i++) {
      const q = i / 10;
      x.beginPath(); x.arc(held, HAND + (RIM - 20 - HAND) * q - Math.sin(q * Math.PI) * 280, 9 - q * 4, 0, 7); x.fill();
    }
    // Behind the rim on the way down, so the rim is drawn over a made ball.
    if (shot && p <= 1) rim(x, hx);
    if (shot && age < FLIGHT + 0.5) flying(x, shot, hx, p, late);
    if (!shot || p > 1) rim(x, hx);
    if (age > FLIGHT + 0.25) ball(x, held, HAND, 1, aim * 0.8);

    const pop = popups[s], old = pop ? now - pop.at : 9;
    if (old < 1.1) {
      const str = pop.points === 3 ? 'Swish! +3' : '+2', y = 460 - old * 60;
      x.font = "800 72px ui-rounded, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 12; x.strokeStyle = INK; x.lineJoin = "round";
      x.strokeText(str, 0, y); text(x, str, 0, y, 72, COLORS[s]);
    }
  }

  return {
    begin(now) {
      if (!g) g = newShootout(now);
      else g.shots = [null, null];
      clock = now; cpuAt = null;
      for (const s of [0, 1]) say(s, 'Shoot!', 'Tilt to aim, flick to shoot');
    },
    swing,
    update(now) {
      clock = now;
      for (const s of [0, 1]) {
        history[s].push({ at: now, aim: aimOf(s) });
        while (history[s][0].at < now - 0.5) history[s].shift();
      }
      computer(now);
      const e = tick(g, now);
      if (e?.type === 'shot') {
        const { side, points } = e;
        if (points) popups[side] = { points, at: now };
        say(side, points === 3 ? 'Swish! +3' : points ? 'Good! +2' : 'Miss', '', points ? 60 : 150);
        table.sound(points ? 500 + points * 120 : 180, 0.3, 0.2);
        if (points === 3) table.shake();
      } else if (e?.type === 'overtime') {
        warned = false;
        table.call('Overtime!');
      }
      if (!warned && !g.over && g.end - now <= 5 && g.end > now) { warned = true; table.call('5 seconds!'); }
    },
    result: () => (!g?.over ? null : { winner: g.winner, text: `${Math.max(...g.score)} to ${Math.min(...g.score)}` }),
    draw(x, now, view) {
      // Before the first begin there is no game yet, so show one standing still.
      const shown = g;
      g ??= newShootout(now);
      split(x, view, (s, v) => half(x, s, v, now));
      scoreboard(x, g.score, [table.nameOf(0), table.nameOf(1)], Math.max(0, Math.ceil(g.end - clock)));
      g = shown;
    },
  };
}
