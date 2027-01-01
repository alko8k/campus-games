import { newGame, swing, tick, restartPoint, receiver, height, across, BOUNCE, SERVE } from './pong-rules.js';
import { split, scoreboard, text, INK } from './draw.js';
import { newScene, bay, person, eyes, model, point, render, toStage } from './world.js';

export const TITLE = 'Ping pong';
export const HOW = 'Tilt to place a shot. Swing once as the ring closes. First to 7, win by 2.';
export const PRESS = true; // in touch mode, swing on press rather than release

const TOP = 0.76, REACH = [1.5, -1.5], RIGHT = [0.18, -0.18], WIDE = 0.5; // table height, where each player meets the ball, their paddle side, in metres, and how much of the sideways aim to show

export function create(table) {
  const { isCpu, nameOf, say, hands, views } = table, g = newGame(), swungAt = [-9, -9], stood = [0, 0], coil = [0, 0]; // for drawing: how far along x each player has stepped, and how far back they have drawn the paddle
  let cpuAt = null, bounced = false, drawnAt = 0, shot = null, from = [0, 0]; // shot, from: the last ball drawn, and where they stood when it was hit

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

  const scene = newScene({ focus: [0, 0.8, 0], reach: 3.2 });
  const people = [0, 1].map(person), ball = model('pong', 'Ball');
  const trail = [1, 2, 3, 4, 5].map(i => {
    const t = model('pong', 'Ball');
    t.traverse(o => { o.castShadow = false; if (o.isMesh) o.material = Object.assign(o.material.clone(), { transparent: true, opacity: 0.4 - i * 0.065 }); });
    t.scale.setScalar(1 - i * 0.12);
    return t;
  });
  bay(scene, { around: true });
  const own = views.map(s => eyes(s, people[s])), paddle = () => model('pong', 'Paddle');
  for (const p of people) p.right.add(paddle());
  for (const e of own) e.hand.add(paddle());
  for (const [s, o] of [...people.entries(), ...own.map((e, i) => [views[i], e])]) {
    o.root.position.set(0, 0, s ? -2.05 : 2.05);
    o.root.rotation.y = s ? 0 : Math.PI;
  }
  const board = model('pong', 'Table');
  board.rotation.y = Math.PI / 2;
  scene.add(board, ball, ...trail, ...people.map(p => p.root), ...own.map(e => e.root));

  const arcOf = (s, now) => Math.sin(Math.min(1, Math.max(0, (now - swungAt[s]) / 0.32)) * Math.PI);

  function pose(p, s, now) {
    const arc = arcOf(s, now), back = coil[s] * (1 - arc), turn = arc * 0.45 - back * 0.4;
    p.stand(now);
    p.root.position.x = stood[s];
    // Ready: feet wide, knees bent, weight forward. The hips and chest drive the stroke.
    p.footL.position.set(0.25, 0.08, 0.1); p.footR.position.set(-0.27, 0.08, -0.12);
    p.footL.rotation.y = 0.25; p.footR.rotation.y = -0.35;
    p.body.position.y -= 0.13 - arc * 0.04; p.body.position.z -= 0.1;
    p.body.rotation.set(0.36, turn, 0, 'YXZ');
    p.head.rotation.set(0.1, turn * 0.3, 0);
    p.right.position.set(-0.36 + arc * 0.3 - back * 0.1, 0.98 + arc * 0.3 - back * 0.06, 0.4 + arc * 0.16 - back * 0.3);
    p.left.position.set(0.3 + arc * 0.06, 0.98, 0.34 - arc * 0.2 + back * 0.08);
    const [r, u, f] = hands[s];
    point(p.right, [r - arc * 1.1, u + 0.25, f + arc * 0.5]); // follows the real hand, plus a clear follow-through
  }

  function look(e, s, now) {
    const arc = arcOf(s, now), [r, u, f] = hands[s];
    e.hold([-0.33 + arc * 0.22, 1.05 + arc * 0.1, 0.62 + arc * 0.2], [r - arc * 1.1, u + 0.25, f + arc * 0.5]);
    e.root.position.x = stood[s];
    e.cam.position.set(-0.04, 1.52, 0.02);
    e.cam.rotation.x = -0.2 + arc * 0.03;
  }

  function flight(p) {
    const { from, out } = g.ball, along = a => a[from] + (a[1 - from] - a[from]) * p;
    return [across(g.ball, p) * WIDE, TOP + 0.045 + height(p, out) * 0.62, along(REACH)];
  }

  function pill(x, str, cx, top, width, size, back, color) {
    x.fillStyle = back;
    x.beginPath(); x.roundRect(cx - width / 2, top, width, 54, 21); x.fill();
    text(x, str, cx, top + 28, size, color);
  }

  return {
    begin(now) { restartPoint(g, now); cpuAt = null; announceServe(); },
    swing: hit,
    update(now) {
      computer(now);
      if (g.ball && !bounced && !g.ball.out && (now - g.ball.t0) / g.ball.T > BOUNCE) { bounced = true; table.sound(440, 0.25); }
      const e = tick(g, now, table.delay);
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
      const p = g.ball ? (now - g.ball.t0) / g.ball.T : 0, ease = 1 - Math.exp(-Math.min(0.1, Math.max(0, now - drawnAt)) * 6);
      drawnAt = now;
      if (shot !== g.ball) { shot = g.ball; from = [...stood]; }
      // Step across to where the ball will arrive, late enough that your paddle never hides it on the way.
      for (const s of [0, 1]) {
        if (shot && s !== shot.from) stood[s] = from[s] + (shot.z1 * WIDE - RIGHT[s] - from[s]) * Math.min(1, p) ** 2;
        else stood[s] += ((shot ? shot.z0 * WIDE - RIGHT[s] : 0) - stood[s]) * ease;
        coil[s] += ((shot && s !== shot.from && p < 1.2 ? Math.min(1, p) : 0) - coil[s]) * ease;
      }
      people.forEach((p, s) => pose(p, s, now));
      own.forEach((e, i) => look(e, views[i], now));
      trail.forEach((t, i) => { const q = p - (i + 1) * 0.025; t.visible = !!g.ball && q > 0 && p < 1.6; if (t.visible) t.position.set(...flight(q)); });
      ball.visible = p < 1.6;
      if (g.ball) {
        ball.position.set(...flight(p));
        ball.rotation.y = p * g.ball.spin * 120;
      } else ball.position.set(stood[g.server] - RIGHT[g.server] * 0.5, TOP + 0.3 + Math.abs(Math.sin(now * 3)) * 0.14, REACH[g.server] * 0.8);
      render(scene, own.map(e => e.cam), now);
      split(x, view, s => {
        if (!g.ball || g.ball.out || p >= 1.05 || s !== receiver(g)) return;
        // The ring closes on the player at the moment they should swing.
        const left = Math.max(0, 1 - p), i = views.indexOf(s), [cx, cy, m] = toStage(flight(1), own[i].cam);
        x.strokeStyle = left < 0.12 ? '#fff' : 'rgb(255 255 255 / .75)';
        x.lineWidth = left < 0.12 ? 11 : 6;
        x.beginPath(); x.arc(cx - (views.length > 1 ? 400 + i * 800 : 800), cy, (0.07 + left * 0.45) * m, 0, 7); x.stroke();
        if (g.rally >= 3) pill(x, 'Perfect hit to smash', 0, 836, 304, 26, '#ffe066', INK);
      }, views);
      if (g.rally > 1) pill(x, `Rally ${g.rally}`, 800, 135, 194, 32, INK);
      scoreboard(x, g.score, [nameOf(0), nameOf(1)]);
    },
  };
}
