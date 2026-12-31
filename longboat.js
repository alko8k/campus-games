import { newRace, start, stroke, tick, BREAKERS, SPRINT, GOAL, LIMIT, LAG } from './longboat-rules.js';
import { split, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, eyes, model, paint, point, render } from './world.js';

export const TITLE = 'Longboat race';
export const HOW = 'Flick right on the drum beat. Off beat drags the boat, and the drum speeds up.';
export const PRESS = true;

const Z = [-1.5, 1.5], SEATS = [-1.95, -0.85, 0.3, 1.45]; // yellow takes the left lane; each player is the stern paddler
const beam = x => 0.03 + 0.56 * Math.max(0, 1 - (Math.abs(x) / 3) ** 2.4) ** 0.75; // hull half-width, as in longboat.py
const STROKE = 0.55, AXIS = new THREE.Vector3(1, 0, 0), swept = new THREE.Quaternion();
const wrap = (v, span) => ((v % span) + span) % span - span / 2;
const WORDS = { perfect: 'Perfect', good: 'Good', off: 'Off beat' };

export function create(table) {
  const { isCpu, nameOf, hands, say, views } = table, g = newRace();
  const paddled = [-9, -9], splashed = [-9, -9], rated = [null, null], said = [null, null], plan = [null, null];
  const skill = 0.1 + Math.random() * 0.14; // the computer's timing spread: some crews are tidier than others
  let drummed = 0, sprint = false;

  function paddle(s, now, lag) {
    const r = stroke(g, s, now, lag);
    if (!r) return;
    paddled[s] = now;
    if (r === 'off') splashed[s] = now;
    const bonus = r === 'perfect' && g.boats[s].sync % 4 === 0;
    rated[s] = { r, now, bonus };
    const buzz = r === 'perfect' && !isCpu(s) ? 40 : 0;
    if (r !== said[s] || buzz) say(s, bonus ? 'Crew boost!' : WORDS[r], r === 'off' ? 'The boat drags' : 'Keep the rhythm', buzz);
    said[s] = r;
  }

  // The computer aims at each beat with a random error, mostly inside the good window.
  function computer(s, now) {
    if (plan[s] === null) {
      const beat = g.beats.find((t, i) => i > g.boats[s].used && t > now + 0.15);
      if (beat) plan[s] = beat + (Math.random() + Math.random() - 1) * skill / (table.difficulty ?? 1);
    }
    const due = plan[s] !== null && now >= plan[s];
    const wait = plan[s] === null ? 1 : Math.max(0, 1 - (plan[s] - now) * 3);
    table.aim(s, [0, 1 - wait * 0.5, wait * 0.8]);
    if (due) { plan[s] = null; paddle(s, now, 0); }
  }

  const scene = newScene({ focus: [0, 0, 0], reach: 13 });
  bay(scene, { deck: false, sea: 0, firs: [], turn: -Math.PI / 2 }); // mountains ahead
  const add = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); scene.add(o); return o; };
  const noShadow = o => (o.traverse(c => { c.castShadow = false; }), o);

  // Rain for the squall half way.
  const rain = new THREE.MeshBasicMaterial({ color: '#c7e5ff', transparent: true }), streak = new THREE.Object3D();
  const squall = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.009, 0.009, 0.36, 4), rain, 900));
  for (let i = 0; i < squall.count; i++) {
    streak.position.set((i * 13.71) % 26 - 6, (i * 3.83) % 12, (i * 7.66) % 14 - 7);
    streak.rotation.z = -0.32;
    streak.updateMatrix();
    squall.setMatrixAt(i, streak.matrix);
  }

  const boats = [0, 1].map(s => {
    const hull = add(new THREE.Group(), 0, 0, Z[s]);
    hull.add(paint(model('longboat', 'Canoe'), 'Trim', COLORS[s]));
    const drum = model('longboat', 'Drum');
    drum.position.set(2.25, 0.14, 0);
    hull.add(drum);
    const crew = SEATS.map((at, i) => {
      const p = person((s + i) % 2), paddle = paint(model('longboat', 'Paddle'), 'Trim', COLORS[s]);
      paint(p.root, 'Shirt', COLORS[s]);
      p.footL.visible = p.footR.visible = false;
      for (const part of [p.left, p.right, paddle]) noShadow(part);
      p.root.position.set(at, -0.14, 0);
      p.root.rotation.y = Math.PI / 2; // facing the way the boat travels
      paddle.scale.setScalar(0.88);
      p.right.add(paddle);
      hull.add(p.root);
      return p;
    });
    let own = null;
    if (views.includes(s)) {
      own = eyes(s, crew[0], views.length > 1 ? 80 : 68);
      const held = paint(model('longboat', 'Paddle'), 'Trim', COLORS[s]);
      held.scale.setScalar(0.88);
      own.hand.add(held);
      own.root.position.set(SEATS[0], -0.14, 0);
      own.root.rotation.y = Math.PI / 2;
      own.cam.position.set(0, 2.05, -0.35);
      own.cam.rotation.x = -0.3;
      hull.add(own.root);
    }
    return { hull, drum, crew, own };
  });

  // Foam trails behind each stern, and droplets for a missed beat.
  const foams = [0, 1].map(() => Array.from({ length: 14 }, () => {
    const f = noShadow(model('longboat', 'Foam'));
    f.traverse(o => { if (o.isMesh) o.material = Object.assign(o.material.clone(), { transparent: true, opacity: 0.75, depthWrite: false }); });
    return add(f);
  }));
  const drops = [0, 1].map(() => Array.from({ length: 24 }, () => add(noShadow(model('longboat', 'Drop')))));
  const buoys = Array.from({ length: 10 }, () => add(model('longboat', 'Buoy')));
  // Each boat's next wave: a swell across its lane with a foaming crest.
  const swell = new THREE.CylinderGeometry(0.5, 0.5, 2.95, 24).rotateX(Math.PI / 2), sea = new THREE.MeshStandardMaterial({ color: '#2c86a8', roughness: 0.2 });
  const waves = Z.map(z => {
    const wave = add(new THREE.Group(), 0, 0, z);
    wave.add(new THREE.Mesh(swell, sea));
    for (let i = 0; i < 16; i++) {
      const foam = noShadow(model('longboat', 'Foam'));
      foam.position.set(-0.12 - (i % 2) * 0.2, 0.5 - (i % 2) * 0.05, (i - 7.5) * 0.19);
      wave.add(foam);
    }
    return wave;
  });
  const arch = add(model('longboat', 'Arch'));
  // Low islands with firs, far enough back to drift past slowly.
  const islands = [[0, -27, 1], [21, -45, 1.4], [44, -31, 0.8], [63, -55, 1.7], [86, -36, 1.1], [108, -48, 1.3]].map(([at, z, size]) => {
    const isle = new THREE.Group();
    isle.add(model('longboat', 'Island'));
    for (const [dx, dz, k] of [[-1.3, 0.2, 0.8], [0.1, -0.5, 1.15], [1.4, 0.3, 0.65]]) {
      const fir = model('bay', 'Fir');
      fir.position.set(dx, 0.5, dz); fir.scale.setScalar(k); fir.rotation.y = at + dx;
      isle.add(fir);
    }
    isle.scale.setScalar(size);
    noShadow(isle);
    add(isle, 0, 0, at % 2 ? -z : z); // some on each side
    return { isle, at };
  });
  // A boat's place on screen: big gaps are squeezed so the rival stays alongside.
  const place = d => 1.4 * Math.tanh((d - (g.boats[0].d + g.boats[1].d) / 2) / 2.5);

  function boat(s, now) {
    const { hull, drum, crew, own } = boats[s], v = g.boats[s].v, since = now - paddled[s], p = since / STROKE;
    const stroking = p >= 0 && p < 1, dip = stroking ? Math.sin(p * Math.PI) : 0;
    // Weight of the stroke pose over the live phone pose: in quickly, out gently.
    const w = stroking ? Math.min(1, p * 6, (1 - p) * 3) : 0;
    const surge = rated[s]?.r !== 'off' && since < 0.7 ? Math.sin(since / 0.7 * Math.PI) * 0.3 : 0;
    const b = g.boats[s], gap = BREAKERS[b.breaker] - b.d;
    waves[s].visible = gap <= 16;
    waves[s].position.set(place(b.d) + 3 + gap, 0.07 * Math.sin(now * 7) - 0.08, Z[s]);
    const at = place(b.d) + surge;
    hull.position.set(at, Math.sin(now * 2.3 + s * 2) * 0.035, Z[s]);
    hull.rotation.z = Math.sin(now * 1.7 + s * 3) * 0.012 + surge * 0.1; // bow lifts on a good stroke
    if (b.clear) hull.rotation.z += 0.1 * (1 - gap / 5);
    hull.rotation.x = Math.sin(now * 1.9 + s) * (0.02 + rain.opacity * 0.075);
    swept.setFromAxisAngle(AXIS, 1.85 + 1.9 * Math.min(1, Math.max(0, (p - 0.1) / 0.8))); // blade forward, down, then back
    const beat = Math.max(0, 1 - (now - (g.beats[drummed - 1] ?? -9)) / 0.18);
    drum.scale.set(1 + beat * 0.18, 1 - beat * 0.22, 1 + beat * 0.18);
    crew.forEach((q, i) => {
      q.stand(now + i * 0.4);
      q.face(now - splashed[s] < 0.7 ? 'ouch' : 'smile');
      q.body.rotation.x = 0.08 + dip * 0.3;
      q.head.position.z += dip * 0.14;
      q.head.position.y -= dip * 0.04;
      q.right.position.set(-(beam(SEATS[i]) + 0.13), 0.9 + dip * 0.06, 0.34 + (stroking ? 0.22 - p * 0.5 : 0));
      q.left.position.set(-0.12 - dip * 0.2, 0.86 + dip * 0.1, 0.34 + dip * 0.1);
      point(q.right, hands[s]);
      q.right.quaternion.slerp(swept, w);
    });
    if (own) {
      own.hold([-0.45, 1.25 + dip * 0.06, 0.75 + (stroking ? 0.2 - p * 0.4 : 0)], [hands[s][0], hands[s][1], hands[s][2] * 0.6]);
      own.hand.quaternion.slerp(swept.setFromAxisAngle(AXIS, 1.85 + Math.min(1, Math.max(0, (p - 0.1) / 0.8))), w); // a shorter sweep, clear of the face
    }
    // Wake: puffs are born at the stern and spread as they fall behind.
    foams[s].forEach((f, i) => {
      const age = (g.boats[s].d * 0.22 + now * 0.25 + i / foams[s].length) % 1, side = i % 2 ? 1 : -1;
      f.visible = v > 0.2;
      f.position.set(at - 2.6 - age * (1.5 + Math.min(v, 5)), 0.02, Z[s] + side * (0.15 + age * 0.9));
      f.scale.setScalar((1.5 - age) * Math.min(1, v / 2.5));
    });
    const sp = (now - splashed[s]) / 0.7;
    drops[s].forEach((o, i) => {
      o.visible = sp >= 0 && sp < 1;
      const k = (i * 0.618) % 1, side = i % 4 ? 1 : -1;
      o.position.set(at + SEATS[i % 4] + 0.5 + (k - 0.5) * 2.4 * sp, Math.sin(sp * Math.PI) * (0.5 + k * 1.1), Z[s] + side * (0.75 + sp * (0.3 + k * 0.6)));
      o.scale.setScalar(1.1 - sp * 0.7);
    });
  }

  function world(now) {
    const ds = g.boats.map(b => b.d), travelled = (ds[0] + ds[1]) / 2, lead = Math.max(...ds);
    const storm = Math.max(0, Math.min(1, (lead - 28) / 10, (78 - lead) / 10));
    scene.fog.far = 280 - storm * 200;
    rain.opacity = storm * 0.66;
    squall.visible = storm > 0;
    squall.position.y = -(now * 8 % 4);
    squall.position.x = squall.position.y * 0.32;
    for (const s of [0, 1]) boat(s, now);
    buoys.forEach((b, i) => {
      b.position.set(wrap(i * 7 - travelled, 70), Math.sin(now * 3 + i * 2) * 0.04, 0);
      b.rotation.z = Math.sin(now * 2 + i) * 0.1;
    });
    arch.position.x = place(lead) + 3.1 + GOAL - lead; // the leading bow reaches it exactly at the finish
    for (const { isle, at } of islands) isle.position.x = wrap(at - travelled, 130);
    // Glance towards the rival, further round the more they trail.
    for (const s of views) {
      const gap = boats[1 - s].hull.position.x - boats[s].hull.position.x;
      boats[s].own.cam.rotation.y = Math.PI + (s ? 1 : -1) * (0.12 + Math.max(0, -gap) * 0.05);
    }
    render(scene, views.map(s => boats[s].own.cam), now);
  }

  function beatRing(x, s, now) {
    const i = g.beats.findIndex(t => t > now), next = i < 0 ? now + 1 : g.beats[i];
    const prev = i > 0 ? g.beats[i - 1] : next - 1;
    const left = (next - now) / (next - prev), hit = i > 0 && now - prev < 0.12;
    x.fillStyle = 'rgb(16 36 62 / .5)'; x.beginPath(); x.arc(0, 0, 110, 0, 7); x.fill();
    x.fillStyle = hit ? '#fff' : INK; x.beginPath(); x.arc(0, 0, 40, 0, 7); x.fill();
    x.fillStyle = COLORS[s]; x.beginPath(); x.arc(0, 0, 24, 0, 7); x.fill();
    x.strokeStyle = left < 0.15 ? '#fff' : 'rgb(255 255 255 / .7)'; x.lineWidth = left < 0.15 ? 12 : 7;
    x.beginPath(); x.arc(0, 0, 40 + Math.min(1, left) * 62, 0, 7); x.stroke();
    const b = g.boats[s], hurt = now - b.crashAt < 0.7;
    if (hurt || BREAKERS[b.breaker] - b.d <= 5) {
      x.fillStyle = INK; x.beginPath(); x.roundRect(-143, -178, 286, 56, 18); x.fill();
      text(x, hurt ? 'Wave hit!' : b.clear ? 'Bow up!' : 'Beat the wave!', 0, -149, 32);
    }
    const r = rated[s];
    if (r && now - r.now < 0.6) {
      x.strokeStyle = INK; x.lineWidth = 8; x.lineJoin = 'round';
      text(x, '', 0, 0, 44); // sets the font for the outline
      const word = r.bonus ? 'Crew boost!' : WORDS[r.r];
      x.strokeText(word, 0, 80);
      text(x, word, 0, 80, 44, r.r === 'off' ? '#fff' : COLORS[s]);
    }
  }

  function progress(x) {
    x.fillStyle = INK; x.beginPath(); x.roundRect(300, 30, 1000, 112, 24); x.fill();
    for (const s of [0, 1]) {
      const y = 60 + s * 52, p = Math.min(1, g.boats[s].d / GOAL);
      // Four perfect strokes in a row lift the whole crew.
      for (let i = 0; i < 4; i++) {
        x.fillStyle = i < g.boats[s].sync % 4 ? COLORS[s] : 'rgb(16 36 62 / .5)';
        x.beginPath(); x.arc(1335 + i * 25, y, 9, 0, 7); x.fill();
      }
      text(x, nameOf(s), 480, y, 32, '#fff', 'right', 160);
      x.fillStyle = 'rgb(255 255 255 / .2)'; x.beginPath(); x.roundRect(500, y - 9, 680, 18, 9); x.fill();
      x.fillStyle = COLORS[s]; x.beginPath(); x.roundRect(500, y - 9, Math.max(18, 680 * p), 18, 9); x.fill();
      x.beginPath(); x.arc(500 + 680 * p, y, 18, 0, 7); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
    }
    x.fillStyle = '#ff9d2e'; for (let y = 48; y <= 124; y += 25) { x.beginPath(); x.arc(1215, y, 10, 0, 7); x.fill(); }
    text(x, Math.ceil(Math.max(0, LIMIT - g.elapsed)), 1262, 86, 34);
  }

  return {
    begin(now) {
      start(g, now);
      plan.fill(null); paddled.fill(-9); splashed.fill(-9); rated.fill(null);
      drummed = 0;
      table.call('Paddle on the drum');
    },
    swing(s, power, travel, now, lag) { paddle(s, now, lag ?? LAG); },
    update(now) {
      for (const s of [0, 1]) if (isCpu(s)) computer(s, now);
      for (; g.beats[drummed] <= now; drummed++) table.sound(110, 0.35, 0.09);
      const won = tick(g, now, table.delay);
      if (!sprint && !won && g.boats.some(b => b.d >= SPRINT)) { sprint = true; table.call('Final sprint!'); }
      for (const s of [0, 1]) if (g.boats[s].crashAt === now) splashed[s] = now;
      if (!won) return;
      table.call(`${nameOf(g.winner)} wins!`);
      table.sound(520, 0.3, 0.4);
      table.shake();
    },
    result() {
      if (g.winner === null) return null;
      const gap = Math.abs(g.boats[0].d - g.boats[1].d);
      return { winner: g.winner, text: `Won by ${gap < 0.1 ? 'a nose' : `${gap.toFixed(1)} metres`}` };
    },
    draw(x, now, view) {
      world(now);
      if (g.winner === null) split(x, view, s => {
        const size = views.length > 1 ? 1 : 1.25;
        x.save(); x.translate(0, 725); x.scale(size, size);
        beatRing(x, s, now);
        x.restore();
      }, views);
      progress(x);
    },
  };
}
