import { TOP, LIMIT, TIME, QUICK, FALL, DIRS, readDir, newRace, start, arrow, fork, rocks, flick, late, tick } from './wall-rules.js';
import { split, scoreboard, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, eyes, model, paint, point, render, toStage } from './world.js';

export const TITLE = 'Climb the wall';
export const HOW = 'Flick or swipe the way the arrow points, fast, or slip. A shortcut gains two steps if the next flick is quick.';

const NAME = { up: 'Up', left: 'Left', right: 'Right', down: 'Dip' };
const TURN = { up: 0, right: 1, down: 2, left: 3 };
// Metres. A step is RISE of height; BIG is the climber's size; FLOOR is the top of the crash mat.
const RISE = 0.36, BIG = 1.25, FLOOR = 0.3, HEIGHT = 12, REACHING = 0.32;
// The two walls stand side by side and each climbs near the shared edge, so the rival shows at the edge of view.
const TOWER = 2.05, LINE = 0.75, BACK = 1.35, EYE = 1.75;
const HANDS = 1.55 * BIG; // hand holds, above the feet

const clamp = v => Math.min(1, Math.max(0, v));
const smooth = v => v * v * (3 - 2 * v);
const pop = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2; // overshoots, then settles
// Hands and feet alternate: side h (0 left, 1 right) holds the highest level of its own parity.
const level = (step, h) => ((step - h) % 2 === 0 ? step : step - 1);

