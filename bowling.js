import { newGame, roll, score, knock, hook, path, trick, PINS, FRAMES } from './bowling-rules.js';
import { split, scoreboard, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, eyes, model, paint, render } from './world.js';

export const TITLE = 'Bowling';
export const HOW = 'Tilt to aim, raise or lower the tip to hook, then flick hard and straight. Only the pocket strikes.';

// Metres. The lane runs towards -Z; HW is one rules unit across, END is the front pin (models/bowling.py matches).
const HW = 0.8, END = 6, ROW = 0.21, R = 0.108, PH = 0.381, ARM = 0.56;
const BALLS = ['#15295c', '#64201a']; // dark, polished versions of COLORS
const clamp = (v) => Math.max(-1, Math.min(1, v));
const unit = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => v * v * (3 - 2 * v);
const mix = (a, b, k) => a + (b - a) * k;
const PATIENCE = 12; // seconds to bowl before the ball rolls off by itself
const RELEASE = 0.34; // seconds of back swing and forward swing before the ball is on the lane
const CHALLENGES = ['Start wide and hit a pin', 'Hook into the rack', 'Cross the centre line'];
const LANES = [
  { name: 'Maple lane', grip: 1, hue: '#cbb08a', stripe: '#c4a87f' },
  { name: 'Ice: gentle hook', grip: 0.58, hue: '#c9ced0', stripe: '#c0c6c9' },
  { name: 'Ruby: strong hook', grip: 1.36, hue: '#a9775a', stripe: '#a06f53' },
];

