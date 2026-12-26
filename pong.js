import { newGame, swing, tick, restartPoint, receiver, height, BOUNCE } from './pong-rules.js';
import { scenery, buddy, scoreboard, INK } from './draw.js';

export const TITLE = 'Ping pong';
export const HOW = 'Swing when the ring closes on you. First to 7, win by 2.';
export const PRESS = true; // in touch mode, swing on press rather than release

const TABLE = 640, NET = 800, REACH = [385, 1215];

export function create(table) {
  const { isCpu, nameOf, say, hands } = table, g = newGame(), swungAt = [-9, -9];
  let cpuAt = null, bounced = false;

  function announceServe() {
    table.call(`${nameOf(g.server)} to serve`);
    say(g.server, 'Your serve', 'Swing to serve');
    say(1 - g.server, 'Get ready', 'Swing when the ball reaches you');
  }

  function hit(s, power, travel, now, lag) {
    swungAt[s] = now;
    const e = swing(g, s, power, now, lag);
    if (!e) return;
    if (e.type === 'early') return say(s, 'Too early', 'Wait for the ring to close');
    bounced = false;
    cpuAt = null;
    if (power > 0.6) table.shake();
    if (e.quality === 'perfect') table.call('Perfect!');
    say(s, 'Nice hit', e.quality === 'serve' ? '' : e.quality, 40);
    table.sound(620 + power * 300, 0.4);
  }

  function computer(now) {
    const s = [0, 1].find(isCpu);
    if (s === undefined) return;
    if (g.phase === 'serve' && g.server === s && now - g.since > 1.3) hit(s, 0.4, null, now, 0);
    else if (g.phase === 'rally' && receiver(g) === s && !g.ball.out) {
      if (cpuAt === null) cpuAt = Math.random() < 0.07 + g.rally * 0.015 ? Infinity : g.ball.t0 + g.ball.T + (Math.random() - 0.5) * 0.25;
      if (now >= cpuAt) hit(s, 0.1 + Math.random() * 0.6, null, now, 0);
    }
  }

  function ball(x, now) {
    let bx = REACH[g.server], by = 525 - Math.abs(Math.sin(now * 3)) * 34, p = 0;
    if (g.ball) {
      const { from, t0, T, out } = g.ball, a = REACH[from], b = REACH[1 - from];
      p = (now - t0) / T;
      bx = a + (b - a) * p;
      by = TABLE - height(p, out) * 230;
      if (!out && p < 1.05) {
        // The ring closes on the player at the moment they should swing.
        const left = Math.max(0, 1 - p);
        x.strokeStyle = left < 0.12 ? '#fff' : 'rgb(255 255 255 / .65)';
        x.lineWidth = left < 0.12 ? 10 : 6;
        x.beginPath(); x.arc(REACH[receiver(g)], TABLE - 115, 26 + left * 130, 0, 7); x.stroke();
      }
      for (let i = 4; i > 0; i--) {
        const q = p - i * 0.022;
        if (q < 0) continue;
        x.fillStyle = `rgb(255 255 255 / ${0.4 - i * 0.08})`;
        x.beginPath(); x.arc(a + (b - a) * q, TABLE - height(q, out) * 230, 17 - i * 2, 0, 7); x.fill();
      }
      if (bx > 395 && bx < 1205) { x.fillStyle = 'rgb(16 36 62 / .3)'; x.beginPath(); x.ellipse(bx, TABLE + 14, 18, 6, 0, 0, 7); x.fill(); }
    }
    if (g.phase === 'point' && p > 1.6) return;
    x.fillStyle = '#fff'; x.beginPath(); x.arc(bx, by, 17, 0, 7); x.fill();
    x.strokeStyle = INK; x.lineWidth = 3; x.stroke();
  }

  return {
    begin(now) { restartPoint(g, now); cpuAt = null; announceServe(); },
    swing: hit,
    update(now) {
      computer(now);
      if (g.ball && !bounced && !g.ball.out && (now - g.ball.t0) / g.ball.T > BOUNCE) { bounced = true; table.sound(440, 0.25); }
      const e = tick(g, now);
      if (!e) return;
      if (e.type === 'serve') return announceServe();
      table.call(e.out ? 'Out!' : `Point, ${nameOf(e.side)}`);
      table.sound(e.out ? 180 : 330, 0.3, 0.25);
      for (const s of [0, 1]) {
        const won = s === e.side, tally = `${g.score[s]} to ${g.score[1 - s]}`;
        say(s, e.type === 'over' ? (won ? 'You win!' : 'So close') : won ? 'Your point' : 'Their point', tally, won ? 60 : 150);
      }
    },
    result: () => (g.winner === null ? null : { winner: g.winner, text: `${Math.max(...g.score)} to ${Math.min(...g.score)}` }),
    draw(x, now, view) {
      scenery(x, view);
      for (const s of [0, 1]) {
        const arc = Math.sin(Math.min(1, Math.max(0, (now - swungAt[s]) / 0.32)) * Math.PI);
        // The paddle tips with the player's real hand. Players look sideways, so "forward" on the phone is towards the net.
        const [right, up, ahead] = hands[s], tilt = Math.atan2(ahead + (s ? -right : right), up + 0.6);
        buddy(x, {
          x: s ? 1335 : 265, y: 822, side: s, facing: s ? -1 : 1, now, hand: [74 + arc * 48, -242 - arc * 52],
          hold(c) {
            c.rotate(Math.max(-1.2, Math.min(1.5, tilt)) * (1 - arc) + arc * -0.7);
            c.fillStyle = '#8a5a34'; c.beginPath(); c.roundRect(-8, -36, 16, 44, 6); c.fill();
            c.fillStyle = '#c2342d'; c.beginPath(); c.ellipse(0, -72, 38, 44, 0, 0, 7); c.fill();
            c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke();
          },
        });
      }
      x.fillStyle = 'rgb(16 36 62 / .22)'; x.beginPath(); x.ellipse(NET, 832, 400, 20, 0, 0, 7); x.fill();
      x.fillStyle = '#33475f'; for (const l of [500, 1076]) x.fillRect(l, 690, 24, 140);
      x.fillStyle = '#1f6f8b'; x.beginPath(); x.moveTo(450, 612); x.lineTo(1150, 612); x.lineTo(1205, 690); x.lineTo(395, 690); x.closePath(); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke();
      x.beginPath(); x.moveTo(424, 649); x.lineTo(1176, 649); x.lineWidth = 3; x.stroke();
      x.fillStyle = '#154f64'; x.fillRect(395, 692, 810, 16);
      x.fillStyle = '#dfe9ee'; x.fillRect(NET - 5, 566, 10, 124);
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(NET - 9, 558, 18, 12, 4); x.fill();
      ball(x, now);
      scoreboard(x, g.score, [nameOf(0), nameOf(1)]);
    },
  };
}
