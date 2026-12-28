import { newGame, stamina, COST, startRound, punch, tick, LAND, RECOVER, HEALTH, ROUND } from './boxing-rules.js';
import { scoreboard, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, model, paint, point, camera, render, toStage } from './world.js';

export const TITLE = 'Boxing';
export const HOW = 'Flick up to break a guard. Mix left, middle and right to combo. Tilt briefly to dodge. Rushed punches are weak.';
export const PRESS = false; // Read the full swipe, including upward uppercuts.

const REST = [0, 0.6, 0.8], PUNCHES = [[-1, 0, 0], null, [1, 0, 0]];
const FLOOR = 0.2, APART = 0.75, BIG = 1.35, KNUCKLES = 0.3 * BIG; // ring canvas height, half the gap, glove size and length
const UP = new THREE.Vector3(0, 1, 0);

export function create(table) {
  const { hands, isCpu, nameOf, say, aim } = table, g = newGame();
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
  const firs = [-1, 1].flatMap(e => [[e * 11, -8.5, 1.4], [e * 13, -5.5, 1.1], [e * 12.5, 6, 1.25], [e * 10.5, 9, 1.5]]);
  bay(scene, { turn: -Math.PI / 2, firs });
  bay(scene, { deck: false, turn: Math.PI / 2, firs: [] });
  scene.add(model('boxing', 'Ring'));

  const people = [0, 1].map(person);
  const gloves = people.map((p, s) => [p.right, p.left].map((hand, i) => {
    hand.traverse(o => { if (o.isMesh) o.visible = false; }); // the bare hand would poke out
    const glove = paint(model('boxing', 'Glove'), 'Glove', COLORS[s]);
    glove.scale.set(i ? -BIG : BIG, BIG, BIG); // thumbs point inwards
    hand.add(glove);
    return glove;
  }));
  people.forEach(p => { p.root.rotation.order = 'YXZ'; scene.add(p.root); });

  // One camera over each right shoulder, and one star burst that only that half sees, turned to face it.
  const cams = [0, 1].map(() => camera(50, [0, 2, 0], [1, 1, 0]));
  const stars = [0, 1].map(half => [0, 1].map(victim => {
    const star = model('boxing', 'Star');
    star.traverse(o => { o.castShadow = o.receiveShadow = false; });
    star.userData.only = half;
    scene.add(star);
    return star;
  }));

  const at = new THREE.Vector3(), aimAt = new THREE.Vector3(), way = new THREE.Vector3(), quat = new THREE.Quaternion();
  const ahead = s => (s ? -1 : 1);

  // How far the glove has travelled: a short wind-up below 0, 1 as the punch lands, then a snap back.
  function extension(s, now) {
    const t = thrown[s] ? now - thrown[s].at : 9;
    if (t < 0) return 0;
    if (t >= LAND) return Math.max(0, 1 - (t - LAND) / (RECOVER * 0.8)) ** 2;
    const p = t / LAND;
    return p < 0.35 ? -0.18 * Math.sin(p / 0.35 * Math.PI / 2) : -0.18 + 1.18 * ((p - 0.35) / 0.65) ** 2;
  }

  function pose(p, s, now) {
    const [r, u] = hands[s], hit = hurt[s], t = hit ? now - hit.at : 9, down = fall[s];
    const jolt = t >= 0 && t < 0.5 ? Math.sin(Math.min(1, t / 0.08) * Math.PI / 2) * (1 - t / 0.5) * (hit.big ? 1.6 : 1) : 0;
    p.stand(now);
    p.face((t >= 0 && t < 0.6) || down > 0.1 ? 'ouch' : 'smile');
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
    if (down) {
      for (const [hand, x] of [[p.left, 0.55], [p.right, -0.55]]) { hand.position.set(x, 0.8, 0); hand.rotation.set(0, 0, x > 0 ? -1.4 : 1.4); }
    }
  }

  // Drives the right glove at the middle or side of the rival that the rules chose.
  function throwPunch(p, s, now) {
    const e = extension(s, now);
    if (!e || fall[s]) return;
    const hand = p.right, { dir } = thrown[s];
    p.root.updateMatrixWorld();
    // Our own right is world +z for side 0 and -z for side 1.
    aimAt.set(ahead(s) * APART, FLOOR + (dir ? 1.2 : 1.27), dir * ahead(s) * 0.27);
    p.root.worldToLocal(aimAt);
    way.copy(aimAt).sub(hand.position).normalize();
    aimAt.addScaledVector(way, -KNUCKLES - 0.16);
    if (thrown[s].uppercut) {
      aimAt.y += 0.14;
      hand.position.y -= Math.sin(Math.max(0, e) * Math.PI) * 0.36;
    }
    hand.position.lerp(aimAt, e);
    hand.quaternion.slerp(quat.setFromUnitVectors(UP, way), Math.min(1, Math.max(0, e * 1.6)));
    p.body.rotation.y = p.head.rotation.y = e * 0.25;
  }

  function burst(half, s, now) {
    const star = stars[half][s], hit = hurt[s], t = hit ? now - hit.at : 9;
    // render() owns .visible on one-half objects, so a finished star shrinks to nothing instead.
    if (t < 0 || t >= 0.4) return star.scale.setScalar(0);
    const own = half === s, size = (hit.big ? 1.25 : 0.8) * Math.min(1, 0.4 + t * 9) * (1 - Math.max(0, t - 0.3) * 5);
    // Beside the rival's head; behind your own head, so it rings it.
    people[s].head.getWorldPosition(at);
    at.y += 0.22;
    if (own) at.add(way.copy(at).sub(cams[half].position).setLength(0.4));
    else at.z += -hit.dir * ahead(s) * 0.34 || ahead(s) * 0.26;
    star.position.copy(at);
    star.scale.setScalar(size * (own ? 1.15 : 1));
    star.lookAt(cams[half].position);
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
      people.forEach((p, s) => throwPunch(p, s, now));
      cams.forEach((c, s) => {
        const f = ahead(s), lean = shown[s] * 0.14, d = fall[s], punchIn = Math.max(0, extension(s, now)) * 0.07;
        // Own right is +z for side 0; leaning left (-1) slides the view left with the body.
        c.position.set(-f * (APART + 1.6 + d * 0.5 - punchIn), FLOOR + 2.5 + d * 0.5, f * (1.5 + lean));
        c.lookAt(f * APART, FLOOR + 1.3 - d * 0.35, f * (-0.05 + lean * 0.6));
      });
      for (const half of [0, 1]) for (const s of [0, 1]) burst(half, s, now);
      render(scene, cams, now);
      if (repeat) {
        x.fillStyle = INK;
        x.beginPath(); x.roundRect(622, 726, 356, 60, 20); x.fill();
        text(x, 'Knockout replay', 800, 757, 34, COLORS[replay.by]);
      }

      for (const half of [0, 1]) {
        const foe = 1 - half, hit = hurt[foe], mid = half ? 1200 : 400;
        if (hit && now >= hit.at && now - hit.at < 0.4) {
          const [px, py] = toStage(stars[half][foe].position, cams[half], half);
          x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = 10;
          const word = hit.uppercut ? 'Uppercut!' : hit.big ? 'Double!' : 'Pow!', size = hit.big ? 68 : 48;
          text(x, word, px, py - 100, size, INK);
          x.strokeText(word, px, py - 100);
          text(x, word, px, py - 100, size);
        }
        const state = now < g.open[foe] ? 'Counter now!' : now < g.wobbleUntil[half] ? 'Wobble!' : g.guard[half] ? 'Guarding' : '';
        if (state && g.nextAt === null) {
          x.fillStyle = INK; x.beginPath(); x.roundRect(mid - 130, 828, 260, 56, 28); x.fill();
          text(x, state, mid, 857, 32);
        }
      }
      x.fillStyle = INK; x.fillRect(796, visible.T, 8, visible.B - visible.T);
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
