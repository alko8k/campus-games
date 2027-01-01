import { newShootout, shoot, tick, hoopAt, golden, FLIGHT, IN } from './hoops-rules.js';
import { split, scoreboard, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, eyes, model, paint, render, toStage } from './world.js';

export const TITLE = 'Basketball';
export const HOW = 'Tilt to aim, flick to shoot: three in a row earns extra, a miss reloads slower.';

// Metres. WIDE turns a rules position (-1 to 1) into a sideways distance at the hoop.
const WIDE = 0.9, RIM = 3.05, HOOPZ = -1.6, BALL = 0.12, DOTS = 10;
// Each player has a lane. You stand at FEET; your rival is drawn further forward, at SEEN, so you can watch them.
const LANE = [-0.95, 0.95], FEET = 3.1, SEEN = -0.3, TURN = 0.12;
const clamp = v => Math.max(-1, Math.min(1, v)), mix = (a, b, k) => a + (b - a) * k;
const ease = k => { const v = Math.max(0, Math.min(1, k)); return v * v * (3 - 2 * v); };

export function create(table) {
  const { isCpu, say, hands, views } = table;
  const aimOf = s => clamp(hands[s][0] / 0.5);
  const history = [[], []], popups = [null, null];
  let celebrateUntil = 0, g = null, clock = 0, warned = false, cpuAt = null, cpuError = 0;

  function swing(side, power, travel, now) {
    if (!g || (travel && !table.touch?.(side) && Math.abs(travel[0]) > 0.75)) return;
    // Flicking disturbs the aim, so use where the hand pointed just before.
    const before = travel && !table.touch?.(side) && history[side].findLast(h => h.at <= now - 0.1);
    if (!shoot(g, side, before ? before.aim : aimOf(side), now)) return;
    table.sound(500 + power * 200, 0.25);
  }

  function computer(now) {
    const s = [0, 1].find(isCpu);
    if (s === undefined) return;
    cpuAt ??= now + (1.3 + Math.random() * 0.6) / (table.difficulty ?? 1);
    // One error per shot, so the hand holds still on it instead of jittering.
    const r = clamp(hoopAt(g, Math.max(now, cpuAt) + FLIGHT) + cpuError) * 0.5;
    table.aim(s, [r, 0.6, Math.sqrt(0.64 - r * r)]);
    if (now < cpuAt || now < g.ready[s]) return;
    shoot(g, s, aimOf(s), now);
    cpuAt = null;
    cpuError = (Math.random() - 0.5) * 0.5 / (table.difficulty ?? 1);
  }

  const scene = newScene({ focus: [0, 1, 0], reach: 4.2 });
  bay(scene);
  scene.add(model('hoops', 'Court'));
  const dotShape = new THREE.SphereGeometry(1, 12, 8);
  const group = only => { const o = new THREE.Group(); o.userData.only = only; return o; };
  const sides = [0, 1].map(s => {
    const p = person(s), stand = paint(model('hoops', 'Stand'), 'Mine', COLORS[s]), net = model('hoops', 'Net');
    const eye = views.includes(s) ? eyes(s, p, 62) : null;
    const held = model('hoops', 'Ball'), ownHeld = model('hoops', 'Ball'), mine = model('hoops', 'Ball'), theirs = model('hoops', 'Ball');
    const dotPaint = new THREE.MeshBasicMaterial({ color: COLORS[s], toneMapped: false });
    const gold = new THREE.MeshStandardMaterial({ color: 0xc09a50, metalness: 0.75, roughness: 0.3 });
    function coat(ball) {
      let panels;
      ball.traverse(o => { if (o.isMesh && o.material.name === 'Leather') panels = o; });
      const plain = panels.material;
      return on => { panels.material = on ? gold : plain; };
    }
    const dots = Array.from({ length: DOTS }, (_, i) => {
      const d = new THREE.Mesh(dotShape, dotPaint);
      d.scale.setScalar(0.02 + i * 0.0035); // further ones are bigger, so they look alike
      return d;
    });
    p.root.rotation.y = Math.PI;
    p.root.add(held);
    if (eye) {
      eye.root.position.set(LANE[s], 0, FEET);
      eye.root.rotation.y = Math.PI + (s ? TURN : -TURN); // turned a little towards the rival
      const yours = group(s);
      yours.add(ownHeld);
      eye.root.add(yours);
      scene.add(eye.root);
    }
    // Your own shot leaves from your hand; your rival sees it leave from theirs.
    const own = group(s), other = group(1 - s);
    own.add(mine, ...dots);
    other.add(theirs);
    scene.add(p.root, stand, net, own, other);
    return { p, eye, stand, net, held, ownHeld, mine, theirs, dots, coatHeld: [held, ownHeld].map(coat), coatThrown: [mine, theirs].map(coat) };
  });

  const UP = new THREE.Vector3(0, 1, 0), from = new THREE.Vector3();
  const standing = (s, aim) => LANE[s] * 0.5 + aim * 0.3; // how far across your rival sees you
  const ownBall = aim => [-0.15 - aim * 0.1, 1.38, 0.6]; // in front of your own eyes, before the shot
  // Where the ball leaves the hand: in your own eyes, or (seen = true) as your rival sees you.
  function release(s, aim, seen) {
    if (seen) return from.set(standing(s, aim), 1.3, SEEN - 0.42);
    const { root } = sides[s].eye;
    return from.set(...ownBall(aim)).applyAxisAngle(UP, root.rotation.y).add(root.position);
  }

  // A point q of the way (0 to 1) along the arc from the hand to (tx, rim).
  function arc(out, { x, y, z }, tx, q) {
    return out.set(x + (tx - x) * q, y + (RIM + 0.06 - y) * q + Math.sin(q * Math.PI) * 0.75, z + (HOOPZ - z) * q);
  }

  // The ball in the air, then dropping through the net or bouncing off the rim.
  function fly(ball, start, s, shot, hx, age) {
    const p = age / FLIGHT, late = age - FLIGHT, made = shot.off < IN;
    const slide = hoopAt(g, shot.land) * WIDE, then = LANE[s] + slide, miss = shot.aim * WIDE - slide, away = Math.sign(miss) || 1;
    // A miss is drawn at least on the rim, so it never looks like it went in.
    const tx = made ? then : then + away * Math.max(0.27, Math.abs(miss));
    ball.visible = age >= 0 && late < 0.6;
    ball.rotation.set(-age * 9, 0, 0);
    if (p <= 1) return arc(ball.position, start, tx, p);
    if (made) return ball.position.set(hx, late < 0.22 ? RIM + 0.06 - late * 2.6 : Math.max(BALL, RIM - 0.51 - (late - 0.22) * 5), HOOPZ);
    // Wide of the rim there is nothing to hit, so it just drops past.
    if (Math.abs(miss) > 0.6) return ball.position.set(tx, RIM + 0.06 - late * 3 - late * late * 5, HOOPZ - late * 1.5);
    ball.position.set(tx + away * late * 1.3, RIM + 0.06 + late * 2.4 - late * late * 7, HOOPZ + late * 0.9);
  }

  function pose(s, now) {
    const { p, eye, stand, net, held, ownHeld, mine, theirs, dots } = sides[s], shot = g.shots[s];
    const age = shot ? now - shot.at : 9, late = age - FLIGHT, made = shot && shot.off < IN;
    const aim = aimOf(s), hx = LANE[s] + hoopAt(g, now) * WIDE;
    stand.position.set(hx, 0, HOOPZ);

    // The net stretches as the ball drops through, then swings; a miss just rattles the rim.
    const swing = made && late > 0 && late < 1.2 ? Math.exp(-late * 3.5) : 0;
    net.position.set(hx, RIM, HOOPZ);
    net.scale.set(1 - swing * 0.15, 1 + swing * 0.6 * Math.cos(late * 14), 1 - swing * 0.15);
    net.rotation.z = swing * 0.3 * Math.sin(late * 17);
    if (shot && !made && late > 0 && late < 0.5) stand.position.x = net.position.x += Math.sin(late * 70) * 0.03 * (0.5 - late);

    const jump = age < 0.5 ? Math.sin(age / 0.5 * Math.PI) : 0;
    const cheer = made && now < celebrateUntil && shot.land >= g.end ? Math.abs(Math.sin(late * 8)) : made && late > 0.1 && late < 1 ? Math.sin((late - 0.1) / 0.9 * Math.PI) : 0;
    const sad = shot && !made && late > 0 && late < 1 ? Math.sin(late * Math.PI) : 0;
    const through = age < 0.75 ? Math.sin(Math.min(1, age / 0.16) * Math.PI / 2) * Math.min(1, (0.75 - age) / 0.3) : 0; // arms up after the ball, then down
    const fresh = now - g.ready[s], ready = ease(fresh / 0.25), low = (1 - ready) * (1 - through); // the next ball is brought up from the waist
    const tall = Math.max(through, cheer), [r, u] = hands[s];
    p.stand(now);
    p.face(sad ? 'ouch' : 'smile');
    p.root.position.set(standing(s, aim), jump * 0.24 + cheer * 0.06, SEEN);
    p.footL.position.set(0.15, 0.08 + jump * 0.05, -0.06); p.footR.position.set(-0.15, 0.08 + jump * 0.02, 0.1);
    p.footL.rotation.set(jump * 0.7, 0.15, 0); p.footR.rotation.set(jump * 0.6, -0.15, 0);
    p.body.position.y -= 0.09 * (1 - tall);
    p.body.rotation.set(0.14 * (1 - tall) + sad * 0.14, -aim * 0.2, 0);
    p.head.rotation.set(sad * 0.4 - 0.22 * (1 - sad), -aim * 0.25, 0); // eyes on the rim
    // Both hands hold the ball at the chest, tilting with the phone, then push it up; the shooting hand stays high. -x is their right.
    const bx = -r * 0.16, by = 1.28 + (u - 0.6) * 0.1 - low * 0.32, roll = r * 0.5;
    held.position.set(bx, by, 0.42);
    p.right.position.set(mix(bx - BALL - 0.01, -0.2, tall), mix(by - 0.03, 1.98, tall) - sad * 0.1, mix(0.38, 0.3, through));
    p.left.position.set(mix(bx + BALL + 0.01, 0.24, tall), mix(by - 0.03, 1.8 + cheer * 0.18, tall) - sad * 0.1, mix(0.38, 0.24, through));
    p.right.rotation.z = roll - through * 1.2; p.left.rotation.z = roll; // the palm follows the ball out

    for (const coat of sides[s].coatHeld) coat(golden(g, s));
    for (const coat of sides[s].coatThrown) coat(shot?.gold);
    held.visible = fresh >= 0;
    held.rotation.set(0.3, 0, roll);

    mine.visible = theirs.visible = false;
    if (shot) fly(theirs, release(s, shot.aim, true), s, shot, hx, age);
    dots.forEach(d => { d.visible = !!eye && fresh >= 0; });
    if (!eye) return;
    const [ox, oy, oz] = ownBall(aim);
    eye.hold([ox - 0.128, oy + 0.01 + through * 0.24 + cheer * 0.1 - low * 0.35, oz - 0.05 + through * 0.08], [0, 1, 0]);
    eye.hand.rotation.z = roll - through * 1.2;
    ownHeld.visible = fresh >= 0;
    ownHeld.position.set(ox, oy + (u - 0.6) * 0.1 - low * 0.35, oz);
    ownHeld.rotation.set(0.3, 0, roll);
    eye.cam.position.y = 1.56 + jump * 0.14 + cheer * 0.03;
    eye.cam.rotation.x = 0.19 - sad * 0.05;
    if (shot) fly(mine, release(s, shot.aim), s, shot, hx, age);
    dots.forEach((d, i) => arc(d.position, release(s, aim), LANE[s] + aim * WIDE, 0.06 + (i + (now * 1.5) % 1) * 0.092));
  }

  // What your next ball is worth, in your own view only.
  function bonus(x, s, now) {
    if (golden(g, s) && now >= g.ready[s]) {
      x.fillStyle = '#ffcf34';
      x.beginPath(); x.roundRect(-108, 824, 216, 52, 16); x.fill();
      text(x, 'Gold ball +2', 0, 851, 30, INK);
    }
    if (g.streak[s] >= 2) {
      x.fillStyle = INK;
      x.beginPath(); x.roundRect(-138, 132, 276, 46, 18); x.fill();
      text(x, g.streak[s] === 2 ? 'Next basket +1' : `${g.streak[s]} in a row  •  +1`, 0, 156, 26, COLORS[s]);
    }
  }

  // Points pop up above the hoop, kept inside `half`, the view through `cam`.
  function pop(x, s, now, cam, half) {
    const won = popups[s], old = won ? now - won.at : 9;
    if (old >= 1.1) return;
    const str = won.miss && s !== cam.userData.side ? 'Miss' : won.str, size = s === cam.userData.side ? 72 : 46;
    const [px, py] = toStage([LANE[s] + hoopAt(g, now) * WIDE, RIM + 0.98 + old * 0.1, HOOPZ], cam);
    text(x, '', 0, 0, size); x.lineWidth = 14; x.strokeStyle = INK; x.lineJoin = "round"; // sets the font, so it can be measured
    const mid = views.length > 1 ? 400 + cam.userData.half * 800 : 800, room = x.measureText(str).width / 2 + 20;
    const cx = Math.max(half.L + room, Math.min(half.R - room, px - mid));
    x.strokeText(str, cx, py); text(x, str, cx, py, size, COLORS[s]);
  }

  return {
    begin(now) {
      if (!g) g = newShootout(now);
      // A resume keeps both in-flight shots on the paused match clock.
      clock = now; cpuAt = null;
      for (const s of [0, 1]) say(s, 'Shoot!', 'Tilt to aim, flick to shoot');
    },
    swing,
    update(now) {
      clock = now;
      for (const s of [0, 1]) {
        history[s].push({ at: now, aim: aimOf(s) });
        while (history[s][0].at < now - 0.5) history[s].shift();
      }
      computer(now);
      if (now < celebrateUntil && g.shots.every(shot => !shot || shot.scored)) return;
      const e = tick(g, now);
      if (e?.type === 'shot') {
        const { side, points, swish, streak } = e, str = `${swish && points ? 'Swish! ' : ''}+${points}`;
        const shot = g.shots[side];
        if (points && shot.land >= g.end) {
          celebrateUntil = now + 1.35;
          table.call('At the buzzer!');
          table.shake();
          say(1 - side, 'At the buzzer!', table.nameOf(side));
        }
        const miss = shot.aim < hoopAt(g, shot.land) ? 'Aim right' : 'Aim left';
        popups[side] = { str: points ? str : miss, miss: !points, at: now };
        say(side, points ? str : 'Miss', !points ? 'Slower reload' : streak >= 3 ? `${streak} in a row!` : '', points ? 60 : 150);
        table.sound(points ? 500 + points * 120 : 180, 0.3, 0.2);
        if (swish) table.shake();
      } else if (e?.type === 'overtime') {
        warned = false;
        table.call('Overtime!');
      }
      if (!warned && !g.over && g.end - now <= 5 && g.end > now) { warned = true; table.call('5 seconds!'); }
    },
    result: () => (!g?.over ? null : { winner: g.winner, text: `${Math.max(...g.score)} to ${Math.min(...g.score)}` }),
    draw(x, now, view) {
      // Before the first begin there is no game yet, so show one standing still.
      const shown = g;
      g ??= newShootout(now);
      pose(0, now); pose(1, now);
      render(scene, views.map(s => sides[s].eye.cam), now);
      split(x, view, (v, half) => { bonus(x, v, now); for (const s of [1 - v, v]) pop(x, s, now, sides[v].eye.cam, half); }, views);
      scoreboard(x, g.score, [table.nameOf(0), table.nameOf(1)], Math.max(0, Math.ceil(g.end - (shown ? clock : now))));
      g = shown;
    },
  };
}
