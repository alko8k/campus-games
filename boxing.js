import { newGame, stamina, COST, startRound, punch, tick, LAND, RECOVER, HEALTH, ROUND } from './boxing-rules.js';
import { split, scoreboard, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, eyes, model, paint, point, render, toStage } from './world.js';

export const TITLE = 'Boxing';
export const HOW = 'Flick up to break a guard. Mix left, middle and right to combo. Tilt briefly to dodge. Rushed punches are weak.';

const REST = [0, 0.6, 0.8], PUNCHES = [[-1, 0, 0], null, [1, 0, 0]];
const FLOOR = 0.2, APART = 0.75, BIG = 1.35, OWN = 0.8, KNUCKLES = 0.3; // ring canvas height, half the gap, glove sizes (theirs, yours) and length
const UP = new THREE.Vector3(0, 1, 0);

export function create(table) {
  const { hands, isCpu, nameOf, say, aim, views } = table, g = newGame();
  const thrown = [null, null], hurt = [null, null], downAt = [null, null];
  const shown = [0, 0], fall = [0, 0]; // for drawing: smoothed lean and knockdown
  const nextPunch = [null, null], dodge = [null, null];
  let begun = false, drawnAt = 0, replay = null;
  const replayLength = 1.85;

  function swing(s, power, travel, now) {
    if (!punch(g, s, travel, now)) {
      if (g.nextAt === null && !g.punch[s] && now >= g.freeAt[s] && stamina(g, s, now) < COST) say(s, 'Rest', 'Let the blue bar refill');
      return;
    }
    const again = thrown[s]?.dir === g.punch[s].dir;
    thrown[s] = { ...g.punch[s] };
    table.sound(260 + power * 120, 0.2, 0.06);
    // The computer sees some punches coming, more so when you repeat yourself.
    const d = 1 - s;
    if (isCpu(d) && Math.random() < (again ? 0.45 : 0.15) * (table.difficulty ?? 1)) dodge[d] = { way: thrown[s].dir || (Math.random() < 0.5 ? -1 : 1), until: now + LAND + 0.15 };
  }

  function computer(now) {
    for (const s of [0, 1]) {
      if (!isCpu(s)) continue;
      // Attacker's left is our right, so leaning "the same number" as the punch direction gets away from it.
      const way = dodge[s] && now < dodge[s].until ? dodge[s].way : 0;
      aim(s, way ? [way * 0.6, 0.6, 0.53] : REST);
      nextPunch[s] ??= now + (1.4 + Math.random() * 1.5) / (table.difficulty ?? 1);
      // Jump on a rival who has just missed.
      if (now < g.open[1 - s]) nextPunch[s] = Math.min(nextPunch[s], now + 0.4);
      if (now >= nextPunch[s]) {
        nextPunch[s] = now + (1.4 + Math.random() * 1.5) / (table.difficulty ?? 1);
        swing(s, Math.random(), g.guard[1 - s] && Math.random() < 0.5 ? [0, 1, 0] : PUNCHES[Math.floor(Math.random() * 3)], now);
      }
    }
  }

  function announce() {
    table.call(`Round ${g.round}`);
    for (const s of [0, 1]) say(s, `Round ${g.round}`, 'Flick to punch, tilt to dodge');
  }

  function update(now) {
    if (replay && now - replay.at >= replayLength) replay = null;
    if (replay && g.winner !== null) return;
    computer(now);
    for (const e of tick(g, hands, now)) {
      const s = e.by, d = 1 - s, w = e.winner;
      if (e.type === 'hit') {
        hurt[d] = { at: now, dir: e.dir, big: e.power === 2 || e.uppercut, uppercut: e.uppercut };
        if (e.combo > 1) table.call(`${nameOf(s)} • ${e.combo} hit combo!`);
        say(s, e.combo > 1 ? `${e.combo} hit combo` : 'Pow!', e.counter ? 'Counter!' : e.power === 2 ? 'Double!' : e.power < 1 ? 'Guarded' : e.rushed ? 'Too rushed' : '', 40);
        say(d, 'Ouch', '', e.power === 2 ? 150 : 80);
        if (e.power === 2 || e.counter) table.shake();
        table.sound(e.power < 1 ? 200 : 130, 0.4, 0.15);
      } else if (e.type === 'miss') {
        say(s, 'Missed', 'You are open', 80);
        say(d, 'Dodged!', '+12 stamina • Counter now', 30);
        table.sound(520, 0.15, 0.08);
      } else if (e.type === 'round' || e.type === 'over') {
        if (!g.health[1 - w]) {
          downAt[1 - w] = now;
          replay = { at: now, by: w, release: thrown[w].at };
        }
        table.call(e.type === 'over' ? `${nameOf(w)} wins!` : `${nameOf(w)} takes the round`);
        say(w, 'You win!', e.type === 'over' ? 'Champion' : 'That round', 60);
        say(1 - w, 'So close', e.type === 'over' ? 'Good fight' : 'Next round soon', 150);
        table.sound(660, 0.4, 0.4);
      } else if (e.type === 'sudden') {
        table.call('Next hit wins!');
        for (const p of [0, 1]) say(p, 'Next hit wins', '', 100);
      } else {
        downAt.fill(null);
        announce();
      }
    }
  }

  // Side 0 stands at -x facing +x, so the two views look opposite ways: mountains and firs go on both sides.
  const scene = newScene({ sun: [0, 9, 6], focus: [0, 0.8, 0], reach: 3.6 });
  bay(scene, { turn: -Math.PI / 2, around: true, firs: [[11, -8.5, 1.4], [13, -5.5, 1.1], [12.5, 6, 1.25], [10.5, 9, 1.5]] });
  scene.add(model('boxing', 'Ring'));

  const people = [0, 1].map(person);
  const fit = (hand, s, size, flip = 1) => {
    hand.traverse(o => { if (o.isMesh) o.visible = false; }); // the bare hand would poke out
    const glove = paint(model('boxing', 'Glove'), 'Glove', COLORS[s]);
    glove.scale.set(size * flip, size, size); // thumbs point inwards
    hand.add(glove);
  };
  people.forEach((p, s) => { fit(p.right, s, BIG); fit(p.left, s, BIG, -1); });
  // Your own left arm is a second right arm, mirrored.
  const own = views.map(s => {
    const e = eyes(s, people[s]), other = eyes(s);
    for (const o of [e, other]) fit(o.hand, s, OWN);
    other.root.scale.x = -1;
    e.root.add(other.root);
    return { ...e, other };
  });
  for (const { root } of [...people, ...own]) { root.rotation.order = 'YXZ'; scene.add(root); }

  // A star burst by the head of whoever is hit, for the other player to see.
  const stars = people.map((_, s) => {
    const star = model('boxing', 'Star');
    star.traverse(o => { o.castShadow = o.receiveShadow = false; });
    star.userData.only = 1 - s;
    scene.add(star);
    return star;
  });

  const aimAt = new THREE.Vector3(), way = new THREE.Vector3(), quat = new THREE.Quaternion();
  const ahead = s => (s ? -1 : 1);

  // How far the glove has travelled: a short wind-up below 0, 1 as the punch lands, then a snap back.
  function extension(s, now) {
    const t = thrown[s] ? now - thrown[s].at : 9;
    if (t < 0) return 0;
    if (t >= LAND) return Math.max(0, 1 - (t - LAND) / (RECOVER * 0.8)) ** 2;
    const p = t / LAND;
    return p < 0.35 ? -0.18 * Math.sin(p / 0.35 * Math.PI / 2) : -0.18 + 1.18 * ((p - 0.35) / 0.65) ** 2;
  }

  function joltOf(s, now) {
    const hit = hurt[s], t = hit ? now - hit.at : 9;
    return t >= 0 && t < 0.5 ? Math.sin(Math.min(1, t / 0.08) * Math.PI / 2) * (1 - t / 0.5) * (hit.big ? 1.6 : 1) : 0;
  }

  function pose(p, s, now) {
    const [r, u] = hands[s], down = fall[s], jolt = joltOf(s, now);
    p.stand(now);
    p.face(jolt || down > 0.1 ? 'ouch' : 'smile');
    p.root.position.set(-ahead(s) * APART, FLOOR + down * 0.27, 0);
    const wobble = now < g.wobbleUntil[s] ? Math.sin(now * 13) * 0.13 : 0;
    p.root.rotation.set(-down * Math.PI / 2, ahead(s) * Math.PI / 2, shown[s] * 0.27 + wobble);
    p.head.rotation.x = 0.04 - jolt * 0.55;
    p.head.scale.set(1 + jolt * 0.16, 1 - jolt * 0.16, 1 + jolt * 0.1);
    p.head.position.z -= jolt * 0.08;
    p.body.scale.y *= 1 - jolt * 0.08;

    const guard = g.guard[s] ? 1 : 0, bounce = Math.sin(now * 5 + s * 2) * 0.018;
    p.left.position.set(0.37 - guard * 0.13, 0.86 + guard * 0.2 + bounce, 0.27);
    p.left.rotation.set(0.5, 0, 0.15);
    p.right.position.set(-0.4 + guard * 0.14 - r * 0.22, 0.9 + guard * 0.16 + (u - 0.6) * 0.22 - bounce, 0.28);
    point(p.right, hands[s]);
    if (down > 0.1) {
      for (const [hand, x] of [[p.left, 0.55], [p.right, -0.55]]) { hand.position.set(x, 0.8, 0); hand.rotation.set(0, 0, x > 0 ? -1.4 : 1.4); }
    }
  }

  // Drives a right glove at the middle or side of the rival's head that the rules chose, and returns how far it has got.
  function throwPunch(root, hand, size, s, now) {
    const e = extension(s, now);
    if (!e || fall[s] > 0.1) return 0;
    const { dir } = thrown[s];
    root.updateMatrixWorld();
    // Our own right is world +z for side 0 and -z for side 1.
    aimAt.set(ahead(s) * APART, FLOOR + 1.42, dir * ahead(s) * 0.27);
    root.worldToLocal(aimAt);
    way.copy(aimAt).sub(hand.position).normalize();
    aimAt.addScaledVector(way, -KNUCKLES * size - 0.25);
    if (thrown[s].uppercut) {
      aimAt.y += 0.14;
      hand.position.y -= Math.sin(Math.max(0, e) * Math.PI) * 0.36;
    }
    hand.position.lerp(aimAt, e);
    hand.quaternion.slerp(quat.setFromUnitVectors(UP, way), Math.min(1, Math.max(0, e * 1.6)));
    return e;
  }

  // Their own view goes wherever their body does, with the main glove on the phone and the other one resting in guard.
  function look(e, s, now) {
    const { root } = people[s], [r, u] = hands[s], down = fall[s], jolt = joltOf(s, now), guard = g.guard[s] ? 1 : 0;
    const bounce = Math.sin(now * 5 + s * 2) * 0.012;
    e.root.position.copy(root.position);
    e.root.rotation.copy(root.rotation);
    e.hold([-0.31 + guard * 0.06 - r * 0.05, 0.92 + guard * 0.05 + (u - 0.6) * 0.1 + Math.abs(r) * 0.12 - bounce - down * 0.3, 0.6], hands[s]);
    e.other.hold([-0.31 + guard * 0.06, 0.92 + guard * 0.09 + bounce - down * 0.3, 0.6], [-0.25, 0.9, 0.35]); // mirrored
    const punch = Math.max(0, throwPunch(e.root, e.hand, OWN, s, now));
    e.cam.position.set(0, 1.5, 0.04 + punch * 0.07 - jolt * 0.14);
    // On the canvas they look past their feet at the rival, not straight up.
    e.cam.rotation.x = -0.1 + jolt * 0.16 - down * 0.95;
    e.cam.rotation.z = root.rotation.z * 0.6 + jolt * (hurt[s]?.dir || 0) * 0.12;
  }

  function burst(s, now) {
    const star = stars[s], hit = hurt[s], t = hit ? now - hit.at : 9;
    // render() owns .visible on one-view objects, so a finished star shrinks to nothing instead.
    if (t < 0 || t >= 0.4) return star.scale.setScalar(0);
    people[s].head.getWorldPosition(star.position);
    star.position.y += 0.22;
    star.position.z += -hit.dir * ahead(s) * 0.34 || ahead(s) * 0.26;
    star.scale.setScalar((hit.big ? 1.25 : 0.8) * Math.min(1, 0.4 + t * 9) * (1 - Math.max(0, t - 0.3) * 5));
    star.lookAt(ahead(s) * APART, FLOOR + 1.5, 0);
    star.rotateZ(now * 2);
  }

  return {
    begin(now) {
      if (begun) {
        nextPunch.fill(null);
        dodge.fill(null);
        if (g.nextAt === null) table.call(g.sudden ? 'Next hit wins!' : `Round ${g.round}`);
        return;
      }
      begun = true;
      startRound(g, now);
      thrown.fill(null); hurt.fill(null); downAt.fill(null); nextPunch.fill(null); dodge.fill(null); fall.fill(0);
      announce();
    },
    swing,
    update,
    result: () => (g.winner === null || replay ? null : { winner: g.winner, text: `${g.wins[g.winner]} to ${g.wins[1 - g.winner]} in rounds` }),
    draw(x, now, visible) {
      // Replay the actual finishing punch in slow motion. Gameplay stays on the original clock.
      const repeat = replay && now - replay.at >= 0.55 && now - replay.at < replayLength;
      const live = now;
      if (repeat) now = replay.release + (now - replay.at - 0.55) * 0.52;
      const dt = Math.min(0.1, Math.max(0, live - drawnAt)), ease = 1 - Math.exp(-dt * 18);
      drawnAt = live;
      for (const s of [0, 1]) {
        shown[s] += (g.lean[s] - shown[s]) * ease;
        // Falls faster and faster, bounces once, and gets up smoothly.
        if (downAt[s] === null) fall[s] = fall[s] < 0.01 ? 0 : fall[s] * (1 - ease * 0.4);
        else {
          const t = Math.max(0, (now - downAt[s]) / 0.5);
          fall[s] = t < 1 ? t * t : 1 - Math.max(0, Math.sin((t - 1) * 5)) * (t < 1.63 ? 0.09 : 0);
        }
      }
      people.forEach((p, s) => pose(p, s, now));
      people.forEach((p, s) => {
        const e = throwPunch(p.root, p.right, BIG, s, now), back = Math.max(0, -e);
        // The wind-up lifts the glove on the side the punch will go to, or drops it for an uppercut, so the rival can read it.
        if (back) { p.right.position.y += back * (thrown[s].uppercut ? -1.2 : 1.2); p.right.position.x += back * (0.35 - thrown[s].dir * 0.95); }
        p.body.rotation.y = p.head.rotation.y = e * 0.25 - back;
      });
      own.forEach((e, i) => look(e, views[i], now));
      stars.forEach((_, s) => burst(s, now));
      render(scene, own.map(e => e.cam), now);

      split(x, visible, (side, part) => {
        const i = views.indexOf(side), foe = 1 - side, hit = hurt[foe], mine = hurt[side];
        if (mine && now >= mine.at && now - mine.at < 0.3) { x.fillStyle = `rgb(255 60 40 / ${0.25 * (1 - (now - mine.at) / 0.3)})`; x.fillRect(part.L, part.T, part.R - part.L, part.B - part.T); }
        if (hit && now >= hit.at && now - hit.at < 0.4) {
          const [px, py] = toStage(stars[foe].position, own[i].cam), cx = Math.max(part.L + 140, Math.min(part.R - 140, px - (views.length > 1 ? 400 + i * 800 : 800)));
          x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = 10;
          const word = hit.uppercut ? 'Uppercut!' : hit.big ? 'Double!' : 'Pow!', size = hit.big ? 68 : 48;
          text(x, word, cx, py - 100, size, INK);
          x.strokeText(word, cx, py - 100);
          text(x, word, cx, py - 100, size);
        }
        const state = repeat ? 'Knockout replay' : g.nextAt !== null ? '' : now < g.open[foe] ? 'Counter now!' : now < g.wobbleUntil[side] ? 'Wobble!' : g.guard[side] ? 'Guarding' : '';
        if (state) {
          x.fillStyle = INK; x.beginPath(); x.roundRect(-160, 828, 320, 56, 28); x.fill();
          text(x, state, 0, 857, 32, repeat ? COLORS[replay.by] : '#fff');
        }
      }, views);
      const left = begun ? Math.max(0, Math.ceil(g.ends - now)) : ROUND;
      scoreboard(x, g.wins, [nameOf(0), nameOf(1)], g.winner !== null || g.nextAt !== null ? 'End' : g.sudden ? '!' : Math.min(ROUND, left));
      for (const s of [0, 1]) {
        const bar = s ? 880 : 320, w = (400 * g.health[s]) / HEALTH;
        x.fillStyle = INK; x.beginPath(); x.roundRect(bar - 5, 127, 410, 40, 14); x.fill();
        const energy = stamina(g, s, now);
        x.fillStyle = INK; x.fillRect(bar - 5, 171, 410, 17);
        x.fillStyle = energy >= COST ? '#74e7ff' : '#ff735d';
        x.fillRect(s ? bar : bar + 400 - energy * 4, 174, energy * 4, 11);
        x.fillStyle = COLORS[s]; x.fillRect(s ? bar : bar + 400 - w, 132, w, 30);
      }
    },
  };
}