export function create(table) {
  const { isCpu, nameOf, say, hands, views } = table, g = newRace((table.random() * 2 ** 32) | 0);
  const shown = [0, 0], cpuAt = [null, null], reach = [{ at: -9 }, { at: -9 }], slipped = [false, false];
  const limbs = [0, 1].map(() => [{ hand: -1, foot: 0 }, { hand: 0, foot: 0 }]); // eased levels
  const badged = [{ step: -1, at: 0 }, { step: -1, at: 0 }];
  let clock = 0, last = null, wonAt = null;

  const scene = newScene({ sun: [3, 8, 9], focus: [0, 2, 0], reach: 9 });
  bay(scene);
  const sun = scene.children.find(o => o.isDirectionalLight), sunFrom = sun.position.clone().sub(sun.target.position);
  const put = (part, x, y, z) => { const m = model('wall', part); m.position.set(x, y, z); scene.add(m); return m; };

  const towers = [0, 1].map(s => {
    const wx = s ? TOWER : -TOWER, cx = s ? LINE : -LINE, dir = s ? -1 : 1;
    for (let y = 0; y < HEIGHT; y += 3) put('Wall', wx, y, 0);
    put('Top', wx, HEIGHT, 0);
    put('Mat', wx, 0, 0);
    // The holds the climber uses, then a scatter of others out to the sides.
    for (let i = -1; i <= TOP; i++) {
      const side = Math.abs(i % 2) ? 1 : -1, kind = n => `Hold${'ABCD'[(n + 4) % 4]}`;
      if (FLOOR + HANDS + i * RISE < HEIGHT - 0.2) put(kind(i), cx + side * 0.42 * BIG, FLOOR + HANDS + i * RISE - 0.05, 0).rotation.z = side * 0.3;
      if (i > 0) put(kind(i + 2), cx + side * 0.17 * BIG, FLOOR + i * RISE - 0.09, 0).scale.setScalar(0.85);
    }
    for (let i = 0; i < 46; i++) {
      const h = put(`Hold${'ABCD'[(i * 3 + s) % 4]}`, cx - dir * (1.02 + ((i * 37) % 11) * 0.065 + (i % 2) * 0.5), 0.55 + i * 0.245, 0);
      h.rotation.z = i * 2.4;
      h.scale.setScalar(0.8 + ((i * 7) % 5) * 0.09);
    }

    const p = person(s);
    p.root.scale.setScalar(BIG);
    scene.add(p.root);
    const flag = paint(model('wall', 'Flag'), 'Flag', COLORS[s]), prize = paint(put('Flag', cx - dir * 1.45, HEIGHT, -0.5), 'Flag', COLORS[s]);
    flag.visible = false;
    flag.scale.setScalar(0.55); // the hand is already scaled up
    p.right.add(flag);
    // Their own view: a camera with the badge for the next move held in front of it, and two arms, the left one a mirror image.
    let own = null, badge, disc;
    if (views.includes(s)) {
      own = [eyes(s, p, views.length > 1 ? 78 : 70), eyes(s, p)];
      own[1].root.scale.x = -1;
      for (const e of own) { e.hand.scale.setScalar(1.35); scene.add(e.root); }
      own[0].flag = flag.clone();
      own[0].hand.add(own[0].flag);
      badge = paint(model('wall', 'Badge'), 'Badge', COLORS[s]);
      badge.userData.only = s;
      badge.position.z = -0.7;
      badge.traverse(o => { o.castShadow = o.receiveShadow = false; if (o.isMesh && o.material.name === 'Badge') disc = o.material; });
      own[0].cam.add(badge);
    }
    const rock = model('bay', 'Rock');
    rock.userData.only = s;
    scene.add(rock);
    return { p, rock, flag, prize, badge, disc, own, cx, dir };
  });

  const pause = () => Math.min(1.4, (0.65 + Math.random() * 0.5) / (table.difficulty ?? 1)); // between the computer's moves
  const cue = s => {
    const d = arrow(g, g.p[s].step);
    const alt = fork(g, g.p[s]);
    say(s, NAME[d], alt ? `Or ${alt} for a shortcut` : g.p[s].shortcut ? 'Quick! Two more steps' : `${table.touch?.(s) ? 'Swipe' : 'Flick'} ${d}`);
  };

  function finish() {
    wonAt = clock;
    for (const s of [0, 1]) say(s, s === g.winner ? 'You win!' : 'So close', `${g.p[s].step} to ${g.p[1 - s].step}`, s === g.winner ? 60 : 150);
    table.call(`${nameOf(g.winner)} wins!`);
    table.sound(880, 0.4, 0.4);
  }

  // e is passed in when the prompt timed out and nobody flicked.
  function move(s, dir, now, e) {
    const want = arrow(g, g.p[s].step);
    e ??= flick(g, s, dir, now);
    if (!e) return;
    reach[s] = { at: now, dir: dir || want };
    if (e === 'slip') {
      slipped[s] = true;
      say(s, 'Slip!', dir ? 'Wrong way' : 'Too slow', 150);
      table.sound(180, 0.3, 0.2);
    } else {
      if (e === 'shortcut') { table.call('Shortcut!'); table.shake(); }
      if (e === 'boost') { table.call(`${nameOf(s)} boosts!`); table.shake(); }
      table.sound(e === 'boost' ? 780 : 520 + s * 80, 0.25);
      if (g.winner === null) cue(s);
    }
    if (g.winner !== null) finish();
  }

  function arrowChip(x, d, cx, cy, r) {
    x.save();
    x.translate(cx, cy);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
    x.strokeStyle = INK; x.lineWidth = r * 0.1; x.stroke();
    x.rotate(TURN[d] * Math.PI / 2);
    x.scale(r / 70, r / 70);
    x.fillStyle = INK; x.beginPath();
    for (const [px, py] of [[0, -50], [46, -2], [19, -2], [19, 46], [-19, 46], [-19, -2], [-46, -2]]) x.lineTo(px, py);
    x.fill();
    x.restore();
  }

  // A loose rock above the climber shakes, then drops towards their eyes, and past them if they have moved on.
  function drop(s, now) {
    const { rock, cx, dir } = towers[s], me = g.p[s], t = 1 - (me.rockAt - now) / FALL, fall = Math.max(0, t - 0.5) / 0.5;
    rock.scale.setScalar(t > 0 && t < 1 && g.winner === null ? 0.4 : 0);
    rock.position.set(cx - dir * (0.32 - 0.1 * fall) + (fall ? 0 : Math.sin(now * 60) * 0.02), FLOOR + Math.max(0, me.rockStep - 1) * RISE + EYE + 0.7 - 0.85 * fall * fall, 0.25 + fall * 1.1);
    rock.rotation.set(fall * 3, fall * 2, 0);
  }

  // Poses one climber, and their own view. Returns how high they are.
  function climb(s, now, k) {
    const { p, flag, prize, badge, disc, own, cx } = towers[s], me = g.p[s];
    const won = g.winner === s, slip = now < me.until;
    const party = won ? now - wonAt : 0;
    const up = won && me.step === TOP ? smooth(clamp((party - 0.15) / 0.6)) : 0; // the last heave onto the platform
    const turn = won ? smooth(clamp((party - (up ? 0.7 : 0.15)) / 0.5)) : 0;

    shown[s] += (me.step - shown[s]) * k;
    const t = clamp((now - reach[s].at) / REACHING), arc = Math.sin(t * Math.PI), went = reach[s].dir;
    const drop = slip ? Math.sin(clamp((me.until - now) / 0.6) * Math.PI) * 0.3 : 0;
    const climbY = FLOOR + Math.max(0, shown[s] - 1) * RISE;
    const base = climbY + (HEIGHT - climbY) * up;
    const swing = slip ? Math.sin(now * 11) : 0;
    const sway = !slip && went === 'left' ? -0.2 * arc : !slip && went === 'right' ? 0.2 * arc : 0;
    const dip = went === 'down' && !slip ? arc * 0.22 : 0;
    const jump = turn >= 1 && up ? Math.abs(Math.sin(party * 5)) * 0.18 : 0;

    p.stand(now);
    p.root.position.set(cx + sway + swing * 0.14, base - drop - dip + jump + Math.sin(up * Math.PI) * 0.4, 0.5 - 0.65 * up);
    p.root.rotation.set(0, Math.PI * (1 - turn), swing * 0.16);
    const stretch = slip || won ? 0 : arc * (went === 'down' ? -0.1 : 0.12);
    p.root.scale.set(BIG * (1 - stretch * 0.6), BIG * (1 + stretch), BIG * (1 - stretch * 0.6));

    const low = me.step % 2 === 0 ? 1 : 0; // the hand that is free
    const [r, u] = hands[s];
    [p.left, p.right].forEach((hand, h) => {
      const l = limbs[s][h], sx = h ? -1 : 1; // the model's own x
      const toHand = level(me.step, h), toFoot = Math.max(0, level(me.step, h));
      l.hand += (toHand - l.hand) * k; l.foot += (toFoot - l.foot) * k;
      const lift = Math.min(1, Math.abs(toHand - l.hand) / 2); // how far this limb still has to travel
      const y = (FLOOR + HANDS + l.hand * RISE - 0.05 - base + drop) / BIG;
      if (h === low && !slip) hand.position.set(sx * (0.64 + lift * 0.1) - r * 0.28, 1.14 + (u - 0.6) * 0.5 + lift * 0.3, 0.1);
      else hand.position.set(sx * (0.52 + lift * 0.15), Math.min(1.75, Math.max(0.9, y)), 0.34 - lift * 0.25);
      if (slip && h === low) hand.position.set(sx * 0.65, 0.95 + Math.sin(now * 22) * 0.3, 0);
      hand.scale.setScalar(1.35);
      if (h === 1 || h === low) point(hand, hands[s]);

      const foot = h ? p.footR : p.footL, fy = (FLOOR + l.foot * RISE - base) / BIG;
      foot.position.x = sx * 0.17;
      foot.position.y += Math.min(0.34, Math.max(0, fy)) + lift * 0.1;
      foot.position.z += 0.12 - lift * 0.15;
      if (slip) { foot.position.y = 0.45 + Math.sin(now * 20 + h * 3) * 0.14; foot.position.z = -0.05; foot.rotation.x = Math.sin(now * 20 + h * 3) * 0.8; }
      if (won) { // stand up, then wave
        hand.position.lerp(spot.set(sx * 0.46, h ? 1.2 : 1.35 + Math.sin(party * 9 + h) * 0.12, 0.22), turn);
        if (up) foot.position.lerp(spot.set(sx * 0.11, 0.42, 0), up);
      }
    });
    p.head.rotation.x = won ? 0 : went === 'down' && !slip ? arc * 0.3 : -0.22; // looking up the wall
    p.head.rotation.y = slip ? 2.4 * smooth(clamp((now - reach[s].at) / 0.2)) : won ? p.head.rotation.y : -r * 0.2;
    p.face(slip ? 'ouch' : 'smile');

    flag.visible = won && turn > 0.5;
    prize.visible = !won;
    if (won) p.right.rotation.set(0, 0, Math.sin(party * 7) * 0.45);

    if (!own) return base;
    if (badged[s].step !== me.step) Object.assign(badged[s], { step: me.step, at: now });
    const size = g.winner !== null || me.step >= TOP ? 0 : (0.7 + 0.3 * pop(clamp((now - badged[s].at) / 0.35))) * (1 + Math.sin(now * 8) * 0.04);
    badge.rotation.z = -TURN[arrow(g, me.step)] * Math.PI / 2;
    badge.scale.setScalar(size * 0.32);
    disc.color.set(slip ? '#8d9bac' : COLORS[s]);

    look(s, turn, base - drop * 0.6 - dip * 0.6 + jump, slip ? Math.sin(now * 40) * 0.04 : sway * -0.4, won && turn > 0.5);
    return base;
  }

  // Their eyes follow just behind their head, turning round with them at the top, and their arms copy the climber's hands.
  function look(s, turn, y, shift, flying) {
    const { p, own } = towers[s], [main, mirror] = own, { position, rotation } = p.root;
    const ahead = Math.sin(rotation.y), deep = Math.cos(rotation.y);
    main.root.position.set(position.x + shift - ahead * BACK, y + EYE - 1.5, position.z - deep * BACK);
    main.root.rotation.y = mirror.root.rotation.y = rotation.y;
    mirror.root.position.copy(main.root.position);
    main.cam.rotation.x = 0.12 - 0.3 * turn;
    main.cam.rotation.y = Math.PI + (s ? 0.22 : -0.22) * (1 - turn); // a glance towards the rival
    p.root.updateWorldMatrix(true, false);
    for (const [e, hand] of [[main, p.right], [mirror, p.left]]) {
      e.root.updateWorldMatrix(true, false);
      e.root.worldToLocal(p.root.localToWorld(e.hand.position.copy(hand.position)));
      e.hand.position.x *= 0.8; // in from the shoulders, so both stay in view
    }
    const q = p.left.quaternion;
    main.hand.quaternion.copy(p.right.quaternion);
    mirror.hand.quaternion.set(q.x, -q.y, -q.z, q.w);
    main.flag.visible = flying;
  }

  const spot = new THREE.Vector3();

  return {
    begin(now) {
      clock = now;
      if (g.winner !== null) return;
      start(g, now);
      cpuAt.fill(null);
      for (const s of [0, 1]) cue(s);
      table.call('Climb!');
    },
    // A mouse has no travel, so where it points is the direction. A phone must swipe: its taps come with a delay of their own.
    swing(s, power, travel, now, lag) {
      if (!travel && lag !== table.delay) return say(s, 'Swipe', 'Follow the arrow');
      move(s, readDir(travel ?? [hands[s][0], hands[s][1], 0]), now);
    },
    update(now) {
      clock = now;
      if (g.winner !== null) return;
      for (const s of rocks(g, now, table.delay)) {
        slipped[s] = true;
        reach[s] = { at: now };
        say(s, 'Rockfall!', 'Keep climbing', 120);
        table.sound(120, 0.35, 0.25);
        table.shake();
      }
      for (const s of [0, 1]) {
        if (slipped[s] && now >= g.p[s].until) { slipped[s] = false; if (g.winner === null) cue(s); }
        const out = late(g, s, now - table.delay); // online, a flick arrives a moment late
        if (out) move(s, null, now, out);
        if (!isCpu(s)) continue;
        cpuAt[s] ??= now + pause();
        if (now < cpuAt[s]) continue;
        cpuAt[s] = now + pause();
        const want = arrow(g, g.p[s].step), bad = Math.random() < 0.08 / (table.difficulty ?? 1);
        const dir = bad ? DIRS[(DIRS.indexOf(want) + 1 + Math.floor(Math.random() * 3)) % 4] : want;
        table.aim(s, [dir === 'left' ? -0.6 : dir === 'right' ? 0.6 : 0, dir === 'down' ? 0.1 : dir === 'up' ? 0.95 : 0.6, 0.6]);
        move(s, dir, now);
      }
      const e = tick(g, now);
      if (e === 'sudden') { table.call('Next step wins!'); for (const s of [0, 1]) say(s, NAME[arrow(g, g.p[s].step)], 'Next step wins', 80); }
      if (e === 'over') finish();
    },
    // The winner gets a moment to celebrate first.
    result: () => (g.winner === null || clock - wonAt < 2.1 ? null : { winner: g.winner, text: `${g.p[g.winner].step} steps to ${g.p[1 - g.winner].step}` }),
    draw(x, now, view) {
      const k = 1 - Math.exp(-Math.min(0.1, now - (last ?? now)) * 12);
      last = now;
      const high = [0, 1].map(s => climb(s, now, k));
      for (const s of [0, 1]) drop(s, now);
      sun.target.position.y = (high[0] + high[1]) / 2 + 1;
      sun.position.copy(sun.target.position).add(sunFrom);
      render(scene, views.map(s => towers[s].own[0].cam), now);

      split(x, view, s => {
        const { badge, own } = towers[s], me = g.p[s], i = views.indexOf(s), mid = views.length > 1 ? 400 + i * 800 : 800;
        const size = views.length > 1 ? 1 : 1.3;
        if (g.winner !== null) {
          if (g.winner !== s) return;
          const t = now - wonAt; // confetti bursts up, then rains down
          for (let i = 0; i < 60; i++) {
            x.fillStyle = [COLORS[s], '#fff', '#7df5ef'][i % 3];
            x.fillRect(Math.sin(i * 2.4) * (60 + t * 260) * size, 420 - ((i % 7) * 70 + 380) * t + 420 * t * t, 12, 8 + 12 * Math.abs(Math.sin(now * 6 + i)));
          }
          return outlined(x, me.step === TOP ? 'Summit!' : 'Winner!', 0, 190, 72 * size, COLORS[s]);
        }
        if (me.step >= TOP) return;
        const [bx, by, m] = toStage(badge.getWorldPosition(spot), own[0].cam), r = 0.155 * m;
        outlined(x, now < me.until ? 'Slip!' : NAME[arrow(g, me.step)], bx - mid, by + r + 45 * size, 56 * size);
        if (typeof me.due === 'number') { // time left to make this move
          x.lineCap = 'round';
          for (const [color, width] of [[INK, 26], ['#fff', 14]]) {
            x.strokeStyle = color; x.lineWidth = width;
            x.beginPath(); x.arc(bx - mid, by, r, -Math.PI / 2, (clamp((me.due - now) / (me.shortcut ? QUICK : TIME)) * 2 - 0.5) * Math.PI); x.stroke();
          }
        }
        const alt = now >= me.until && fork(g, me);
        if (alt || me.shortcut) {
          x.save(); x.translate(0, 830); x.scale(size, size);
          x.fillStyle = INK; x.beginPath(); x.roundRect(-190, -42, 380, 84, 26); x.fill();
          text(x, alt ? 'Shortcut' : 'Quick! +2 steps', alt ? -44 : 0, 2, 36, COLORS[s]);
          if (alt) arrowChip(x, alt, 110, 0, 32);
          x.restore();
        }
        if (me.rockAt > now && me.step === me.rockStep) outlined(x, 'Rock! Move now', 0, 732, 48 * size);
        x.save(); x.translate(0, 134); x.scale(size, size);
        x.fillStyle = 'rgb(16 36 62 / .75)'; x.beginPath(); x.roundRect(-150, 0, 300, 92, 46); x.fill();
        text(x, 'Then', -82, 47, 36);
        for (const j of [1, 2]) if (me.step + j < TOP) arrowChip(x, arrow(g, me.step + j), -60 + j * 78, 46, 34);
        x.restore();
      }, views);
      const left = g.start === null ? LIMIT : Math.max(0, Math.ceil(LIMIT - (clock - g.start)));
      scoreboard(x, g.p.map(p => p.step), [nameOf(0), nameOf(1)], left);
    },
  };
}

function outlined(x, str, cx, cy, size, color = '#fff') {
  text(x, str, cx, cy + size * 0.08, size, INK);
  text(x, str, cx, cy, size, color);
}
