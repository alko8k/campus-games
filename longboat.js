import { newRace, start, stroke, tick, GOAL, LIMIT, LAG } from './longboat-rules.js';
import { scenery, text, fir, COLORS, INK, SKIN, HAIR } from './draw.js';

export const TITLE = 'Longboat race';
export const HOW = 'Flick on every drum beat to paddle. First boat to the buoys wins.';
export const PRESS = true;

const LANES = [500, 735], PX = 40, MID = 760, HALF = 250;
const WORDS = { perfect: 'Perfect', good: 'Good', off: 'Off beat' };

export function create(table) {
  const { isCpu, nameOf, hands, say } = table, g = newRace();
  const paddled = [-9, -9], splashed = [-9, -9], rated = [null, null], said = [null, null], plan = [null, null];
  let drummed = 0;

  function paddle(s, now, lag) {
    const r = stroke(g, s, now, lag);
    if (!r) return;
    paddled[s] = now;
    if (r === 'off') splashed[s] = now;
    rated[s] = { r, now };
    const buzz = r === 'perfect' && !isCpu(s) ? 40 : 0;
    if (r !== said[s] || buzz) say(s, WORDS[r], r === 'off' ? 'Stroke on the drum' : 'Keep the rhythm', buzz);
    said[s] = r;
  }

  // The computer aims at each beat with a random error, mostly inside the good window.
  function computer(s, now) {
    if (plan[s] === null) {
      const beat = g.beats.find((t, i) => i > g.boats[s].used && t > now + 0.15);
      if (beat) plan[s] = beat + (Math.random() + Math.random() - 1) * 0.28;
    }
    const due = plan[s] !== null && now >= plan[s];
    const wait = plan[s] === null ? 1 : Math.max(0, 1 - (plan[s] - now) * 3);
    table.aim(s, [0, 1 - wait * 0.5, wait * 0.8]);
    if (due) { plan[s] = null; paddle(s, now, 0); }
  }

  function boat(x, s, cx, y, now) {
    const since = now - paddled[s], sweep = since < 0.4 ? Math.sin(since / 0.4 * Math.PI) : 0;
    // The paddles tip with the player's real hand.
    const [right, up, ahead] = hands[s], tilt = Math.max(-1, Math.min(1, Math.atan2(ahead + right, up + 0.6)));
    const bob = Math.sin(now * 2.5 + s * 2) * 4;
    x.save();
    x.translate(cx, y + bob);
    for (let i = 0; i < 4; i++) {
      const px = -150 + i * 95, lean = sweep * 14;
      x.fillStyle = COLORS[s]; x.strokeStyle = INK; x.lineWidth = 4;
      x.beginPath(); x.roundRect(px - 27 + lean, -62, 54, 70, 24); x.fill(); x.stroke();
      x.fillStyle = SKIN[(s + i) % 2]; x.beginPath(); x.arc(px + lean, -86, 27, 0, 7); x.fill();
      x.fillStyle = HAIR[(s + i) % 2]; x.beginPath(); x.arc(px + lean, -90, 29, Math.PI, Math.PI * 1.95); x.fill();
      x.fillStyle = INK; x.beginPath(); x.arc(px + lean + 14, -86, 4, 0, 7); x.fill();
    }
    // Hull: dark cedar with a raised bow and stern, and the team stripe.
    x.fillStyle = '#6e4228'; x.strokeStyle = INK; x.lineWidth = 6; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(-HALF - 20, -55); x.quadraticCurveTo(-HALF + 30, -8, -HALF + 80, -12); x.lineTo(HALF - 80, -12);
    x.quadraticCurveTo(HALF - 20, -10, HALF + 30, -72); x.quadraticCurveTo(HALF - 10, 46, HALF - 100, 46); x.lineTo(-HALF + 90, 46);
    x.quadraticCurveTo(-HALF + 10, 40, -HALF - 20, -55); x.fill(); x.stroke();
    x.fillStyle = COLORS[s]; x.fillRect(-HALF + 50, 6, HALF * 2 - 105, 14);
    for (let i = 0; i < 4; i++) {
      const px = -128 + i * 95;
      x.save();
      x.translate(px, -38);
      // Positive angles put the blade behind: a stroke sweeps it from front to back.
      x.rotate(-tilt * 0.7 * (1 - sweep) + (since < 0.4 ? sweep * (since / 0.2 - 1) * 0.9 : 0));
      x.fillStyle = '#c99a5b'; x.strokeStyle = INK; x.lineWidth = 3;
      x.beginPath(); x.roundRect(-5, -22, 10, 90, 5); x.fill(); x.stroke();
      x.beginPath(); x.ellipse(0, 82, 15, 30, 0, 0, 7); x.fill(); x.stroke();
      x.fillStyle = SKIN[(s + i) % 2]; x.beginPath(); x.arc(0, 0, 12, 0, 7); x.fill();
      x.restore();
    }
    x.restore();
    // Wake, and a splash after an off-beat stroke.
    x.fillStyle = 'rgb(255 255 255 / .6)';
    const v = g.boats[s].v;
    for (let i = 0; i < 4; i++) if (v > 0.3) x.fillRect(cx - HALF - 30 - i * 38 - Math.min(v, 5) * 6, y + 30 + (i % 2) * 10, 26, 6);
    const sp = now - splashed[s];
    if (sp < 0.6) for (let i = 0; i < 10; i++) {
      x.beginPath(); x.arc(cx - 160 + i * 36, y + 40 - Math.sin(sp / 0.6 * Math.PI) * (40 + (i * 37) % 50), 9 - sp * 10, 0, 7); x.fill();
    }
  }

  function beatRing(x, s, y, now) {
    const i = g.beats.findIndex(t => t > now), next = i < 0 ? now + 1 : g.beats[i];
    const prev = i > 0 ? g.beats[i - 1] : next - 1;
    const left = (next - now) / (next - prev), hit = i > 0 && now - prev < 0.12;
    x.fillStyle = hit ? '#fff' : INK; x.beginPath(); x.arc(140, y, 40, 0, 7); x.fill();
    x.fillStyle = COLORS[s]; x.beginPath(); x.arc(140, y, 24, 0, 7); x.fill();
    x.strokeStyle = left < 0.15 ? '#fff' : 'rgb(255 255 255 / .7)'; x.lineWidth = left < 0.15 ? 12 : 7;
    x.beginPath(); x.arc(140, y, 40 + Math.min(1, left) * 62, 0, 7); x.stroke();
    const r = rated[s];
    if (r && now - r.now < 0.6) {
      x.strokeStyle = INK; x.lineWidth = 8; x.lineJoin = 'round';
      text(x, '', 0, 0, 44); // sets the font for the outline
      x.strokeText(WORDS[r.r], 140, y + 82);
      text(x, WORDS[r.r], 140, y + 82, 44, r.r === 'off' ? '#fff' : COLORS[s]);
    }
  }

  function progress(x) {
    x.fillStyle = INK; x.beginPath(); x.roundRect(300, 30, 1000, 112, 24); x.fill();
    for (const s of [0, 1]) {
      const y = 60 + s * 52, p = Math.min(1, g.boats[s].d / GOAL);
      text(x, nameOf(s), 480, y, 32, '#fff', 'right', 160);
      x.fillStyle = 'rgb(255 255 255 / .2)'; x.beginPath(); x.roundRect(500, y - 9, 680, 18, 9); x.fill();
      x.fillStyle = COLORS[s]; x.beginPath(); x.roundRect(500, y - 9, Math.max(18, 680 * p), 18, 9); x.fill();
      x.beginPath(); x.arc(500 + 680 * p, y, 18, 0, 7); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
    }
    x.fillStyle = '#ff9d2e'; for (let y = 48; y <= 124; y += 25) { x.beginPath(); x.arc(1215, y, 10, 0, 7); x.fill(); }
    text(x, Math.ceil(Math.max(0, LIMIT - g.elapsed)), 1262, 86, 34);
  }

  return {
    begin(now) {
      start(g, now);
      plan.fill(null); paddled.fill(-9); splashed.fill(-9); rated.fill(null);
      drummed = 0;
      table.call('Paddle on the drum');
    },
    swing(s, power, travel, now, lag) { paddle(s, now, lag ?? LAG); },
    update(now) {
      for (const s of [0, 1]) if (isCpu(s)) computer(s, now);
      for (; g.beats[drummed] <= now; drummed++) table.sound(110, 0.35, 0.09);
      if (!tick(g, now)) return;
      table.call(`${nameOf(g.winner)} wins!`);
      table.sound(520, 0.3, 0.4);
      table.shake();
    },
    result() {
      if (g.winner === null) return null;
      const gap = Math.abs(g.boats[0].d - g.boats[1].d);
      return { winner: g.winner, text: `Won by ${gap < 0.1 ? 'a nose' : `${gap.toFixed(1)} metres`}` };
    },
    draw(x, now, view) {
      scenery(x, view, { horizon: 330, deck: null });
      const { L, R } = view, cam = (g.boats[0].d + g.boats[1].d) / 2;
      // Far shore and waves scroll past as the boats move.
      const wrap = (v, span) => ((v % span) + span) % span;
      for (let i = 0; i < 3; i++) {
        const ix = L - 200 + wrap(i * 800 - cam * 8, R - L + 500);
        x.fillStyle = '#2f6b57'; x.beginPath(); x.ellipse(ix, 345, 150, 22, 0, 0, 7); x.fill();
        for (const [dx, s] of [[-70, 0.45], [0, 0.65], [65, 0.5]]) fir(x, ix + dx, 340, s);
      }
      x.fillStyle = 'rgb(255 255 255 / .28)';
      for (let i = 0; i < 36; i++) {
        const y = 390 + (i % 9) * 60, wx = L - 100 + wrap(i * 377 - cam * (14 + (y - 390) * 0.06), R - L + 200);
        x.fillRect(wx, y, 60, 5);
      }
      for (let i = 0; i < 16; i++) {
        const bx = L + wrap(i * 160 - cam * PX, Math.ceil((R - L) / 160) * 160);
        if (bx < R) { x.fillStyle = i % 2 ? '#fff' : '#ff9d2e'; x.beginPath(); x.arc(bx, 620, 8, 0, 7); x.fill(); }
      }
      const finish = MID + HALF + (GOAL - cam) * PX;
      if (finish < R + 40) for (let y = 390; y < 860; y += 58) {
        x.fillStyle = '#ff9d2e'; x.beginPath(); x.arc(finish, y + Math.sin(now * 3 + y) * 3, 22, 0, 7); x.fill();
        x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke();
      }
      for (const s of [0, 1]) {
        const cx = Math.max(540, Math.min(1270, MID + (g.boats[s].d - cam) * PX));
        boat(x, s, cx, LANES[s], now);
      }
      if (g.winner === null) for (const s of [0, 1]) beatRing(x, s, LANES[s], now);
      progress(x);
    },
  };
}
