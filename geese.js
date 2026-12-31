import { newGame, step, flick, total, distance, ROUND, RECHARGE, REACH } from './geese-rules.js';
import { split, scoreboard, text, INK, COLORS } from './draw.js';
import { THREE, newScene, bay, person, eyes, model, point, render, toStage } from './world.js';

export const TITLE = 'Goose chase';
export const HOW = 'Tilt to dodge. Shoo a goose only when it is right on you. Each heart counts 3 points.';

const X = 1.25; // metres from the middle of the path to the edge of where a runner can go
const POOL = { goose: 16, coffee: 12, puddle: 10 }; // per side, more than are ever in view
const TILT = 0.45; // hand lean that reaches the edge of the path
const PATCH = 1.1; // metres before the ground's pattern repeats

export function create(table) {
  const { hands, isCpu, nameOf, say, views } = table, g = newGame((table.random() * 1e9) | 0), { route } = g;
  const waved = [-9, -9], hitAt = [-9, -9], plan = [new Map(), new Map()];
  let start = null;

  function swing(side, power, travel, now) {
    const t = now - start, e = flick(g, side, t);
    if (!e) return;
    waved[side] = t;
    if (e.type !== 'shoo') return table.sound(250, 0.15);
    say(side, e.points === 4 ? 'Giant shoo!' : 'Shoo!', `+${e.points}`, 60);
    table.sound(760, 0.35, 0.12);
  }

  // Heads for coffee and steps round geese, but sometimes fails to notice one.
  function computer(side, now) {
    const p = g.players[side], notes = plan[side];
    const ahead = g.items.map((o, i) => ({ ...o, i })).filter(o => o.at > g.t && o.at < g.t + 1.1 && !p.gone.has(o.i));
    for (const o of ahead) if (!notes.has(o.i)) notes.set(o.i, Math.random());
    const skill = table.difficulty ?? 1, seen = ahead.filter(o => notes.get(o.i) > 0.15 / skill);
    let to = seen.find(o => o.type === 'coffee')?.x ?? p.x * 0.8;
    const danger = seen.find(o => o.type === 'goose' && Math.abs(o.x - to) < (o.giant ? 0.6 : 0.45));
    if (danger) to = danger.x + (danger.x > 0 ? -0.6 : 0.6) * (danger.giant ? 1.2 : 1);
    table.aim(side, [to * TILT, Math.sqrt(1 - (to * TILT) ** 2), 0]);
    if (seen.some(o => o.type === 'goose' && o.at - g.t < 0.5 && Math.abs(o.x - p.x) < REACH.x && notes.get(o.i) > 0.55 / skill)) swing(side, 0.5, null, now);
  }

  // One campus path, shared: both jog the same course. The things on the path differ per view, and each sees the other runner on the grass.
  const scene = newScene({ focus: [0, 0, -7], reach: 11 });
  bay(scene, { deck: false, sea: -0.6, firs: [] });
  // The ground takes its surface from the path tile's own materials: grass, paving, or sand that ends at the sea on the right.
  const ground = {};
  model('geese', 'Tile').traverse(o => { if (o.isMesh) ground[o.material.name] = o.material; });
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(300, 90), route === 0 ? ground.Grass : Object.assign(ground.Slab0.clone(), { color: new THREE.Color(route === 1 ? '#c9a27c' : '#d9b981') }));
  lawn.geometry.attributes.uv.array.forEach((v, i, uv) => { uv[i] = v * (i % 2 ? 90 : 300) / PATCH; });
  lawn.rotation.x = -Math.PI / 2; lawn.position.set(route === 2 ? -144.5 : 0, -0.05, -40); lawn.receiveShadow = true;
  scene.add(lawn);

  // Scenery that scrolls towards the camera and wraps round after `length` metres.
  const scrolling = [];
  function scroll(o, x, at, length, turn = 0) {
    o.position.x = x; o.rotation.y = turn;
    scrolling.push({ o, at, length });
    scene.add(o);
    return o;
  }
  for (let k = 0; k < 10; k++) scroll(model('geese', 'Tile'), 0, k * 10, 100).traverse(o => { o.castShadow = false; });
  const brick = new THREE.MeshStandardMaterial({ color: '#9c5540', roughness: 0.9 }), glass = new THREE.MeshStandardMaterial({ color: '#7fb0c4', roughness: 0.15 });
  const block = new THREE.BoxGeometry(1, 1, 1);
  for (let k = 0; k < 24; k++) for (const d of [-1, 1]) {
    if (route === 2 && d === 1) continue; // open sea
    if (route === 1 && k % 3 === 1) continue;
    if (route === 1 && k % 3 === 2) { // the library's halls
      const hall = new THREE.Group();
      const add = (material, y, z, ...size) => {
        const o = new THREE.Mesh(block, material);
        o.position.set(0, y, z); o.scale.set(...size); o.castShadow = o.receiveShadow = true;
        hall.add(o);
      };
      add(brick, 2.7, 0, 4, 5.4, 8);
      for (const y of [1.5, 3.7]) for (const z of [-2.7, -0.9, 0.9, 2.7]) add(glass, y, z, 4.06, 1.3, 1.1);
      scroll(hall, d * 7.6, k * 4, 96);
      continue;
    }
    const far = k % 2, f = scroll(model('bay', 'Fir'), d * (4.4 + far * 3 + (k * 7 % 5) * 0.25), k * 4 + (d > 0 ? 2 : 0), 96, k * d);
    f.scale.setScalar(0.75 + (k * 3 % 4) * 0.13 + far * 0.35);
  }
  for (let k = 0; k < 6; k++) {
    scroll(model('geese', 'Lamp'), k % 2 ? 3.1 : -3.1, k * 16 + 7, 96);
    const d = k % 3 ? 1 : -1;
    scroll(model('geese', 'Bench'), d * 3.5, k * 16 + 14, 96, -d * Math.PI / 2);
  }

  const others = [0, 1].map(side => {
    const only = new THREE.Group(), me = person(side);
    only.userData.only = 1 - side; // a runner is only ever seen by the rival
    me.right.add(model('geese', 'Book'));
    only.add(me.root);
    scene.add(only);
    return me;
  });
  const own = views.map(side => {
    const only = new THREE.Group(), e = eyes(side, null, views.length > 1 ? 72 : 62), book = model('geese', 'Book');
    only.userData.only = side;
    book.scale.setScalar(0.46);
    e.hand.add(book);
    e.root.rotation.y = Math.PI;
    const pool = {};
    for (const [type, part] of [['goose', 'Goose'], ['coffee', 'Coffee'], ['puddle', 'Puddle']]) {
      pool[type] = Array.from({ length: POOL[type] }, () => {
        const o = model('geese', part);
        if (type === 'puddle') o.traverse(m => { m.castShadow = false; });
        o.userData.parts = Object.fromEntries(['Head', 'WingL', 'WingR'].map(n => [n, o.getObjectByName(n)]));
        only.add(o);
        return o;
      });
    }
    scene.add(only, e.root);
    return { side, e, pool };
  });

  // Where one runner is in their stride, flick and stumble.
  function stride(side) {
    const p = g.players[side], t = g.t, hurt = t - hitAt[side];
    return { p, t, hurt, tilt: Math.max(-0.6, Math.min(0.6, hands[side][0])), step: t * (t < p.slow ? 7 : 13) + side * 2,
      skid: t < p.slow ? Math.sin((p.slow - t) * 14) : 0, wave: Math.sin(Math.min(1, Math.max(0, (t - waved[side]) / 0.35)) * Math.PI), hop: hurt < 0.45 ? Math.sin(hurt / 0.45 * Math.PI) * 0.45 : 0 };
  }

  function runner(side, now) {
    const me = others[side], { p, t, hurt, tilt, step, skid, wave, hop } = stride(side), [r, u, f] = hands[side], swayed = Math.sin(step);
    me.stand(now);
    me.root.position.set((side ? 2.2 : -2.2) + p.x * 0.35, Math.abs(Math.cos(step)) * 0.09 + hop, -5.5);
    me.root.rotation.set(-hop * 0.4, Math.PI + skid * 0.4, tilt * 0.45 + skid * 0.26 + hop * 0.8); // facing away, leaning into the turn
    me.head.scale.set(1 + hop * 0.4, 1 - hop * 0.32, 1 + hop * 0.3);
    me.root.visible = !(t < p.safe && Math.floor(now * 12) % 3 === 0);
    me.body.rotation.x = 0.14;
    me.head.position.z += 0.09;
    for (const [foot, d] of [[me.footL, 1], [me.footR, -1]]) {
      foot.position.z += d * swayed * 0.2;
      foot.position.y += Math.max(0, d * Math.cos(step)) * 0.22;
      foot.rotation.x = -d * swayed * 0.55;
    }
    me.left.position.set(0.44, 0.82 - swayed * 0.05 + hop * 1.8 + Math.abs(skid) * 0.44, 0.05 - swayed * 0.24);
    me.right.position.set(-0.47 - wave * 0.2, 1.02 + wave * 0.32 + hop * 1.1, 0.12 + wave * 0.2);
    point(me.right, [r * 1.5, u + 0.1, f * 0.6]);
    me.right.rotateZ(Math.sin(wave * 6) * 1.2);
    // After a hit, look back over the shoulder so the face shows.
    const look = hurt < 1.1 ? Math.min(1, hurt * 7, (1.1 - hurt) * 5) : 0;
    me.head.rotation.y += look * 2.7;
    me.face(look || skid ? 'ouch' : 'smile');
  }

  function view({ side, e }) {
    const { p, hurt, tilt, step, skid, wave, hop } = stride(side), [r, u, f] = hands[side];
    const jolt = hurt < 0.4 ? Math.sin(hurt * 60) * (0.4 - hurt) * 0.25 : 0;
    e.root.position.set(p.x * X, Math.abs(Math.cos(step)) * 0.04 + hop * 0.6, 0);
    e.cam.position.set(Math.sin(step) * 0.02, 1.65 + jolt, 0);
    e.cam.rotation.x = -0.22 - jolt;
    e.cam.rotation.z = -tilt * 0.12 + skid * 0.07;
    e.hold([-0.34 + wave * 0.3, 1.12 + wave * 0.28 + Math.sin(step) * 0.025, 0.62 + wave * 0.2], [r * 1.5, u + 0.1, f * 0.6]);
    e.hand.rotateZ(Math.sin(wave * 6) * 1.2);
  }

  function course({ side, pool }, now) {
    const p = g.players[side], t = g.t, run = distance(t), used = { goose: 0, coffee: 0, puddle: 0 };
    g.items.forEach((item, i) => {
      const ahead = distance(item.at) - run, gone = p.gone.get(i), shooed = gone?.how === 'shoo' ? t - gone.t : null;
      if (gone && gone.how !== 'shoo' && gone.how !== 'puddle') return;
      if (shooed === null ? ahead > 60 || ahead < -4 : shooed > 0.9) return;
      const o = pool[item.type][used[item.type]];
      if (!o) return;
      used[item.type]++;
      o.visible = true;
      o.position.set(item.x * X, 0, -ahead);
      if (item.type === 'puddle') return o.position.y = 0.005;
      if (item.type === 'coffee') { o.position.y = 0.22 + Math.sin(now * 5 + i) * 0.08; o.scale.setScalar(item.boost ? 1.8 : 1.3); o.rotation.set(0, now * 2 + i, 0.12); return; }
      const { Head, WingL, WingR } = o.userData.parts, angry = ahead < 14;
      let flap = 0.1 + Math.max(0, Math.sin(now * (angry ? 13 : 6) + i)) * (angry ? 1 : 0.25);
      o.rotation.set(0, -item.x * 0.2, Math.sin(now * 8 + i) * 0.09);
      o.scale.setScalar(item.giant ? 2.05 : 1.18);
      Head.rotation.x = angry ? Math.max(0, Math.sin(now * 7 + i * 2)) ** 3 * 0.55 : 0;
      if (shooed !== null) {
        const away = item.x < p.x ? -1 : 1;
        o.position.set(item.x * X + away * shooed * 4.5, shooed * 4.2, -(distance(item.at) - distance(gone.t)) - shooed * 3);
        o.rotation.set(-shooed * 3, shooed * 11 * away, -shooed * 5 * away);
        flap = 0.9 + Math.sin(now * 30) * 0.8;
      }
      WingL.rotation.set(0, -flap * 0.7, flap);
      WingR.rotation.set(0, flap * 0.7, -flap);
    });
    for (const type in pool) for (let k = used[type]; k < POOL[type]; k++) pool[type][k].visible = false;
  }

  function heart(x, cx, cy, full) {
    x.fillStyle = full ? '#e8394f' : 'rgb(16 36 62 / .35)';
    x.beginPath(); x.moveTo(cx, cy + 20);
    x.bezierCurveTo(cx - 40, cy - 6, cx - 20, cy - 34, cx, cy - 12);
    x.bezierCurveTo(cx + 20, cy - 34, cx + 40, cy - 6, cx, cy + 20);
    x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
  }

  // The flat layer of one view: labels pinned to the 3D world, hearts and the recharge bar.
  function labels(x, side, now) {
    const p = g.players[side], t = g.t, run = distance(t), i = views.indexOf(side), alone = views.length === 1;
    const pin = (words, at, size) => {
      const [px, high] = toStage(at, own[i].e.cam), py = Math.max(250, high), cx = px - (alone ? 800 : 400 + i * 800);
      x.strokeStyle = INK; x.lineWidth = 10; x.lineJoin = 'round';
      text(x, '', 0, 0, size); // sets the font for the outline
      x.strokeText(words, cx, py);
      text(x, words, cx, py, size);
    };
    g.items.forEach((o, i) => {
      const soon = o.at - t, ahead = distance(o.at) - run;
      if (p.gone.has(i) || soon <= 0) return;
      if (o.type === 'goose' && soon < 1.4 && ahead > 1.5 && (now * 2 + i) % 2 < 1.2) pin(o.giant ? 'Giant! +4' : 'Honk!', [o.x * X, o.giant ? 2.9 : 1.75, -ahead], 46);
      if (o.type === 'coffee' && soon < 2 && ahead > 2) pin(o.boost === 'shield' ? 'Shield +1' : o.boost ? 'Refill +1' : '+1', [o.x * X, 1.15, -ahead], 40);
    });
    if (t < p.slow) pin('Splash! Slow feet', [p.x * X, 0.4, -2.6], 40);
    const size = alone ? 1.4 : 1;
    x.save(); x.translate(0, alone ? 180 : 166); x.scale(size, size);
    for (let i = 0; i < 3; i++) heart(x, (i - 1) * 62, 0, i < p.hearts);
    x.restore();
    if (t < p.safe) {
      x.save(); x.translate(0, alone ? 778 : 816); x.scale(size, size);
      x.fillStyle = INK; x.beginPath(); x.roundRect(-100, -22, 200, 44, 18); x.fill();
      text(x, `Safe ${(p.safe - t).toFixed(1)}s`, 0, 1, 27, '#7df5ef');
      x.restore();
    }
    const full = Math.min(1, 1 - (p.ready - t) / RECHARGE);
    x.save(); x.translate(0, alone ? 850 : 871); x.scale(size, size);
    x.fillStyle = INK; x.beginPath(); x.roundRect(-160, -23, 320, 46, 23); x.fill();
    x.fillStyle = full < 1 ? '#6d7f99' : COLORS[side]; x.beginPath(); x.roundRect(-154, -17, 34 + 274 * full, 34, 17); x.fill();
    text(x, full < 1 ? 'Recharging' : 'Flick to shoo', 0, 1, 26, full < 1 ? '#fff' : INK);
    x.restore();
  }

  return {
    begin(now) {
      if (start === null) start = now;
      else for (const p of g.players) p.safe = now - start + 1.2;
      table.call(`${['Cedar walk', 'Library quad', 'Shore trail'][route]}: run!`);
      for (const s of [0, 1]) say(s, 'Run!', 'Tilt to dodge, flick to shoo');
    },
    swing,
    update(now) {
      const t = now - start, late = g.t >= ROUND;
      for (const s of [0, 1]) if (isCpu(s)) computer(s, now);
      for (const e of step(g, t, [0, 1].map(s => hands[s][0] / TILT))) {
        if (e.type === 'goose') { hitAt[e.side] = t; say(e.side, 'Honk!', `Hearts left: ${g.players[e.side].hearts}`, 200); table.sound(180, 0.4, 0.25); table.shake(); }
        else if (e.type === 'coffee') { say(e.side, 'Coffee! +1', e.boost === 'shield' ? 'Shield for 2.5 seconds' : e.boost ? 'Ready to shoo' : '', 30); table.sound(900, 0.3); }
        else if (e.type === 'puddle') table.sound(300, 0.2);
        else for (const s of [0, 1]) say(s, s === e.side ? 'You win!' : 'So close', `${total(g.players[s])} to ${total(g.players[1 - s])}`, s === e.side ? 60 : 150);
      }
      if (!late && t >= ROUND && g.winner === null) table.call('Tie! Next point wins');
    },
    result() {
      if (g.winner === null) return null;
      const [w, l] = [g.players[g.winner], g.players[1 - g.winner]];
      return { winner: g.winner, text: l.hearts || !w.hearts ? `${total(w)} to ${total(l)}, hearts count 3` : `${nameOf(1 - g.winner)} ran out of hearts` };
    },
    draw(x, now, edges) {
      const run = distance(g.t);
      for (const { o, at, length } of scrolling) o.position.z = (at + run) % length - length + 12;
      lawn.position.z = -40 + run % PATCH;
      for (const s of [0, 1]) runner(s, now);
      for (const o of own) { view(o); course(o, now); }
      render(scene, own.map(o => o.e.cam), now);
      split(x, edges, side => labels(x, side, now), views);
      scoreboard(x, g.players.map(total), [nameOf(0), nameOf(1)], g.t < ROUND ? Math.ceil(ROUND - g.t) : 'Tie');
    },
  };
}
