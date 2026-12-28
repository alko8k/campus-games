import { newGame, swing, tick, restartPoint, receiver, height, across, BOUNCE, SERVE } from './pong-rules.js';
import { scoreboard, text, INK } from './draw.js';
import { newScene, bay, person, model, paint, point, camera, render, toStage } from './world.js';

export const TITLE = 'Ping pong';
export const HOW = 'Tilt to place a shot. Swing once as the ring closes. First to 7, win by 2.';
export const PRESS = true; // in touch mode, swing on press rather than release

const TOP = 0.76, REACH = [-1.5, 1.5]; // table height, and where each player meets the ball, in metres

export function create(table) {
  const { isCpu, nameOf, say, hands } = table, g = newGame(), swungAt = [-9, -9];
  let cpuAt = null, bounced = false;

  function announceServe() {
    table.call(`${nameOf(g.server)} to serve`);
    say(g.server, 'Your serve', `Swing within ${SERVE} seconds`);
    say(1 - g.server, 'Get ready', 'One swing, dead on time');
  }

  function hit(s, power, travel, now, lag) {
    swungAt[s] = now;
    const aim = isCpu(s) ? Math.random() - 0.5 : hands[s][0];
    const e = swing(g, s, power, now, lag, aim, travel?.[0] ?? 0);
    if (!e) return;
    if (e.type === 'early') { table.call('Too early!'); table.sound(180, 0.3, 0.2); return say(s, 'Too early', 'You lose the point', 150); }
    bounced = false;
    cpuAt = null;
    if (power > 0.6) table.shake();
    if (e.smash) { table.call('Smash!'); table.shake(); }
    else if (e.quality === 'perfect') table.call('Perfect!');
    say(s, g.ball.out ? 'Too wild' : Math.abs(g.ball.spin) > 0.1 ? 'Sidespin!' : 'Nice hit', e.quality === 'serve' ? '' : e.quality, 40);
    table.sound(620 + power * 300, 0.4);
  }

  function computer(now) {
    const s = [0, 1].find(isCpu), skill = table.difficulty ?? 1;
    if (s === undefined) return;
    if (g.phase === 'serve' && g.server === s && now - g.since > 1.3) hit(s, 0.4, null, now, 0);
    else if (g.phase === 'rally' && receiver(g) === s && !g.ball.out) {
      if (cpuAt === null) cpuAt = Math.random() < (0.06 + g.rally * 0.012 + Math.abs(g.ball.z1 - g.ball.z0) * 0.08) / skill ? Infinity : g.ball.t0 + g.ball.T + (Math.random() - 0.5) * 0.18 / skill;
      if (now >= cpuAt) hit(s, 0.1 + Math.random() * 0.6, null, now, 0);
    }
  }

  const scene = newScene({ focus: [0, 0.8, 0], reach: 3.2 }), cam = camera(29, [0, 1.72, 6.4], [0, 1.2, 0]);
  const people = [0, 1].map(person), ball = model('pong', 'Ball');
  const trail = [1, 2, 3, 4, 5].map(i => {
    const t = model('pong', 'Ball');
    t.traverse(o => { o.castShadow = false; if (o.isMesh) o.material = Object.assign(o.material.clone(), { transparent: true, opacity: 0.4 - i * 0.065 }); });
    t.scale.setScalar(1 - i * 0.12);
    return t;
  });
  bay(scene);
  people.forEach((p, s) => {
    p.root.position.set(s ? 2.02 : -2.02, 0, 0.12);
    p.root.rotation.y = s ? -1.25 : 1.25; // turned a little towards the camera so faces show
    const paddle = model('pong', 'Paddle');
    paint(paddle, 'Back', '#d63a32');
    p.right.add(paddle);
  });
  scene.add(model('pong', 'Table'), ball, ...trail, ...people.map(p => p.root));

  function pose(p, s, now) {
    const arc = Math.sin(Math.min(1, Math.max(0, (now - swungAt[s]) / 0.32)) * Math.PI);
    p.stand(now);
    if (g.ball) {
      const progress = Math.max(0, Math.min(1, (now - g.ball.t0) / g.ball.T));
      p.root.position.z = s === g.ball.from ? g.ball.z0 : g.ball.z0 + (g.ball.z1 - g.ball.z0) * progress;
    } else p.root.position.z = 0.1;
    p.body.rotation.y = p.head.rotation.y = -arc * 0.35;
    p.head.rotation.x = 0.08;
    p.right.position.set(-0.30 + arc * 0.22, 0.86 + arc * 0.14, 0.30 + arc * 0.24);
    p.left.position.set(0.34, 0.74, 0.14 - arc * 0.1);
    const [r, u, f] = hands[s];
    point(p.right, [r - arc * 1.1, u + 0.25, f + arc * 0.5]); // follows the real hand, plus a clear follow-through
  }

  function flight(p) {
    const { from, out } = g.ball, a = REACH[from], b = REACH[1 - from];
    return [a + (b - a) * p, TOP + 0.045 + height(p, out) * 0.62, across(g.ball, p)];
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
    draw(x, now) {
      people.forEach((p, s) => pose(p, s, now));
      const p = g.ball ? (now - g.ball.t0) / g.ball.T : 0;
      trail.forEach((t, i) => { const q = p - (i + 1) * 0.025; t.visible = !!g.ball && q > 0 && p < 1.6; if (t.visible) t.position.set(...flight(q)); });
      ball.visible = p < 1.6;
      if (g.ball) {
        ball.position.set(...flight(p));
        ball.rotation.y = p * g.ball.spin * 120;
      }
      else ball.position.set(REACH[g.server] * 0.98, TOP + 0.3 + Math.abs(Math.sin(now * 3)) * 0.14, 0.1);
      render(scene, [cam], now);
      if (g.ball && !g.ball.out && p < 1.05) {
        // The ring closes on the player at the moment they should swing.
        const left = Math.max(0, 1 - p), [cx, cy, m] = toStage(flight(1), cam);
        x.strokeStyle = left < 0.12 ? '#fff' : 'rgb(255 255 255 / .75)';
        x.lineWidth = left < 0.12 ? 11 : 6;
        x.beginPath(); x.arc(cx, cy, (0.12 + left * 0.6) * m, 0, 7); x.stroke();
      }
      if (g.rally > 1) {
        x.fillStyle = INK;
        x.beginPath(); x.roundRect(703, 135, 194, 54, 21); x.fill();
        text(x, `Rally ${g.rally}`, 800, 163, 32);
        if (g.rally >= 3 && !g.ball.out) {
          const cx = receiver(g) ? 1190 : 410;
          x.fillStyle = '#ffe066';
          x.beginPath(); x.roundRect(cx - 152, 135, 304, 54, 21); x.fill();
          text(x, 'Perfect hit to smash', cx, 163, 26, INK);
        }
      }
      scoreboard(x, g.score, [nameOf(0), nameOf(1)]);
    },
  };
}
