import { newShootout, shoot, tick, hoopAt, FLIGHT, IN, golden } from './hoops-rules.js';
import { scoreboard, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, model, point, camera, render, toStage } from './world.js';

export const TITLE = 'Basketball';
export const HOW = 'Tilt to aim, flick to shoot: three in a row earns extra, a miss reloads slower.';

// Metres. WIDE turns a rules position (-1 to 1) into a sideways distance at the hoop.
const WIDE = 1.2, RIM = 2.45, HOOPZ = -1.2, FEET = 1.4, BALL = 0.18, DOTS = 10;
const clamp = v => Math.max(-1, Math.min(1, v));

export function create(table) {
  const { isCpu, say, hands } = table;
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
    cpuError = (Math.random() - 0.5) * 0.46 / (table.difficulty ?? 1);
  }

  const scene = newScene({ focus: [0, 1, 0], reach: 4.2 }), cam = camera(45, [0.05, 2.15, 5.1], [0, 1.5, -1.2]);
  bay(scene, { firs: [[-4.6, -10, 1.15], [5, -11, 1.3], [-7, -13, 1.5], [7.5, -14, 1.1]] });
  scene.add(model('hoops', 'Court'));
  const dotShape = new THREE.SphereGeometry(1, 12, 8);
  const sides = [0, 1].map(s => {
    const half = new THREE.Group(), p = person(s), stand = model('hoops', 'Stand'), net = model('hoops', 'Net');
    const held = model('hoops', 'Ball'), thrown = model('hoops', 'Ball');
    const paint = new THREE.MeshBasicMaterial({ color: COLORS[s], toneMapped: false });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc323, metalness: 0.55, roughness: 0.24, emissive: 0x674300 });
    function coat(ball) {
      const panels = [];
      ball.traverse(m => { if (m.isMesh) panels.push([m, m.material]); });
      return on => { for (const [m, original] of panels) m.material = on ? gold : original; };
    }
    const dots = Array.from({ length: DOTS }, (_, i) => {
      const d = new THREE.Mesh(dotShape, paint);
      d.scale.setScalar(0.042 - i * 0.0022);
      return d;
    });
    half.userData.only = s;
    p.root.rotation.y = Math.PI;
    half.add(p.root, stand, net, held, thrown, ...dots);
    scene.add(half);
    return { p, stand, net, held, thrown, dots, coatHeld: coat(held), coatThrown: coat(thrown) };
  });

  // Where the player stands for an aim, and where the ball leaves their hand.
  const stance = aim => aim * 0.5 - 0.42;
  const release = aim => [stance(aim) + 0.45, 1.85, FEET - 0.25];

  // A point q of the way (0 to 1) along the arc from the hand to (tx, rim).
  function arc(out, aim, tx, q) {
    const [x, y, z] = release(aim);
    return out.set(x + (tx - x) * q, y + (RIM + 0.06 - y) * q + Math.sin(q * Math.PI) * 0.75, z + (HOOPZ - z) * q);
  }

  // The ball in the air, then dropping through the net or bouncing off the rim.
  function fly(ball, shot, hx, age) {
    const p = age / FLIGHT, late = age - FLIGHT, made = shot.off < IN;
    const then = hoopAt(g, shot.land) * WIDE, miss = shot.aim * WIDE - then, away = Math.sign(miss) || 1;
    // A miss is drawn at least on the rim, so it never looks like it went in.
    const tx = made ? then : then + away * Math.max(0.36, Math.abs(miss));
    ball.visible = age >= 0 && late < 0.6;
    ball.rotation.set(-age * 9, 0, 0);
    if (p <= 1) return arc(ball.position, shot.aim, tx, p);
    if (made) return ball.position.set(hx, late < 0.22 ? RIM + 0.06 - late * 2.6 : Math.max(BALL, RIM - 0.51 - (late - 0.22) * 5), HOOPZ);
    // Wide of the rim there is nothing to hit, so it just drops past.
    if (Math.abs(miss) > 0.6) return ball.position.set(tx, RIM + 0.06 - late * 3 - late * late * 5, HOOPZ - late * 1.5);
    ball.position.set(tx + away * late * 1.3, RIM + 0.06 + late * 2.4 - late * late * 7, HOOPZ + late * 0.9);
  }

  function pose(s, now) {
    const { p, stand, net, held, thrown, dots } = sides[s], shot = g.shots[s];
    const age = shot ? now - shot.at : 9, late = age - FLIGHT, made = shot && shot.off < IN;
    const aim = aimOf(s), hx = hoopAt(g, now) * WIDE, px = stance(aim);
    stand.position.set(hx, 0, HOOPZ);

    // The net stretches as the ball drops through, then swings; a miss just rattles the rim.
    const swing = made && late > 0 && late < 1.2 ? Math.exp(-late * 3.5) : 0;
    net.position.set(hx, RIM, HOOPZ);
    net.scale.set(1 - swing * 0.15, 1 + swing * 0.6 * Math.cos(late * 14), 1 - swing * 0.15);
    net.rotation.z = swing * 0.3 * Math.sin(late * 17);
    if (shot && !made && late > 0 && late < 0.5) stand.position.x = net.position.x += Math.sin(late * 70) * 0.03 * (0.5 - late);

    const up = age < 0.45 ? Math.sin(age / 0.45 * Math.PI) : 0; // jump and follow-through
    const cheer = made && now < celebrateUntil && shot.land >= g.end ? Math.abs(Math.sin(late * 8)) : made && late > 0.1 && late < 1 ? Math.abs(Math.sin((late - 0.1) / 0.9 * Math.PI * 2)) : 0;
    const sad = shot && !made && late > 0 && late < 1 ? Math.sin(late * Math.PI) : 0;
    p.stand(now);
    p.face(sad ? 'ouch' : 'smile');
    p.root.position.set(px, up * 0.22 + cheer * 0.16, FEET);
    p.body.rotation.y = -aim * 0.2;
    p.head.rotation.y = -aim * 0.25 + Math.sin(late * 14) * sad * 0.35;
    p.head.rotation.x = sad * 0.3 - up * 0.15;
    p.body.rotation.x = sad * 0.12;
    p.footL.position.y += up * 0.07; p.footR.position.y += up * 0.03;
    // Hands are in the player's own space, where -x is their right.
    const through = age < 0.7 ? Math.sin(Math.min(1, age / 0.3) * Math.PI / 2) * Math.min(1, (0.7 - age) / 0.25) : 0;
    p.right.position.set(-0.46 + through * 0.08, 1.12 + through * 0.72 + cheer * 0.45 - sad * 0.3, 0.18 + through * 0.22);
    p.left.position.set(0.4, 0.82 + through * 0.6 + cheer * 0.85 - sad * 0.15, 0.1 + through * 0.3);
    const [r, u, f] = hands[s];
    point(p.right, [r, u + 0.3 - through * 0.5, f + through * 0.7]);

    // A new ball pops into the hand when they can shoot again.
    const fresh = now - g.ready[s];
    sides[s].coatHeld(golden(g, s));
    sides[s].coatThrown(shot?.gold);
    held.visible = fresh >= 0;
    held.position.set(0, BALL + 0.05, 0).applyQuaternion(p.right.quaternion).add(p.right.position);
    p.root.updateMatrixWorld();
    p.root.localToWorld(held.position);
    held.scale.setScalar(Math.min(1, 0.4 + fresh * 5));
    held.rotation.set(0.5, aim * 1.5, 0.3);

    thrown.visible = false;
    if (shot) fly(thrown, shot, hx, age);
    dots.forEach((d, i) => { d.visible = fresh >= 0; arc(d.position, aim, aim * WIDE, 0.03 + (i + (now * 1.5) % 1) * 0.08); });
  }

  // Points pop up beside the hoop.
  function pop(x, s, now) {
    const won = popups[s], old = won ? now - won.at : 9;
    if (golden(g, s) && now >= g.ready[s]) {
      x.fillStyle = '#ffcf34';
      x.beginPath(); x.roundRect(s * 800 + 292, 750, 216, 52, 16); x.fill();
      text(x, 'Gold ball +2', s * 800 + 400, 776, 30, INK);
    }
    if (g.streak[s] >= 2) {
      const cx = s * 800 + 400;
      x.fillStyle = INK;
      x.beginPath(); x.roundRect(cx - 138, 132, 276, 46, 18); x.fill();
      text(x, g.streak[s] === 2 ? 'Next basket +1' : `${g.streak[s]} in a row  •  +1`, cx, 156, 26, COLORS[s]);
    }
    if (old >= 1.1) return;
    const hx = hoopAt(g, now) * WIDE, str = won.str;
    const [px, py] = toStage([hx - (Math.sign(hx) || 1) * 0.75, RIM - 0.35 + old * 0.4, HOOPZ], cam, s);
    x.font = "800 48px ui-rounded, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 14; x.strokeStyle = INK; x.lineJoin = "round";
    const center = Math.max(s * 800 + 170, Math.min(s * 800 + 630, px));
    x.strokeText(str, center, py); text(x, str, center, py, 48, COLORS[s]);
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
        popups[side] = { str: points ? str : miss, at: now };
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
      render(scene, [cam, cam], now);
      x.fillStyle = INK; x.fillRect(796, view.T, 8, view.B - view.T);
      for (const s of [0, 1]) pop(x, s, now);
      scoreboard(x, g.score, [table.nameOf(0), table.nameOf(1)], Math.max(0, Math.ceil(g.end - (shown ? clock : now))));
      g = shown;
    },
  };
}
