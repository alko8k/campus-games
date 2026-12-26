import { newGame, step, flick, total, distance, ROUND, RECHARGE, REACH } from './geese-rules.js';
import { scenery, split, buddy, scoreboard, fir, text, INK, COLORS } from './draw.js';

export const TITLE = 'Goose chase';
export const HOW = 'Tilt to dodge the geese. Flick to shoo them away.';

const HOR = 300, FEET = 836, LANE = 245, NEAR = 9; // NEAR: distance at which things look half size
const TILT = 0.45; // hand lean that reaches the edge of the path

export function create(table) {
  const { hands, isCpu, nameOf, say } = table, g = newGame((Math.random() * 1e9) | 0);
  const waved = [-9, -9], plan = [new Map(), new Map()];
  let start = null;

  function swing(side, power, travel, now) {
    const t = now - start, e = flick(g, side, t);
    if (!e) return;
    waved[side] = t;
    if (e.type !== 'shoo') return table.sound(250, 0.15);
    say(side, 'Shoo!', '+2', 60);
    table.sound(760, 0.35, 0.12);
  }

  // Heads for coffee and steps round geese, but sometimes fails to notice one.
  function computer(side, now) {
    const p = g.players[side], notes = plan[side];
    const ahead = g.items.map((o, i) => ({ ...o, i })).filter(o => o.at > g.t && o.at < g.t + 1.1 && !p.gone.has(o.i));
    for (const o of ahead) if (!notes.has(o.i)) notes.set(o.i, Math.random());
    const seen = ahead.filter(o => notes.get(o.i) > 0.22);
    let to = seen.find(o => o.type === 'coffee')?.x ?? p.x * 0.8;
    const danger = seen.find(o => o.type === 'goose' && Math.abs(o.x - to) < 0.45);
    if (danger) to = danger.x + (danger.x > 0 ? -0.6 : 0.6);
    table.aim(side, [to * TILT, Math.sqrt(1 - (to * TILT) ** 2), 0]);
    if (seen.some(o => o.type === 'goose' && o.at - g.t < 0.5 && Math.abs(o.x - p.x) < REACH.x && notes.get(o.i) > 0.55)) swing(side, 0.5, null, now);
  }

  // Screen position and size of something at path position u, distance z ahead.
  const place = (u, z) => { const s = NEAR / (NEAR + z); return [u * LANE * s, HOR + (FEET - HOR) * s, s]; };

  function goose(x, now, i, honk) {
    const flap = Math.sin(now * 11 + i) * 0.22;
    x.lineCap = 'round';
    x.strokeStyle = '#e8862c'; x.lineWidth = 11;
    for (const f of [-24, 24]) { x.beginPath(); x.moveTo(f, -44); x.lineTo(f * 1.3, -4); x.stroke(); }
    x.strokeStyle = '#fff'; x.lineWidth = 5;
    for (const d of [-1, 1]) {
      x.save(); x.translate(d * 46, -82); x.scale(d, 1); x.rotate(-0.25 + flap);
      x.fillStyle = '#6e5340'; x.beginPath(); x.moveTo(0, -18); x.quadraticCurveTo(70, -62, 118, -40); x.lineTo(92, -18); x.lineTo(104, -6); x.lineTo(68, 2); x.lineTo(74, 16); x.lineTo(0, 22); x.closePath(); x.fill(); x.stroke();
      x.restore();
    }
    x.fillStyle = '#8b6a50'; x.beginPath(); x.ellipse(0, -72, 62, 46, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#e9dcc7'; x.beginPath(); x.ellipse(0, -55, 38, 26, 0, 0, 7); x.fill();
    x.fillStyle = '#17171c'; x.beginPath(); x.roundRect(-17, -178, 34, 100, 17); x.fill();
    x.beginPath(); x.ellipse(0, -180, 38, 34, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-36, -176); x.quadraticCurveTo(0, -132, 36, -176); x.quadraticCurveTo(0, -156, -36, -176); x.fill();
    for (const e of [-15, 15]) { x.beginPath(); x.arc(e, -190, 8, 0, 7); x.fill(); }
    x.fillStyle = INK; for (const e of [-13, 13]) { x.beginPath(); x.arc(e, -189, 4, 0, 7); x.fill(); }
    x.strokeStyle = INK; x.lineWidth = 6; for (const d of [-1, 1]) { x.beginPath(); x.moveTo(d * 27, -205); x.lineTo(d * 6, -197); x.stroke(); }
    x.fillStyle = '#e8862c'; x.beginPath(); x.moveTo(-17, -172); x.lineTo(17, -172); x.lineTo(0, -146 + Math.abs(flap) * 30); x.closePath(); x.fill();
    if (honk) text(x, 'Honk!', 70, -236, 46);
  }

  function item(x, o, now, i) {
    if (o.type === 'goose') return goose(x, now, i, o.at > g.t && o.at - g.t < 1.4 && (now * 2 + i) % 2 < 1.2);
    if (o.type === 'puddle') {
      x.fillStyle = '#4aa8d8'; x.strokeStyle = '#fff'; x.lineWidth = 6;
      x.beginPath(); x.ellipse(0, 0, 82, 26, 0, 0, 7); x.fill(); x.stroke();
      x.beginPath(); x.ellipse(-14, -2, 32, 9, 0, 3.4, 5.6); x.stroke();
      return;
    }
    x.translate(0, Math.sin(now * 5 + i) * 8 - 20);
    x.strokeStyle = INK; x.lineWidth = 5;
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-34, -92); x.lineTo(34, -92); x.lineTo(25, 0); x.lineTo(-25, 0); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#8a5a34'; x.fillRect(-29, -62, 58, 30);
    x.fillStyle = INK; x.beginPath(); x.roundRect(-41, -108, 82, 18, 8); x.fill();
    text(x, '+1', 0, -135, 42);
  }

  function heart(x, cx, cy, full) {
    x.fillStyle = full ? '#e8394f' : 'rgb(16 36 62 / .35)';
    x.beginPath(); x.moveTo(cx, cy + 20);
    x.bezierCurveTo(cx - 40, cy - 6, cx - 20, cy - 34, cx, cy - 12);
    x.bezierCurveTo(cx + 20, cy - 34, cx + 40, cy - 6, cx, cy + 20);
    x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
  }

  function half(x, view, side, now) {
    const p = g.players[side], t = g.t, run = distance(t);
    scenery(x, view, { horizon: HOR, deck: null, center: 0 });
    x.fillStyle = '#4f8f5b'; x.fillRect(view.L, HOR, view.R - view.L, view.B - HOR);
    const edge = 1.25, [far, fy] = place(edge, 200), [near, ny] = place(edge, -3);
    x.fillStyle = '#d9c3a0'; x.beginPath(); x.moveTo(-far, fy); x.lineTo(far, fy); x.lineTo(near, ny); x.lineTo(-near, ny); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke();
    for (let k = 11; k >= 0; k--) {
      const z = k * 6 - (run % 6), [w, y, s] = place(edge, z), [, y2] = place(0, z + 1);
      x.fillStyle = '#c4ab85'; x.fillRect(-w, y2, w * 2, y - y2);
      for (const d of [-1, 1]) fir(x, d * (w + 130 * s), y, 1.3 * s);
    }

    const seen = g.items.map((o, i) => ({ o, i, z: distance(o.at) - run })).filter(v => v.z < 60 && v.z > -5).reverse();
    const draw = ({ o, i, z }) => {
      const gone = p.gone.get(i);
      if (gone && gone.how !== 'shoo' && gone.how !== 'puddle') return;
      let [px, py, s] = place(o.x, z);
      if (gone?.how === 'shoo') {
        const a = t - gone.t;
        if (a > 0.8) return;
        [px, py, s] = place(o.x, distance(o.at) - distance(gone.t));
        px += (o.x < p.x ? -1 : 1) * a * 600; py -= a * 650;
      }
      x.save(); x.translate(px, py); x.scale(s, s); item(x, o, now, i); x.restore();
    };
    seen.filter(v => v.z >= 0 || v.o.type === 'puddle').forEach(draw);

    const [right] = hands[side], wave = Math.sin(Math.min(1, Math.max(0, (t - waved[side]) / 0.35)) * Math.PI);
    if (t >= p.safe || Math.floor(now * 10) % 2) buddy(x, {
      x: p.x * LANE, y: FEET, side, facing: 'back', scale: 0.55, now: now * 3, lean: right * 0.35,
      hand: [92 + wave * 50, -235 - wave * 170], other: [-80, -200 + Math.sin(now * 12) * 30],
      hold(c) {
        c.rotate(right * 1.6 + Math.sin(wave * 6) * 0.9);
        c.fillStyle = '#7b4bb3'; c.beginPath(); c.roundRect(-40, -108, 80, 108, 8); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 7; c.stroke();
        c.fillStyle = '#fff'; c.fillRect(-24, -88, 48, 14);
      },
    });
    if (t < p.slow) text(x, 'Splash! Slow feet', p.x * LANE, FEET - 310, 34);
    seen.filter(v => v.z < 0 && v.o.type !== 'puddle').forEach(draw);

    for (let i = 0; i < 3; i++) heart(x, (i - 1) * 62, 166, i < p.hearts);
    const full = Math.min(1, 1 - (p.ready - t) / RECHARGE);
    x.fillStyle = INK; x.beginPath(); x.roundRect(-160, 848, 320, 46, 23); x.fill();
    x.fillStyle = full < 1 ? '#6d7f99' : COLORS[side]; x.beginPath(); x.roundRect(-154, 854, 34 + 274 * full, 34, 17); x.fill();
    text(x, full < 1 ? 'Recharging' : 'Flick to shoo', 0, 872, 26, full < 1 ? '#fff' : INK);
  }

  return {
    begin(now) {
      if (start === null) start = now;
      else for (const p of g.players) p.safe = now - start + 1.2;
      table.call('Run! Angry geese!');
      for (const s of [0, 1]) say(s, 'Run!', 'Tilt to dodge, flick to shoo');
    },
    swing,
    update(now) {
      const t = now - start, late = g.t >= ROUND;
      for (const s of [0, 1]) if (isCpu(s)) computer(s, now);
      for (const e of step(g, t, [0, 1].map(s => hands[s][0] / TILT))) {
        if (e.type === 'goose') { say(e.side, 'Honk!', `Hearts left: ${g.players[e.side].hearts}`, 200); table.sound(180, 0.4, 0.25); table.shake(); }
        else if (e.type === 'coffee') { say(e.side, 'Coffee! +1', '', 30); table.sound(900, 0.3); }
        else if (e.type === 'puddle') table.sound(300, 0.2);
        else for (const s of [0, 1]) say(s, s === e.side ? 'You win!' : 'So close', `${total(g.players[s])} to ${total(g.players[1 - s])}`, s === e.side ? 60 : 150);
      }
      if (!late && t >= ROUND && g.winner === null) table.call('Tie! Next point wins');
    },
    result() {
      if (g.winner === null) return null;
      const [w, l] = [g.players[g.winner], g.players[1 - g.winner]];
      return { winner: g.winner, text: l.hearts ? `${total(w)} to ${total(l)}, hearts count 3` : `${nameOf(1 - g.winner)} ran out of hearts` };
    },
    draw(x, now, view) {
      split(x, view, (side, v) => half(x, v, side, now));
      scoreboard(x, g.players.map(p => p.points), [nameOf(0), nameOf(1)], g.t < ROUND ? Math.ceil(ROUND - g.t) : 'Tie');
    },
  };
}
