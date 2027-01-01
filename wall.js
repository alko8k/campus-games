import { TOP, LIMIT, TIME, QUICK, FALL, DIRS, readDir, newRace, start, arrow, fork, rocks, flick, late, tick } from './wall-rules.js';
import { split, scoreboard, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, eyes, model, paint, point, render, toStage } from './world.js';

export const TITLE = 'Climb the wall';
export const HOW = 'Flick or swipe the way the arrow points, fast, or slip. A shortcut gains two steps if the next flick is quick.';

const NAME = { up: 'Up', left: 'Left', right: 'Right', down: 'Dip' };
const TURN = { up: 0, right: 1, down: 2, left: 3 };
// Metres. A step is RISE of height; FLOOR is the top of the crash mat. AWAY is how far a climber's feet hang from the wall.
const RISE = 0.36, FLOOR = 0.3, HEIGHT = 12, REACHING = 0.32, AWAY = 0.46;
// The two climb near the shared edge, and the eyes sit a little behind the head, so the rival shows at the edge of view.
const TOWER = 2.06, LINE = 0.6, BACK = 0.55, EYE = 1.55, ARMS = 1.3;
const HANDS = 1.4; // hand holds, above the feet
const ROUTE = ['#2b57bd', '#c9482c'], SPARE = ['#e9eae8', '#5b636b', '#a9aeb0']; // the climber's own holds, and the rest

const clamp = v => Math.min(1, Math.max(0, v));
const smooth = v => v * v * (3 - 2 * v);
const pop = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2; // overshoots, then settles
// Hands and feet alternate: side h (0 left, 1 right) holds the highest level of its own parity.
const level = (step, h) => ((step - h) % 2 === 0 ? step : step - 1);
// How far out from the climber's line the holds of a level are. No two are quite alike.
const handOut = i => 0.25 + ((i + 8) * 37 % 7 - 3) * 0.018, footOut = i => 0.15 + ((i + 8) * 23 % 5 - 2) * 0.02;

