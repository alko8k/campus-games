import { newGame, roll, score, knock, hook, path, trick, PINS, FRAMES } from './bowling-rules.js';
import { scoreboard, text, COLORS } from './draw.js';
import { THREE, newScene, bay, person, model, paint, point, camera, render } from './world.js';

export const TITLE = 'Bowling';
export const HOW = 'Tilt to aim. Raise or lower the tip for spin, then flick forward.';

// Metres. The lane runs towards -Z; HW is one rules unit across, END is the front pin (models/bowling.py matches).
const HW = 0.9, LY = 0.08, END = 4.2, ROW = 0.26, R = 0.15, PH = 0.522;
const clamp = (v) => Math.max(-1, Math.min(1, v));
const unit = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => v * v * (3 - 2 * v);
const mix = (a, b, k) => a + (b - a) * k;
const PATIENCE = 12; // seconds to bowl before the ball rolls off by itself
const RELEASE = 0.34; // seconds of back swing and forward swing before the ball is on the lane

export function create(table) {
  const { isCpu, nameOf, say, hands } = table, g = newGame();
  const challenges = ['Start wide and hit a pin', 'Hook into the rack', 'Cross the center line'];
  const stars = [new Set(), new Set()];
  let objective = null, earned = false;
  // phase: aim, roll, settle, over
  let cheer = false, push = 0, last = 0, fling = [], phase = 'aim', since = 0, ball = null, shown = [...g.standing], down = [], plan = 0, side = 0;

  function turn(now) {
    objective = challenges[g.frame];
    earned = false;
    surface = lanes[g.frame % lanes.length];
    for (const [material, key] of boards) material.color.set(surface[key]);
    guides = [];
    phase = 'aim'; since = now; ball = null; down = [];
    side = g.turn; shown = [...g.standing];
    const first = PINS.find((_, i) => shown[i]);
    plan = first.x + (Math.random() - Math.random()) * 0.36 / (table.difficulty ?? 1);
    say(side, 'Your turn', `You have ${PATIENCE} seconds`);
    say(1 - side, 'Wait', `${nameOf(side)}'s turn`);
  }

  let guides = [];
  const curve = () => isCpu(side) ? 0 : hook(hands[side][1]) * surface.grip;
  const aimX = () => clamp(hands[side][0] * 2);

  function throwBall(s, power, travel, now, x0 = aimX()) {
    if (phase !== 'aim' || s !== side || (travel && !table.touch?.(s) && Math.abs(travel[0]) > 0.85)) return;
    // A flick can disturb the aim. Use the guide from just before release.
    const guide = !isCpu(side) && travel && !table.touch?.(side) && guides.findLast(v => v.at <= now - 0.1);
    ball = { x0: guide ? guide.x : x0, curve: guide ? guide.curve : curve(), power, t0: now, T: 1.7 - power * 0.9 };
    phase = 'roll';
    table.sound(150 + power * 100, 0.3, 0.3);
  }

  function land(now) {
    const x = path(ball.x0, ball.curve, 1);
    down = Math.abs(x) > 1 ? [] : knock(shown, x, Math.random, ball.power);
    if (objective && trick(g.frame, ball, down.length)) {
      earned = !stars[side].has(g.frame);
      stars[side].add(g.frame);
    }
    const e = roll(g, down);
    phase = 'settle'; since = now;
    cheer = e.type === 'strike' || e.type === 'spare';
    // Each struck pin gets its own slide, hop and spin, thrown away from where the ball arrived.
    fling = PINS.map((p) => ({
      vx: (p.x - x || Math.random() - 0.5) * 1.6 + (Math.random() - 0.5) * 1.2, vz: -0.5 - Math.random() * 1.3,
      hop: 0.08 + Math.random() * 0.3, spin: (Math.random() - 0.5) * 9, flips: Math.random() < 0.3 ? 1 : 0,
    }));
    const word = e.type === 'strike' ? 'Strike!' : e.type === 'spare' ? 'Spare!' : `${e.count} ${e.count === 1 ? 'pin' : 'pins'}`;
    table.call(earned ? `${word}  Trick shot!` : word);
    say(side, word, `Score ${score(g, side)}`, e.count === 10 ? 80 : 30);
    if (e.count) table.sound(300 + e.count * 40, 0.4, 0.2);
    if (e.count > 6) table.shake();
  }

  const scene = newScene({ focus: [0, 0, -2], reach: 4.6 }), cam = camera(29, [1.4, 2.4, 5.3], [0, 0.8, -2.4]);
  bay(scene, { deck: false, sea: -0.6, firs: [[-5.4, -9, 0.8], [-8, -11, 1.1], [-3.6, -13, 0.7], [5, -9.5, 0.85], [8, -11, 0.75], [3.4, -14, 0.65]] });
  const place = (part, px, py, pz) => { const o = model('bowling', part); o.position.set(px, py, pz); scene.add(o); return o; };
  const lanes = [
    { name: 'Maple', grip: 1, hue: '#f0c682', stripe: '#e2ae68' },
    { name: 'Ice • gentle spin', grip: 0.58, hue: '#b5edff', stripe: '#96d2e7' },
    { name: 'Ruby • strong spin', grip: 1.36, hue: '#e79995', stripe: '#ce7375' },
  ];
  const lane = place('Lane', 0, 0, 0);
  const boards = [];
  lane.traverse(o => {
    if (!o.isMesh || !['Maple', 'Maple2'].includes(o.material.name)) return;
    o.material = o.material.clone();
    boards.push([o.material, o.material.name === 'Maple' ? 'hue' : 'stripe']);
  });
  let surface = lanes[0];
  place('Canopy', 0, 0, -(END + 1.3));
  place('Return', -1.75, 0, -0.5);
  const people = [0, 1].map(person);
  scene.add(...people.map((p) => p.root));
  const balls = COLORS.map((c) => { const o = paint(model('bowling', 'Ball'), 'BallColor', c); scene.add(o); return o; });
  // Each pin turns about its middle, so it can tumble.
  const pins = PINS.map(() => {
    const g3 = new THREE.Group(), m = model('bowling', 'Pin');
    m.position.y = -PH / 2; g3.add(m); scene.add(g3); return g3;
  });
  const dotShape = new THREE.SphereGeometry(1, 16, 10), dotPaint = new THREE.MeshBasicMaterial({ toneMapped: false });
  const haloPaint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false });
  const dots = Array.from({ length: 11 }, () => {
    const d = new THREE.Mesh(dotShape, dotPaint), halo = new THREE.Mesh(dotShape, haloPaint);
    halo.scale.setScalar(1.9); d.add(halo); scene.add(d); return d;
  });
  const axis = new THREE.Vector3(), turnQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

  // Right arm as a pendulum from the shoulder: 0 hangs down, positive is forward. Returns the ball's spot in the world.
  function arm(p, a) {
    p.right.position.set(-0.36, 1.0 - Math.cos(a) * 0.42, Math.sin(a) * 0.5);
    p.right.rotation.x = -a;
    return [p.root.position.x - p.right.position.x, LY + p.right.position.y - 0.13 * Math.cos(a), p.root.position.z - p.right.position.z - 0.13 * Math.sin(a)];
  }

  // Where the ball is once rolling: q is 0 at release and 1 at the front pin, which it reaches at t0 + T as the rules expect.
  function rolling(q) {
    const u = path(ball.x0, ball.curve, q), off = unit((Math.abs(u) - 1) / 0.12);
    const z = mix(-0.25, -END, q);
    return [mix(u * HW, Math.sign(u) * 1.1, off), LY + R - off * 0.055, z];
  }

  function bowler(now) {
    const p = people[side], t = ball ? now - ball.t0 : 0, x = (ball ? ball.x0 : aimX()) * HW;
    p.stand(now);
    p.root.position.set(x - 0.36, LY, 0.45);
    p.root.rotation.y = Math.PI;
    let a = 0.55 + clamp((hands[side][2] - 0.7) * 1.4) * 0.45, lean = 0.08;
    if (ball) {
      const back = ease(unit(t / (RELEASE * 0.6))), fore = ease(unit((t - RELEASE * 0.6) / (RELEASE * 0.4))), after = ease(unit((t - RELEASE) / 0.3));
      a = mix(mix(mix(a, -1.25, back), 0.45, fore), 2.1, after);
      lean = 0.08 + 0.24 * back;
      p.footL.position.z += 0.2 * back; p.footR.position.z -= 0.22 * back;
    }
    p.body.rotation.x = lean;
    p.head.position.z += lean * 0.55; p.head.position.y -= lean * 0.15;
    p.left.position.set(0.48, 0.8 + (ball ? 0.12 : 0), 0.14);
    p.left.rotation.z = -0.3;
    const at = arm(p, a);
    point(p.right, hands[side]); // the hand follows the phone, and the arm carries it through the swing
    p.right.rotation.x -= a;
    p.face(phase === 'settle' && !down.length ? 'ouch' : 'smile');
    return at;
  }

  function waiting(now) {
    const s = 1 - side, p = people[s], up = cheer && phase !== 'aim' ? ease(unit((now - since) / 0.25)) : 0;
    p.stand(now);
    p.root.position.set(1.8, up * Math.abs(Math.sin((now - since) * 9)) * 0.16, -3.3);
    p.root.rotation.y = -0.45 - (1 - up) * 0.3;
    for (const [h, k] of [[p.left, 1], [p.right, -1]]) {
      h.position.x += k * 0.14 * up; h.position.y += 0.82 * up;
      h.rotation.z = -k * up * (0.3 + Math.sin(now * 11) * 0.25);
    }
    if (!up) point(p.right, hands[s]);
    p.face('smile');
  }

  function setPins(now) {
    const speed = ball ? (END - 0.25) / (ball.T - RELEASE) : 1;
    pins.forEach((o, i) => {
      const p = PINS[i], f = fling[i];
      o.visible = shown[i];
      o.position.set(p.x * HW, LY + PH / 2, -(END + p.row * ROW));
      o.quaternion.identity();
      if (!down.includes(i) || phase === 'aim') return;
      const t = now - since - p.row * ROW / speed; // set off when the ball gets there
      if (t <= 0) return;
      const slide = (1 - Math.exp(-3 * t)) / 3, tip = ease(unit(t / 0.38));
      const hop = t < 0.42 ? Math.sin(t / 0.42 * Math.PI) * f.hop : t < 0.64 ? Math.sin((t - 0.42) / 0.22 * Math.PI) * f.hop * 0.25 : 0;
      o.position.x = Math.max(-1.15, Math.min(1.15, o.position.x + f.vx * slide));
      o.position.z += f.vz * slide * 1.4;
      o.position.y = LY + mix(PH / 2, 0.088, tip) + hop;
      axis.set(f.vz, 0, -f.vx).normalize();
      o.quaternion.setFromAxisAngle(axis, tip * (Math.PI / 2 + f.flips * Math.PI * 2));
      o.quaternion.premultiply(turnQ.setFromAxisAngle(UP, f.spin * slide));
    });
  }

  return {
    begin(now) {
      if (g.winner !== null) { phase = 'over'; return; }
      turn(now);
    },
    swing: (s, power, travel, now) => throwBall(s, power, travel, now),
    update(now) {
      if (phase === 'aim' && !isCpu(side)) {
        guides.push({ at: now, x: aimX(), curve: curve() });
        while (guides[0].at < now - 0.25) guides.shift();
      }
      if (phase === 'aim' && isCpu(side)) {
        table.aim(side, [plan / 2, 0.7, 0.7]);
        if (now - since > 1.2) throwBall(side, 0.55 + Math.random() * 0.4, null, now, clamp(plan));
      } else if (phase === 'aim' && now - since > PATIENCE) throwBall(side, 0, null, now);
      else if (phase === 'roll' && now - ball.t0 >= ball.T) land(now);
      else if (phase === 'settle' && now - since > (down.length === 10 ? 2.2 : 1.1)) {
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
    draw(x, now) {
      const dt = Math.min(0.1, Math.max(0, now - last));
      last = now;
      if (phase === 'settle' && down.length === 10) now = since + (now - since) * 0.5;
      const t = ball ? now - ball.t0 : 0, q = ball ? Math.max(0, (t - RELEASE) / (ball.T - RELEASE)) : 0;
      const held = bowler(now);
      waiting(now);
      setPins(now);

      balls.forEach((o, s) => { o.visible = s === side; });
      const b = balls[side], free = ball && t >= RELEASE, at = free ? rolling(q) : held;
      if (free) {
        // Drop from the hand onto the lane just after release.
        const drop = 1 - ease(unit((t - RELEASE) / 0.15));
        at[1] += drop * 0.12;
        at[0] = mix(at[0], ball.x0 * HW, drop);
      }
      b.position.set(...at);
      b.visible &&= q < 1.3;
      b.rotation.set(free ? (at[2] + 0.25) / R : 0.3, 0, free ? -ball.curve * q * 5 : 0, 'ZXY');

      dotPaint.color.set(COLORS[side]); haloPaint.color.set(COLORS[side]);
      dots.forEach((d, i) => {
        d.visible = phase === 'aim';
        const q = (i + 1) / dots.length;
        d.position.set(path(aimX(), curve(), q) * HW, LY + 0.035, mix(-0.25, -END, q));
        d.scale.setScalar(0.027 + 0.008 * Math.sin(now * 7 - i * 0.8));
      });

      // The camera eases down the lane behind the ball, and back for the next turn.
      push += ((ball ? unit(q) : 0) - push) * (1 - Math.exp(-dt * (ball ? 5 : 3.5)));
      const k = ease(unit(push)), side2 = phase === 'aim' ? aimX() : ball ? ball.x0 : 0;
      // It moves out to the side early, so it passes the bowler instead of going through their head.
      const out = ease(unit(k * 2.5));
      cam.position.set(mix(mix(1.4 + side2 * 0.45, 1.5, out), 0.75, unit(k * 4 - 3)), mix(2.4, 1.75, k), mix(5.3, -0.6, k));
      cam.lookAt(mix(side2 * 0.2, 0.2, k), mix(0.8, 0.55, k), mix(-2.4, -4.2, k));
      render(scene, [cam], now);

      scoreboard(x, [score(g, 0), score(g, 1)], [nameOf(0), nameOf(1)], g.frame >= FRAMES && (g.winner === null || g.tie[0].length) ? 'Tie' : `${Math.min(g.frame + 1, FRAMES)}/${FRAMES}`);
      if (objective) {
        x.fillStyle = '#10243e'; x.beginPath(); x.roundRect(482, 790, 636, 66, 18); x.fill();
        text(x, earned ? '★  Trick shot!' : `★  ${objective}`, 800, 824, 32, COLORS[side]);
      }
      for (const s of [0, 1]) text(x, '★'.repeat(stars[s].size), s ? 1250 : 300, 208, 28, COLORS[s]);
      x.fillStyle = '#10243e';
      for (const center of [300, 1250]) {
        x.beginPath(); x.roundRect(center - 205, 132, 410, 58, 20); x.fill();
      }
      text(x, surface.name, 1250, 160, 30, '#fff');
      text(x, `${nameOf(side)}'s turn`, 300, 160, 34, COLORS[side], 'center', 382);
    },
  };
}
