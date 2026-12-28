import { newGame, step, flick, total, distance, ROUND, RECHARGE, REACH } from './geese-rules.js';
import { split, scoreboard, text, INK, COLORS } from './draw.js';
import { THREE, newScene, bay, person, model, point, camera, render, toStage } from './world.js';

export const TITLE = 'Goose chase';
export const HOW = 'Tilt to dodge, flick to shoo. Each heart is worth 3 points. Lose all three and you’re out.';

const X = 1.25; // metres from the middle of the path to the edge of where a runner can go
const POOL = { goose: 16, coffee: 12, puddle: 10 }; // per side, more than are ever in view
const TILT = 0.45; // hand lean that reaches the edge of the path

export function create(table) {
  const { hands, isCpu, nameOf, say } = table, g = newGame((Math.random() * 1e9) | 0);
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
    const skill = table.difficulty ?? 1;
    const seen = ahead.filter(o => notes.get(o.i) > 0.15 / skill);
    let to = seen.find(o => o.type === 'coffee')?.x ?? p.x * 0.8;
    const danger = seen.find(o => o.type === 'goose' && Math.abs(o.x - to) < (o.giant ? 0.6 : 0.45));
    if (danger) to = danger.x + (danger.x > 0 ? -0.6 : 0.6);
    table.aim(side, [to * TILT, Math.sqrt(1 - (to * TILT) ** 2), 0]);
    if (seen.some(o => o.type === 'goose' && o.at - g.t < 0.5 && Math.abs(o.x - p.x) < REACH.x && notes.get(o.i) > 0.55 / skill)) swing(side, 0.5, null, now);
  }

  // One campus path, shared: both jog the same course. Only the runner and the things on the path differ per half.
  const scene = newScene({ focus: [0, 0, -7], reach: 11 });
  bay(scene, { deck: false, sea: -0.6, firs: [] });
  const route = ['Cedar walk', 'Library quad', 'Shore trail'][g.route];
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(g.route === 2 ? 8 : 300, 90), new THREE.MeshStandardMaterial({ color: ['#5f9e5a', '#d5b38b', '#e0c590'][g.route], roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2; lawn.position.set(0, -0.05, -40); lawn.receiveShadow = true;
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
  for (let k = 0; k < 24; k++) for (const d of [-1, 1]) {
    if (g.route === 2 && d === 1) continue;
    if (g.route === 1 && k % 3 !== 0) {
      if (k % 3 === 1) continue;
      const hall = new THREE.Group();
      const brick = new THREE.MeshStandardMaterial({ color: '#aa6048' });
      const glass = new THREE.MeshStandardMaterial({ color: '#bce5f3' });
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 5, 8), brick);
      wall.position.y = 2.5;
      hall.add(wall);
      for (const y of [1.4, 3.5]) {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(4.05, 1.1, 7.6), glass);
        pane.position.y = y;
        hall.add(pane);
      }
      scroll(hall, d * 7, k * 4, 96);
      continue;
    }
    const far = k % 2, f = scroll(model('bay', 'Fir'), d * (3.7 + far * 3 + (k * 7 % 5) * 0.25), k * 4 + (d > 0 ? 2 : 0), 96, k * d);
    f.scale.setScalar(0.75 + (k * 3 % 4) * 0.13 + far * 0.35);
  }
  for (let k = 0; k < 6; k++) {
    scroll(model('geese', 'Lamp'), k % 2 ? 2.15 : -2.15, k * 16 + 7, 96);
    const d = k % 3 ? 1 : -1;
    scroll(model('geese', 'Bench'), d * 2.75, k * 16 + 14, 96, -d * Math.PI / 2);
  }

  const sides = [0, 1].map(side => {
    const only = new THREE.Group(), me = person(side), book = model('geese', 'Book');
    only.userData.only = side;
    me.right.add(book);
    only.add(me.root);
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
    scene.add(only);
    return { me, pool, cam: camera(55, [0, 2.7, 4.3], [0, 0.7, -10]) };
  });

  function runner(side, now) {
    const { me, cam } = sides[side], p = g.players[side], t = g.t, [r, u, f] = hands[side];
    const tilt = Math.max(-0.6, Math.min(0.6, r)), hurt = t - hitAt[side];
    const step = t * (t < p.slow ? 7 : 13) + side * 2, swayed = Math.sin(step);
    const wave = Math.sin(Math.min(1, Math.max(0, (t - waved[side]) / 0.35)) * Math.PI);
    const hop = hurt < 0.45 ? Math.sin(hurt / 0.45 * Math.PI) * 0.45 : 0;
    me.stand(now);
    me.root.position.set(p.x * X, Math.abs(Math.cos(step)) * 0.09 + hop, 0);
    const skid = t < p.slow ? Math.sin((p.slow - t) * 14) : 0;
    me.root.rotation.set(-hop * 0.4, Math.PI + skid * 0.4, tilt * 0.45 + skid * 0.26 + hop * 0.8);
    me.head.scale.set(1 + hop * 0.4, 1 - hop * 0.32, 1 + hop * 0.3); // facing away, leaning into the turn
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
    cam.position.set(p.x * X * 0.45, 2.7 + (hurt < 0.4 ? Math.sin(hurt * 60) * (0.4 - hurt) * 0.25 : 0), 4.3);
  }

  function course(side, now) {
    const { pool } = sides[side], p = g.players[side], t = g.t, run = distance(t), used = { goose: 0, coffee: 0, puddle: 0 };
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
      if (item.type === 'coffee') { o.position.y = 0.22 + Math.sin(now * 5 + i) * 0.08; o.scale.setScalar(item.boost ? 1.7 : 1.3); o.rotation.set(0, now * 2 + i, 0.12); return; }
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

  // The flat layer of one half: labels pinned to the 3D world, hearts and the recharge bar.
  function labels(x, side, now) {
    const p = g.players[side], t = g.t, run = distance(t);
    const pin = (words, at, size) => { const [px, py] = toStage(at, sides[side].cam, side); text(x, words, px - (side ? 1200 : 400), py, size, INK); };
    g.items.forEach((o, i) => {
      const soon = o.at - t, ahead = distance(o.at) - run;
      if (p.gone.has(i) || soon <= 0) return;
      if (o.type === 'goose' && soon < 1.4 && (now * 2 + i) % 2 < 1.2) pin(o.giant ? 'GIANT • +4' : 'Honk!', [o.x * X + 0.35, o.giant ? 2.55 : 1.55, -ahead], 46);
      if (o.type === 'coffee' && soon < 2 && ahead > 2) pin(o.boost === 'shield' ? 'Shield +1' : o.boost ? 'Refill +1' : '+1', [o.x * X, 1.05, -ahead], 40);
    });
    if (t < p.safe) {
      x.fillStyle = INK; x.beginPath(); x.roundRect(-110, 768, 220, 46, 18); x.fill();
      text(x, `Safe ${(p.safe - t).toFixed(1)}s`, 0, 792, 28, '#7df5ef');
    }
    if (t < p.slow) pin('Splash! Slow feet', [p.x * X, 2.15, 0], 34);
    for (let i = 0; i < 3; i++) heart(x, (i - 1) * 62, 166, i < p.hearts);
    const full = Math.min(1, 1 - (p.ready - t) / RECHARGE);
    x.fillStyle = INK; x.beginPath(); x.roundRect(-160, 848, 320, 46, 23); x.fill();
    x.fillStyle = full < 1 ? '#6d7f99' : COLORS[side]; x.beginPath(); x.roundRect(-154, 854, 34 + 274 * full, 34, 17); x.fill();
    text(x, full < 1 ? 'Recharging' : 'Flick to shoo', 0, 872, 26, full < 1 ? '#fff' : INK);
  }

  return {
    begin(now) {
      if (start === null) start = now;
      else for (const p of g.players) p.safe = now - start + 1.2;
      table.call(`${route} • Run!`);
      for (const s of [0, 1]) say(s, 'Run!', 'Tilt to dodge, flick to shoo');
    },
    swing,
    update(now) {
      const t = now - start, late = g.t >= ROUND;
      for (const s of [0, 1]) if (isCpu(s)) computer(s, now);
      for (const e of step(g, t, [0, 1].map(s => hands[s][0] / TILT))) {
        if (e.type === 'goose') { hitAt[e.side] = t; say(e.side, 'Honk!', `Hearts left: ${g.players[e.side].hearts}`, 200); table.sound(180, 0.4, 0.25); table.shake(); }
        else if (e.type === 'coffee') { say(e.side, 'Coffee! +1', e.boost === 'shield' ? 'Shield for 2.5s' : e.boost ? 'Ready to shoo!' : '', 30); table.sound(900, 0.3); }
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
    draw(x, now, view) {
      const run = distance(g.t);
      for (const { o, at, length } of scrolling) o.position.z = (at + run) % length - length + 12;
      for (const s of [0, 1]) { runner(s, now); course(s, now); }
      render(scene, sides.map(s => s.cam), now);
      split(x, view, side => labels(x, side, now));
      scoreboard(x, g.players.map(total), [nameOf(0), nameOf(1)], g.t < ROUND ? Math.ceil(ROUND - g.t) : 'Tie');
    },
  };
}