export function create(table) {
  const { isCpu, nameOf, say, hands, views } = table, g = newRace((table.random() * 2 ** 32) | 0);
  const shown = [0, 0], cpuAt = [null, null], reach = [{ at: -9 }, { at: -9 }], slipped = [false, false];
  const limbs = [0, 1].map(() => [{ hand: -1, foot: 0, x: 0.25, fx: 0.12 }, { hand: 0, foot: 0, x: 0.25, fx: 0.12 }]); // eased levels, and how far out
  const badged = [{ step: -1, at: 0 }, { step: -1, at: 0 }];
  let clock = 0, last = null, wonAt = null;

  const scene = newScene({ sun: [3, 8, 9], focus: [0, 2, 0], reach: 6 });
  bay(scene);
  const sun = scene.children.find(o => o.isDirectionalLight), sunFrom = sun.position.clone().sub(sun.target.position);
  const put = (part, x, y, z) => { const m = model('wall', part); m.position.set(x, y, z); scene.add(m); return m; };

  // Every hold of one kind is drawn in one go.
  const spots = {}, place = (part, color, x, y, turn = 0, size = 1) => (spots[part] ||= []).push({ color, at: [x, y, 0.001], turn, size });
  function hang() {
    const at = new THREE.Object3D(), tint = new THREE.Color();
    for (const [part, list] of Object.entries(spots)) model('wall', part).traverse(o => {
      if (!o.isMesh) return;
      const all = new THREE.InstancedMesh(o.geometry, o.material, list.length);
      all.castShadow = all.receiveShadow = true;
      list.forEach((h, i) => {
        at.position.set(...h.at); at.rotation.z = h.turn; at.scale.setScalar(h.size); at.updateMatrix();
        all.setMatrixAt(i, at.matrix);
        if (o.material.name !== 'Bolt') all.setColorAt(i, tint.set(h.color));
      });
      scene.add(all);
    });
  }

  const towers = [0, 1].map(s => {
    const wx = s ? TOWER : -TOWER, cx = s ? LINE : -LINE, dir = s ? -1 : 1;
    for (let y = 0; y < HEIGHT; y += 3) put('Wall', wx, y, 0);
    put('Top', wx, HEIGHT, 0);
    put('Mat', wx, 0, 0);
    // The holds the climber uses, in their colour, then plain ones out to the sides.
    for (let i = -1; i <= TOP; i++) {
      const side = Math.abs(i % 2) ? 1 : -1, y = FLOOR + HANDS + i * RISE;
      if (y < HEIGHT - 0.1) place(`Hold${'ABCD'[(i * 3 + 4) % 4]}`, ROUTE[s], cx + side * handOut(i), y, ((i + 8) * 29 % 5 - 2) * 0.05);
      if (i > 0) place('HoldFoot', ROUTE[s], cx - side * footOut(i), FLOOR + i * RISE - 0.09);
    }
    for (let i = 0; i < 40; i++) place(`Hold${['A', 'B', 'C', 'D', 'Foot'][(i * 3 + s) % 5]}`, SPARE[(i * 7 + s) % 3], cx - dir * (0.95 + (i * 37 % 11) * 0.2), 0.7 + i * 0.28, i * 2.4, 0.9 + (i * 7 % 5) * 0.08);

    const p = person(s);
    scene.add(p.root);
    const flag = paint(model('wall', 'Flag'), 'Flag', COLORS[s]), prize = paint(put('Flag', cx - dir * 1.2, HEIGHT, -0.4), 'Flag', COLORS[s]);
    // Their own view: a camera with the badge for the next move held in front of it, and two arms, the left one a mirror image.
    let own = null, badge, disc;
    if (views.includes(s)) {
      own = [eyes(s, p, 78), eyes(s)];
      for (const e of own) scene.add(e.root);
      own[0].flag = flag.clone();
      badge = paint(model('wall', 'Badge'), 'Badge', COLORS[s]);
      badge.userData.only = s;
      badge.position.set(0, 0.05, -0.7);
      badge.traverse(o => { // drawn last and over everything, or an arm could cover it
        if (!o.isMesh) return;
        const back = o.material.name === 'Badge';
        o.castShadow = o.receiveShadow = false;
        o.renderOrder = back ? 2 : 3;
        o.material = Object.assign(o.material.clone(), { depthTest: false });
        if (back) disc = o.material;
      });
      own[0].cam.add(badge);
    }
    const rock = model('bay', 'Rock');
    rock.userData.only = s;
    scene.add(rock);
    return { p, rock, flag, prize, badge, disc, own, cx, dir };
  });
  hang();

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
    rock.scale.setScalar(t > 0 && t < 1 && g.winner === null ? 0.25 : 0);
    rock.position.set(cx - dir * (0.32 - 0.1 * fall) + (fall ? 0 : Math.sin(now * 60) * 0.02), FLOOR + Math.max(0, me.rockStep - 1) * RISE + EYE + 0.7 - 0.85 * fall * fall, 0.2 + fall * 0.85);
    rock.rotation.set(fall * 3, fall * 2, 0);
  }

  // Poses one climber, and their own view. Returns how high they are.
  function climb(s, now, k) {
    const { p, flag, prize, badge, disc, own, cx } = towers[s], me = g.p[s];
    const won = g.winner === s, slip = now < me.until;
    const party = won ? now - wonAt : 0;
    const up = won && me.step === TOP ? smooth(clamp((party - 0.15) / 0.6)) : 0; // the last heave onto the platform
    const cheer = won ? smooth(clamp((party - (up ? 0.7 : 0.15)) / 0.5)) : 0, turn = me.step === TOP ? cheer : 0; // only the top is flat enough to turn round on

    shown[s] += (me.step - shown[s]) * k;
    const t = clamp((now - reach[s].at) / REACHING), arc = Math.sin(t * Math.PI), went = reach[s].dir;
    const drop = slip ? Math.sin(clamp((me.until - now) / 0.6) * Math.PI) * 0.16 : 0, loose = Math.min(1, drop * 8);
    const climbY = FLOOR + Math.max(0, shown[s] - 1) * RISE;
    const base = climbY + (HEIGHT - climbY) * up, hanging = 1 - turn;
    const [r, u] = hands[s], swing = slip ? Math.sin(now * 8) : 0;
    const sway = slip ? swing * 0.05 : (went === 'left' ? -0.12 : went === 'right' ? 0.12 : 0) * arc + r * 0.14; // the body leans the way the phone does
    const dip = slip || up ? 0 : (went === 'down' ? arc * 0.14 : 0) + (0.6 - u) * 0.1;

    p.stand(now);
    p.root.position.set(cx, base, AWAY - (AWAY + 0.45) * up);
    p.root.rotation.y = Math.PI * hanging;
    p.body.position.x += sway * hanging;
    p.body.position.y -= 0.06 * hanging + drop + dip;
    p.body.position.z -= loose * 0.1;
    p.body.rotation.set((0.1 - loose * 0.2) * hanging, 0, -sway * 0.9 * hanging);

    [p.left, p.right].forEach((hand, h) => {
      const l = limbs[s][h], sx = h ? -1 : 1; // the model's own x
      const toHand = level(me.step, h), toFoot = Math.max(0, level(me.step, 1 - h));
      const lift = Math.min(1, Math.abs(toHand - l.hand) / 2), step = Math.min(1, Math.abs(toFoot - l.foot) / 2); // how far this limb still has to travel
      l.hand += (toHand - l.hand) * k; l.foot += (toFoot - l.foot) * k;
      l.x += (handOut(toHand) - l.x) * k; l.fx += ((toFoot ? footOut(toFoot) : 0.12) - l.fx) * k;
      // Fingers over the top edge of the hold, palm just below it. Past the last hold, the edge of the top does.
      hand.position.set(sx * l.x, Math.min(FLOOR + HANDS + l.hand * RISE, HEIGHT) - 0.035 - base, AWAY - 0.1 - Math.sin(lift * Math.PI) * 0.14);
      point(hand, [sx * 0.8, 0, -0.6]); // thumbs in, palms to the wall

      const foot = h ? p.footR : p.footL;
      foot.position.set(sx * l.fx, FLOOR + l.foot * RISE + 0.035 + Math.max(0, 1 - l.foot) * 0.045 - base, AWAY - 0.25 - Math.sin(step * Math.PI) * 0.1);
      foot.rotation.y = sx * 0.35;
      if (loose) { foot.position.lerp(spot.set(sx * 0.13, 0.04 + Math.sin(now * 13 + h * 2.5) * 0.07, 0.02 + Math.sin(now * 11 + h * 3) * 0.1), loose); foot.rotation.x = loose * 0.5; }
      if (!won) return;
      if (up) { foot.position.lerp(spot.set(sx * 0.11, 0.08, 0), up); foot.rotation.y *= 1 - up; }
      // The flag hand goes up in triumph. The other one keeps its hold, or waves from the top.
      if (h) { hand.position.lerp(spot.set(-0.34, up ? 1.5 : 1.62, up ? 0.3 : 0.12), cheer); if (cheer > 0.3) point(hand, [Math.sin(party * 5) * 0.25, 1, 0.1]); }
      else if (up) { hand.position.lerp(spot.set(0.42, 1.55 + Math.sin(party * 7) * 0.05, 0.2), cheer); point(hand, [0.8 * hanging, turn, -0.6 * hanging]); }
    });
    p.head.rotation.x = (slip ? 0.15 : went === 'down' ? arc * 0.3 - 0.3 : -0.3) * hanging; // looking up the wall
    if (!turn) p.head.rotation.y = slip ? 0.5 * swing : -r * 0.4;
    p.face(slip ? 'ouch' : 'smile');

    if (cheer > 0.3 && !flag.parent) { p.right.add(flag); own?.[0].hand.add(own[0].flag); }
    prize.visible = !won;

    if (!own) return base;
    if (badged[s].step !== me.step) Object.assign(badged[s], { step: me.step, at: now });
    const size = g.winner !== null || me.step >= TOP ? 0 : (0.7 + 0.3 * pop(clamp((now - badged[s].at) / 0.35))) * (1 + Math.sin(now * 8) * 0.04);
    badge.rotation.z = -TURN[arrow(g, me.step)] * Math.PI / 2;
    badge.scale.setScalar(size * 0.32);
    disc.color.set(slip ? '#8b9093' : COLORS[s]);

    look(s, turn, base - drop - dip * 0.6, sway * 0.5 * hanging);
    return base;
  }

  // Their eyes follow just behind their head, turning round with them at the top, and their arms copy the climber's hands.
  // The arms are a little larger than life, to reach the wall from back there.
  function look(s, turn, y, shift) {
    const { p, own } = towers[s], { position, rotation } = p.root, back = BACK * (1 - turn) - 0.1 * turn, size = ARMS + (1 - ARMS) * turn;
    own.forEach((e, i) => {
      const arms = e.hand.parent, hand = i ? p.left : p.right, q = hand.quaternion;
      e.root.position.set(position.x + shift - Math.sin(rotation.y) * back, y, position.z - Math.cos(rotation.y) * back);
      e.root.rotation.y = rotation.y;
      arms.scale.set(i ? -size : size, size, size);
      arms.position.set(0, (EYE - 0.32 - 1.43 * size) * (1 - turn), 0.2 * (1 - turn) - 0.1 * turn);
      p.root.updateWorldMatrix(true, false);
      arms.updateWorldMatrix(true, false);
      arms.worldToLocal(p.root.localToWorld(e.hand.position.copy(hand.position)));
      e.hand.quaternion.set(q.x, i ? -q.y : q.y, i ? -q.z : q.z, q.w);
      if (turn) { e.hand.position.lerp(spot.set(-0.3, i ? 1.42 : 1.16, i ? 0.46 : 0.5), turn); e.hand.rotateX(i ? 0 : 0.35 * turn); } // held out where they can be seen
    });
    const { cam } = own[0];
    cam.position.set(0, EYE, 0);
    cam.rotation.x = 0.1 - 0.2 * turn;
    cam.rotation.y = Math.PI + (s ? 1 : -1) * (views.length > 1 ? 0.28 : 0.46) * (1 - turn); // a glance towards the rival
    cam.rotation.z = -shift * 0.4;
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
