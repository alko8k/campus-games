import { newGame, roll, score, knock, PINS, FRAMES } from './bowling-rules.js';
import { scenery, buddy, scoreboard, text, COLORS, INK } from './draw.js';

export const TITLE = 'Bowling';
export const HOW = 'Tilt to aim, flick to bowl. Three frames each.';

// Depth d runs from 0 at the bowler to 1 at the front pin.
const size = (d) => 1 / (1 + d * 2.2);
const at = (u, d) => [800 + u * 660 * size(d), 290 + 570 * size(d)];
const clamp = (v) => Math.max(-1, Math.min(1, v));

export function create(table) {
  const { isCpu, nameOf, say, hands } = table, g = newGame();
  // phase: aim, roll, settle, over
  let phase = 'aim', since = 0, ball = null, shown = [...g.standing], down = [], plan = 0, side = 0;

  function turn(now) {
    phase = 'aim'; since = now; ball = null; down = [];
    side = g.turn; shown = [...g.standing];
    const first = PINS.find((_, i) => shown[i]);
    plan = first.x + (Math.random() - Math.random()) * 0.4;
    say(side, 'Your turn', 'Tilt to aim, flick to bowl');
    say(1 - side, 'Wait', `${nameOf(side)}'s turn`);
  }

  const aimX = () => clamp(hands[side][0] * 1.6);

  function throwBall(s, power, travel, now, x0 = aimX()) {
    if (phase !== 'aim' || s !== side || (travel && Math.abs(travel[0]) > 0.85)) return;
    ball = { x0, curve: travel ? travel[0] * 0.4 : 0, t0: now, T: 1.7 - power * 0.9 };
    phase = 'roll';
    table.sound(150 + power * 100, 0.3, 0.3);
  }

  function land(now) {
    const x = ball.x0 + ball.curve;
    down = Math.abs(x) > 1 ? [] : knock(shown, x, Math.random);
    const e = roll(g, down);
    phase = 'settle'; since = now;
    const word = e.type === 'strike' ? 'Strike!' : e.type === 'spare' ? 'Spare!' : `${e.count} ${e.count === 1 ? 'pin' : 'pins'}`;
    table.call(word);
    say(side, word, `Score ${score(g, side)}`, e.count === 10 ? 80 : 30);
    if (e.count) table.sound(300 + e.count * 40, 0.4, 0.2);
    if (e.count > 6) table.shake();
  }

  function ballAt(now) {
    if (!ball) return [aimX(), 0];
    const d = Math.min(1.25, (now - ball.t0) / ball.T);
    return [ball.x0 + ball.curve * d * d, d];
  }

  function pin(x, i, now) {
    const p = PINS[i], d = 1 + p.row * 0.07, [px, py] = at(p.x, d), k = size(d) * 3.2;
    const hit = down.includes(i) && phase !== 'aim', t = hit ? Math.min(1, Math.max(0, (now - since - p.row * 0.06) / 0.4)) : 0;
    x.save();
    x.translate(px + t * p.x * 180, py - Math.sin(t * Math.PI) * 40);
    x.fillStyle = 'rgb(16 36 62 / .25)'; x.beginPath(); x.ellipse(0, 0, 22 * k, 7 * k, 0, 0, 7); x.fill();
    x.scale(k, k);
    x.rotate(t * (p.x < 0 ? -1.5 : 1.5));
    x.globalAlpha = 1 - Math.max(0, t - 0.6) * 2.5;
    x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 3;
    x.beginPath(); x.arc(0, -68, 12, 0, 7); x.fill(); x.stroke();
    x.beginPath(); x.ellipse(0, -26, 20, 30, 0, 0, 7); x.fill(); x.stroke();
    x.fillRect(-8, -61, 16, 14);
    x.fillStyle = '#c2342d'; x.fillRect(-10, -55, 20, 7);
    x.restore();
  }

  function lane(x) {
    const strip = (u0, u1, color) => {
      x.fillStyle = color; x.beginPath();
      x.moveTo(...at(u0, -0.1)); x.lineTo(...at(u1, -0.1)); x.lineTo(...at(u1, 1.35)); x.lineTo(...at(u0, 1.35)); x.fill();
    };
    strip(-1.25, 1.25, '#33475f');
    strip(-1.05, 1.05, '#e8bd82');
    for (let u = -0.9; u < 1; u += 0.3) strip(u - 0.006, u + 0.006, '#c99a62');
    x.fillStyle = '#8a5a34';
    for (const u of [-0.6, -0.3, 0, 0.3, 0.6]) {
      const d = 0.32 + Math.abs(u) * 0.12;
      x.beginPath(); x.moveTo(...at(u, d + 0.05)); x.lineTo(...at(u - 0.035, d)); x.lineTo(...at(u + 0.035, d)); x.fill();
    }
  }

  return {
    begin(now) {
      if (g.winner !== null) { phase = 'over'; return; }
      turn(now);
    },
    swing: (s, power, travel, now) => throwBall(s, power, travel, now),
    update(now) {
      if (phase === 'aim' && isCpu(side)) {
        table.aim(side, [plan / 1.6, 0.7, 0.7]);
        if (now - since > 1.2) throwBall(side, 0.4 + Math.random() * 0.5, null, now, clamp(plan));
      } else if (phase === 'roll' && now - ball.t0 >= ball.T) land(now);
      else if (phase === 'settle' && now - since > 1.1) {
        if (g.winner === null) {
          const tieStarts = g.frame === FRAMES && g.turn === 0 && !g.tie[0].length;
          turn(now);
          if (tieStarts) table.call('Tie! One ball each');
        } else phase = 'over';
      }
    },
    result() {
      if (phase !== 'over') return null;
      const w = g.winner, tied = g.tie[0].length;
      return { winner: w, text: tied ? `Tie break, ${g.tie[w].at(-1)} to ${g.tie[1 - w].at(-1)}` : `${score(g, w)} to ${score(g, 1 - w)}` };
    },
    draw(x, now, view) {
      scenery(x, view, { horizon: 370, deck: 450 });
      lane(x);
      for (let i = 9; i >= 0; i--) if (shown[i]) pin(x, i, now);

      if (phase === 'aim') {
        x.strokeStyle = COLORS[side]; x.lineWidth = 9; x.setLineDash([26, 20]);
        x.beginPath(); x.moveTo(...at(aimX(), 0.08)); x.lineTo(...at(aimX(), 0.9)); x.stroke();
        x.setLineDash([]);
      }

      buddy(x, { x: side ? 120 : 1480, y: 800, side: 1 - side, facing: 0, scale: 0.6, now });

      const [u, d] = ballAt(now), gutter = Math.abs(u) > 1.05, [bx, by] = at(gutter ? Math.sign(u) * 1.15 : u, d);
      const r = 62 * size(d), [hx] = at(ball ? ball.x0 : u, 0), swung = ball ? Math.max(0, 1 - (now - ball.t0) / 0.4) : 0;
      const ballDraw = () => {
        if (d > 1.2) return;
        x.fillStyle = COLORS[side]; x.strokeStyle = INK; x.lineWidth = 5;
        x.beginPath(); x.arc(bx, by - r, r, 0, 7); x.fill(); x.stroke();
        x.fillStyle = INK;
        const spin = ball ? d * 18 : 0;
        for (const a of [0, 0.9, 1.8]) { x.beginPath(); x.arc(bx + Math.cos(a + spin) * r * 0.45, by - r + Math.sin(a + spin) * r * 0.45, r * 0.11, 0, 7); x.fill(); }
      };
      if (d > 0.15) ballDraw();
      // The bowler's arm follows the phone, and swings through on a throw.
      const reach = clamp(hands[side][2] - 0.7) * 50;
      buddy(x, { x: hx - 150, y: 880, side, facing: 'back', scale: 0.75, now, hand: [200, -100 - reach - swung * 220], lean: clamp(hands[side][0]) * 0.15 });
      if (d <= 0.15) ballDraw();

      scoreboard(x, [score(g, 0), score(g, 1)], [nameOf(0), nameOf(1)], g.frame >= FRAMES && (g.winner === null || g.tie[0].length) ? 'Tie' : `${Math.min(g.frame + 1, FRAMES)}/${FRAMES}`);
      text(x, `${nameOf(side)}'s turn`, side ? 1300 : 300, 160, 34, COLORS[side]);
    },
  };
}