export function create(table) {
  const { isCpu, nameOf, say, hands, views } = table, g = newGame();
  const stars = [new Set(), new Set()]; // the frames each player landed the trick shot in
  // phase: aim, roll, settle, over
  let cheer = false, push = 0, last = 0, fling = [], phase = 'aim', since = 0, ball = null, shown = [...g.standing], down = [], plan = 0, side = 0;
  let surface = LANES[0], guides = [], earned = false;

  function turn(now) {
    phase = 'aim'; since = now; ball = null; down = []; guides = []; earned = false;
    surface = LANES[g.frame % LANES.length];
    paint(paint(lane, 'Oak0', surface.hue), 'Oak1', surface.stripe);
    side = g.turn; shown = [...g.standing];
    const first = PINS.find((_, i) => shown[i]);
    plan = first.x + (Math.random() - Math.random()) * 0.36 / (table.difficulty ?? 1);
    say(side, 'Your turn', `You have ${PATIENCE} seconds`);
    say(1 - side, 'Wait', `${nameOf(side)}'s turn`);
  }

  const aimX = () => clamp(hands[side][0] * 2);
  const curve = () => (isCpu(side) ? 0 : hook(hands[side][1]) * surface.grip);

  function throwBall(s, power, travel, now, x0 = aimX()) {
    const flicked = travel && travel[2] !== 0; // a swipe on a touch screen has no forward part, and aims as it goes
    if (phase !== 'aim' || s !== side || (flicked && Math.abs(travel[0]) > 0.85)) return;
    // A flick disturbs the aim, so go by the guide from just before it. A crooked flick still drifts off it.
    const guide = flicked && guides.findLast((v) => v.at <= now - 0.1);
    ball = { x0: guide ? guide.x : x0, curve: (guide ? guide.curve : curve()) + (flicked ? travel[0] * 0.7 : 0), power, t0: now, T: 1.7 - power * 0.9 };
    phase = 'roll';
    table.sound(150 + power * 100, 0.3, 0.3);
  }

  function land(now) {
    const x = path(ball.x0, ball.curve, 1);
    down = Math.abs(x) > 1 ? [] : knock(shown, x, table.random, ball.power);
    earned = g.frame < FRAMES && trick(g.frame, ball, down.length);
    if (earned) stars[side].add(g.frame);
    const e = roll(g, down);
    phase = 'settle'; since = now;
    cheer = e.type === 'strike' || e.type === 'spare';
    // Each struck pin gets its own slide, hop and spin, thrown away from where the ball arrived.
    fling = PINS.map((p) => ({
      vx: (p.x - x || Math.random() - 0.5) * 1.6 + (Math.random() - 0.5) * 1.2, vz: -0.5 - Math.random() * 1.3,
      hop: 0.08 + Math.random() * 0.3, spin: (Math.random() - 0.5) * 9, flips: Math.random() < 0.3 ? 1 : 0,
    }));
    const word = e.type === 'strike' ? 'Strike!' : e.type === 'spare' ? 'Spare!' : `${e.count} ${e.count === 1 ? 'pin' : 'pins'}`;
    table.call(earned ? `${word} Trick shot!` : word);
    say(side, word, `Score ${score(g, side)}`, e.count === 10 ? 80 : 30);
    if (e.count) table.sound(300 + e.count * 40, 0.4, 0.2);
    if (e.count > 6) table.shake();
  }

  const scene = newScene({ focus: [0, 0, -2.6], reach: 5.6 });
  bay(scene, { deck: false, sea: -0.6 });
  const place = (part, px, py, pz) => { const o = model('bowling', part); o.position.set(px, py, pz); scene.add(o); return o; };
  const lane = place('Lane', 0, 0, 0);
  lane.traverse((o) => { if (/^Oak/.test(o.material?.name)) { o.material = o.material.clone(); o.material.roughness = 0.3; } }); // varnished
  place('Return', -1.75, 0, 0.6);
  const people = [0, 1].map(person);
  scene.add(...people.map((p) => p.root));
  const balls = BALLS.map((c) => { const o = paint(model('bowling', 'Ball'), 'BallColor', c); scene.add(o); return o; });
  // The ball in the bowler's hand: `carried` is what the rival sees, `inHand` is in the bowler's own view.
  const ballOf = (s, parent) => { const o = paint(model('bowling', 'Ball'), 'BallColor', BALLS[s]); parent.add(o); return o; };
  const carried = people.map((p, s) => ballOf(s, p.root));
  const own = views.map((s) => {
    const e = eyes(s, people[s]), mine = new THREE.Group(), inHand = ballOf(s, mine);
    mine.userData.only = s;
    e.root.add(mine);
    e.root.rotation.y = Math.PI;
    scene.add(e.root);
    return { ...e, s, inHand };
  });
  // Each pin turns about its middle, so it can tumble.
  const pins = PINS.map(() => {
    const g3 = new THREE.Group(), m = model('bowling', 'Pin');
    m.position.y = -PH / 2; g3.add(m); scene.add(g3); return g3;
  });
  const dotShape = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), dotPaint = new THREE.MeshBasicMaterial({ toneMapped: false });
  const dots = Array.from({ length: 11 }, () => { const d = new THREE.Mesh(dotShape, dotPaint); scene.add(d); return d; });
  const axis = new THREE.Vector3(), turnQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

  // Where the ball is once rolling: q is 0 at release and 1 at the front pin, which it reaches at t0 + T as the rules expect.
  function rolling(q) {
    const u = path(ball.x0, ball.curve, q), off = unit((Math.abs(u) - 1) / 0.12);
    const z = mix(-0.25, -END, q);
    return [mix(u * HW, Math.sign(u) * (HW + 0.12), off), R - off * 0.085, z];
  }

  // The right arm swings from the shoulder: a is 0 hanging down and grows forwards. The ball lies in the open palm.
  function hang(hand, ball, [x, y, z], a, twist) {
    const c = Math.cos(a), n = Math.sin(a);
    hand.position.set(x, y - c * ARM, z + n * ARM);
    hand.rotation.set(0, 0, Math.PI / 2 - twist);
    ball.position.set(x, y - c * (ARM + 0.03) + n * (R + 0.01), z + n * (ARM + 0.03) + c * (R + 0.01));
    ball.rotation.x = -a;
  }

  function bowler(now) {
    const p = people[side], t = ball ? now - ball.t0 : 0, x = (ball ? ball.x0 : aimX()) * HW;
    const back = ball ? ease(unit(t / (RELEASE * 0.55))) : 0, fore = ball ? ease(unit((t - RELEASE * 0.55) / (RELEASE * 0.45))) : 0, after = ball ? ease(unit((t - RELEASE) / 0.35)) : 0;
    const rise = ball ? ease(unit((t - RELEASE - 0.5) / 0.6)) : 0, low = Math.max(back * 0.35, fore) * (1 - rise); // low: how far into the slide
    p.stand(now);
    p.root.position.set(x - 0.2, 0, 0.45 + 0.35 * (1 - fore));
    p.root.rotation.y = Math.PI;
    const a = mix(mix(mix(1.05 + clamp((hands[side][2] - 0.7) * 1.4) * 0.15, -1.15, back), 0.15, fore), 2.3, after) * (1 - rise * 0.85);
    // Down on the left knee, chest over it, the right leg sweeping behind.
    const lean = 0.12 + 0.78 * low, hip = 0.93 - 0.3 * low;
    p.body.position.set(0.02, hip, -0.05 - 0.12 * low);
    p.body.rotation.set(lean, -0.25 * back * (1 - fore), 0, 'YXZ');
    p.head.rotation.x = 0.12 - 0.1 * low;
    p.footL.position.set(0.1 - 0.06 * low, 0.08, 0.06 + 0.3 * low);
    p.footR.position.set(-0.1 + 0.3 * low, 0.08 + 0.05 * low, -0.04 - 0.62 * low); p.footR.rotation.x = 0.75 * low;
    hang(p.right, carried[side], [-0.2, hip + Math.cos(lean) * 0.47, Math.sin(lean) * 0.47], a, (hands[side][1] - 0.5) * 0.9);
    const held = carried[side].position; // the left hand steadies the ball, then swings out for balance
    p.left.position.set(mix(held.x + R + 0.01, 0.62, back), mix(held.y - 0.02, hip + 0.3, back), mix(held.z - 0.04, 0.05 - 0.1 * low, back));
    if (rise) p.left.position.lerp(axis.set(0.27, 0.8, 0.09), rise);
    p.face(phase === 'settle' && !down.length ? 'ouch' : 'smile');
    return a;
  }

  function waiting(now) {
    const s = 1 - side, p = people[s], up = cheer && phase !== 'aim' ? ease(unit((now - since) / 0.25)) : 0, [r, u] = hands[s];
    p.stand(now);
    p.root.position.set(1.5, up * Math.abs(Math.sin((now - since) * 8)) * 0.1, -4.5);
    p.root.rotation.y = -0.4;
    p.footL.rotation.y = 0.25; p.footR.rotation.y = -0.25;
    p.left.position.set(mix(0.28, 0.34, up), mix(0.8, 1.85, up), 0.1);
    p.right.position.set(mix(-0.26 - r * 0.15, -0.34, up), mix(0.95 + u * 0.15, 1.85, up), 0.28 * (1 - up) + 0.1);
    p.face('smile');
    return up;
  }

  // Your own eyes: behind the ball on your turn, gliding after it; beside the lane while your rival bowls.
  function look(e, a, k, up, now, free) {
    const bowling = e.s === side, x = (ball ? ball.x0 : aimX()) * HW;
    e.inHand.visible = bowling && !free;
    if (bowling) {
      e.root.position.set(x, 0, 0.45);
      e.cam.position.set(mix(0.04, x, k), mix(1.56, 1.35, k), mix(0.05, 3.3, k));
      e.cam.lookAt(mix(x * 0.8, 0, k), mix(0.15, 0.25, k), -END);
      hang(e.hand, e.inHand, [-0.17, 1.47, 0.12], Math.min(a, 1.5), (hands[side][1] - 0.5) * 0.9);
    } else {
      e.root.position.set(1.65, 0, 3.9);
      e.cam.position.set(-0.1, 1.6 + up * Math.abs(Math.sin((now - since) * 8)) * 0.06, 0);
      e.cam.lookAt(mix(x * 0.35 - 0.75, 0, k), mix(0.75, 0.3, k), mix(-2.2, -END, k));
      const [r, u] = hands[e.s];
      e.hold([-0.3 - r * 0.15, 1.2 + u * 0.2 + up * 0.3, 0.58], [0, 1, 0]);
    }
    e.cam.userData.fov = bowling ? 50 : mix(50, 26, k);
  }

  function setPins(now) {
    const speed = ball ? (END - 0.25) / (ball.T - RELEASE) : 1;
    pins.forEach((o, i) => {
      const p = PINS[i], f = fling[i];
      o.visible = shown[i];
      o.position.set(p.x * HW, PH / 2, -(END + p.row * ROW));
      o.quaternion.identity();
      if (!down.includes(i) || phase === 'aim') return;
      const t = now - since - p.row * ROW / speed; // set off when the ball gets there
      if (t <= 0) return;
      const slide = (1 - Math.exp(-3 * t)) / 3, tip = ease(unit(t / 0.38));
      const hop = t < 0.42 ? Math.sin(t / 0.42 * Math.PI) * f.hop : t < 0.64 ? Math.sin((t - 0.42) / 0.22 * Math.PI) * f.hop * 0.25 : 0;
      o.position.x = Math.max(-0.95, Math.min(0.95, o.position.x + f.vx * slide));
      o.position.z += f.vz * slide * 1.4;
      o.position.y = mix(PH / 2, 0.061, tip) + hop * 0.6;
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
    draw(x, now, view) {
      const dt = Math.min(0.1, Math.max(0, now - last));
      last = now;
      if (phase === 'settle' && down.length === 10) now = since + (now - since) / 2; // a strike plays in slow motion
      const t = ball ? now - ball.t0 : 0, q = ball ? Math.max(0, (t - RELEASE) / (ball.T - RELEASE)) : 0;
      const a = bowler(now), up = waiting(now);
      setPins(now);

      const free = !!ball && t >= RELEASE, b = balls[side];
      balls.forEach((o, s) => { o.visible = s === side && free && q < 1.3; });
      carried.forEach((o, s) => { o.visible = s === side && !free; });
      if (free) {
        // Drop from the hand onto the lane just after release.
        const at = rolling(q), drop = 1 - ease(unit((t - RELEASE) / 0.15));
        at[1] += drop * 0.14;
        at[0] = mix(at[0], ball.x0 * HW, drop);
        b.position.set(...at);
        b.rotation.set((at[2] + 0.25) / R, 0, -ball.curve * q * 5, 'ZXY');
      }

      dotPaint.color.set(COLORS[side]);
      dots.forEach((d, i) => {
        d.visible = phase === 'aim';
        const along = (i + 1) / dots.length;
        d.position.set(path(aimX(), curve(), along) * HW, 0.004, mix(-0.25, -END, along));
        d.scale.set(0.026, 1, 0.075 + 0.015 * Math.sin(now * 7 - i * 0.8));
      });

      // Each camera eases down the lane after the ball, and back for the next turn.
      push += ((ball ? unit(q) : 0) - push) * (1 - Math.exp(-dt * (ball ? 5 : 3.5)));
      const k = ease(unit(push));
      own.forEach((e) => look(e, a, k, up, now, free));
      render(scene, own.map((e) => e.cam), now);
      split(x, view, () => {}, views);

      scoreboard(x, [score(g, 0), score(g, 1)], [nameOf(0), nameOf(1)], g.frame >= FRAMES && (g.winner === null || g.tie[0].length) ? 'Tie' : `${Math.min(g.frame + 1, FRAMES)}/${FRAMES}`);
      x.fillStyle = INK; x.beginPath(); x.roundRect(660, 128, 280, 50, 16); x.fill();
      text(x, `${nameOf(side)}'s turn`, 800, 154, 30, COLORS[side], 'center', 250);
      for (const s of [0, 1]) text(x, '★'.repeat(stars[s].size), s ? 1000 : 600, 154, 36, COLORS[s]);
      if (phase !== 'aim') return;
      x.fillStyle = INK; x.beginPath(); x.roundRect(490, 186, 620, 48, 16); x.fill();
      text(x, [surface.name, CHALLENGES[g.frame]].filter(Boolean).join('  ★  '), 800, 211, 27, '#fff', 'center', 590);
    },
  };
}
