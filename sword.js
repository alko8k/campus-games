import { newFight, attack, blocks, tick, EDGE } from './sword-rules.js';
import { split, scoreboard, text, COLORS, INK } from './draw.js';
import { THREE, newScene, bay, person, eyes, model, paint, point, render, toStage } from './world.js';

export const TITLE = 'Sword fight';
export const HOW = 'Flick to cut, hold your sword square across a cut to block. Hits in a row push double.';

const HAND = [0.28, -0.42, 1.05], LEN = 0.95; // only used to aim a cut that has no travel (touch, mouse)
const POSES = [[0, 1, 0.2], [0.9, 0.4, 0.2], [-0.9, 0.4, 0.2], [0.7, 0.7, 0.2], [-0.7, 0.7, 0.2]];
const APART = 0.95, STEP = 0.5, SEA = -1.2, SPLASH = 0.7; // metres from the middle, metres per hit, water height, seconds until they land
const unit = v => { const k = Math.hypot(...v) || 1; return v.map(q => q / k); };

export function create(table) {
  const { hands, isCpu, nameOf, say, views } = table;
  let g = newFight(0);
  const cut = [null, null], trail = [[[], []], [[], []]]; // trail[view][sword]
  let flash = null, cpu = [null, null], clock = 0, drawnAt = 0, shown = 0; // shown: where the middle of the fight is along the pier

  const scene = newScene({ sun: [7, 9, 2], focus: [0, 0.8, 0], reach: 4.5 });
  bay(scene, { deck: false, sea: SEA, around: true });
  const fill = new THREE.DirectionalLight('#ffffff', 0.7);
  fill.position.set(-4, 4, -8);

  const people = [0, 1].map(person);
  const own = views.map(s => eyes(s, people[s]));
  const sword = s => paint(model('sword', 'Sword'), 'FabricTint', COLORS[s]);
  const swords = people.map((p, s) => { const o = sword(s); p.right.add(o); return o; });
  const ownSwords = own.map((e, i) => { const o = sword(views[i]); e.hand.add(o); return o; });
  for (const o of [...people, ...own]) o.root.rotation.order = 'YXZ'; // so x leans them back, whichever way they face
  const drops = Array.from({ length: 26 }, () => model('sword', 'Drop')), ring = model('sword', 'Ring');
  scene.add(fill, model('sword', 'Pier'), ...people.map(p => p.root), ...own.map(e => e.root), ...drops, ring);
  const tip = new THREE.Vector3(), mid = new THREE.Vector3();

  // The sword swings through while a cut is in flight.
  function swung(side, dir, now) {
    const c = cut[side], p = c ? (now - c.at) / 0.3 : 1;
    if (p >= 1) return dir;
    const k = Math.sin(p * Math.PI), sweep = Math.sin((p - 0.5) * Math.PI) * 1.2;
    return unit([dir[0] * (1 - k) + c.v[0] * sweep * k, dir[1] * (1 - k) + c.v[1] * sweep * k, dir[2] * (1 - k) + k]);
  }

  function swing(s, power, travel, now) {
    let v = travel;
    if (!v) {
      // Perpendicular to the blade as seen on screen, cutting inwards and down.
      const flat = ([px, py, pz]) => [px / Math.max(0.3, pz), py / Math.max(0.3, pz)];
      const a = flat(HAND), b = flat(HAND.map((q, i) => q + hands[s][i] * LEN));
      v = unit([a[1] - b[1], b[0] - a[0], 0]);
      if (v[0] > 0 || (v[0] === 0 && v[1] > 0)) v = v.map(q => -q);
    }
    if (!attack(g, s, v, now)) return;
    // The computer reads few cuts, but most that are rushed or go the same way as the last one, and turns its blade across them.
    const foe = 1 - s, old = cut[s], easy = old && (now - old.at < 0.6 || Math.abs(old.v[0] * v[0] + old.v[1] * v[1]) > 0.8);
    if (isCpu(foe) && cpu[foe] && Math.random() < (easy ? 0.75 : 0.15)) cpu[foe].pose = unit([v[0] > 0 ? v[1] : -v[1], Math.abs(v[0]) + 0.1, 0.2]);
    cut[s] = { v: unit([v[0], v[1], 0]), at: now };
    table.sound(240 + power * 200, 0.15, 0.08);
  }

  function computer(s, now) {
    const c = cpu[s] ??= { move: now, hit: now + 1.5, pose: POSES[0] };
    if (now >= c.move) {
      c.move = now + 1 + Math.random() * 0.5;
      c.pose = unit(POSES[Math.floor(Math.random() * POSES.length)]);
    }
    table.aim(s, c.pose);
    if (g.phase !== 'fight') { c.hit = now + 1.2; return; }
    if (now < c.hit) return;
    const ways = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4), 0]);
    const smart = Math.random() < 0.7 * (table.difficulty ?? 1), open = ways.filter(v => blocks(v, hands[1 - s]) !== smart);
    const list = open.length ? open : ways;
    swing(s, 0.5, list[Math.floor(Math.random() * list.length)], now);
    c.hit = now + (1.1 + Math.random()) / (table.difficulty ?? 1);
  }

  function newRound() {
    table.recenter();
    for (const s of [0, 1]) say(s, 'Sword up', 'Hold your sword up');
  }

  const fallTime = now => (g.fell !== null && (g.phase === 'fell' || g.phase === 'over') ? now - g.since : -1);
  const dirOf = s => (s ? -1 : 1); // which end of the pier is theirs, along z
  const splashZ = s => shown + dirOf(s) * (APART + 1.5);

  // How far through a cut they are: k rises and falls, sweep goes from one side to the other.
  function arcOf(s, now) {
    const c = cut[s], q = c ? (now - c.at) / 0.3 : 1, k = q < 1 ? Math.sin(q * Math.PI) : 0;
    return { k, sx: k && c.v[0] * Math.sin((q - 0.5) * Math.PI) * k, sy: k && c.v[1] * Math.sin((q - 0.5) * Math.PI) * k };
  }

  function pose(s, now) {
    const p = people[s], dir = dirOf(s), t = g.fell === s ? fallTime(now) : -1, { k, sx, sy } = arcOf(s, now);
    const hurt = flash?.type === 'hit' && flash.side !== s ? (now - flash.at) / 0.45 : 9;
    p.stand(now);
    p.face(hurt < 1.3 || t >= 0 ? 'ouch' : 'smile');
    p.root.position.set(0, 0, shown + dir * APART);
    p.root.rotation.set(hurt < 1 ? -Math.sin(hurt * Math.PI) * 0.1 : 0, s ? 0 : Math.PI, 0);
    // On guard: side on, knees bent, sword arm and right foot in front. A cut turns into a short lunge.
    const rock = hurt < 1 ? Math.sin(hurt * Math.PI) : 0, [r, u] = hands[s];
    p.body.position.y -= 0.1 + k * 0.05;
    p.body.position.z += 0.02 + k * 0.13 - rock * 0.08;
    p.body.rotation.set(0.08 + k * 0.12 - rock * 0.3, 0.5 + k * 0.25 - sx * 0.2, 0);
    p.head.rotation.set(0.04 - rock * 0.3, sx * 0.1, rock * flash?.v?.[0] * 0.25 || 0);
    p.footR.position.z += 0.26 + k * 0.26;
    p.footR.position.y += Math.sin(Math.min(1, k * 1.2) * Math.PI) * 0.05;
    p.footL.position.x += 0.06;
    p.footL.position.z -= 0.26;
    p.footL.rotation.y = 0.9;
    p.right.position.set(-0.2 - sx * 0.3 - r * 0.08, 1.06 + sy * 0.25 + (u - 0.6) * 0.1, 0.5 + k * 0.2);
    p.left.position.set(0.3, 1.0, -0.22 - k * 0.12);
    point(p.right, swung(s, hands[s], now));
    if (t < 0) return;
    if (t < 1.5) {
      // A step back into nothing, then over backwards into the water.
      const over = Math.min(1, t * 2.4);
      p.root.position.set(0, Math.max(-3, 1.1 * t - 4.2 * t * t), shown + dir * (APART + Math.min(t, 0.9)));
      p.root.rotation.x = -over * 1.5;
      p.body.rotation.x = 0.3 * over;
      p.left.position.set(0.55, 1.0 + 0.5 * over, 0.1);
      p.right.position.set(-0.5, 1.1 + 0.4 * over, 0.25);
      p.footR.position.set(-0.14, 0.1 + 0.3 * over, 0.3);
      p.footL.position.set(0.14, 0.1 + 0.15 * over, 0.1);
    } else {
      // ...and back up to the shoulders, treading water.
      const up = Math.min(1, (t - 1.5) * 3), tread = Math.sin(now * 4);
      p.root.position.set(0, SEA - 2.4 + up * 1.1 + tread * 0.03, splashZ(s));
      p.root.rotation.x = 0;
      p.head.rotation.x = -0.35;
      p.left.position.set(0.5 + tread * 0.08, 1.28, 0.28);
      p.footL.position.set(0.12, 0.2 + tread * 0.1, -0.1);
      p.footR.position.set(-0.12, 0.2 - tread * 0.1, 0);
    }
  }

  function splash(now) {
    const t = g.fell === null ? -1 : fallTime(now) - SPLASH, on = t >= 0;
    const z = on ? splashZ(g.fell) : 0;
    drops.forEach((d, i) => {
      const a = i * 2.4, out = 0.45 + (i % 5) * 0.22, vy = 2.4 + (i % 7) * 0.45, y = vy * t - 4.9 * t * t;
      d.visible = on && y > -0.05;
      d.position.set(Math.cos(a) * (0.25 + out * t), SEA + y, z + Math.sin(a) * (0.25 + out * t));
      d.rotation.y = i;
      d.scale.setScalar(1 + (i % 3) * 0.4);
    });
    ring.visible = on && t < 1.4;
    ring.position.set(0, SEA + 0.03, z);
    ring.scale.set(0.4 + t * 1.6, Math.max(0.1, 1.6 - t), 0.4 + t * 1.6);
  }

  // Their own view goes wherever their body does: rocked by hits, off the end, under the water and up again.
  function look(e, s, now) {
    const { root } = people[s], t = fallTime(now), { k, sx, sy } = arcOf(s, now), sunk = g.fell === s && t >= 0;
    const jolt = flash && now - flash.at < 0.3 ? Math.sin((now - flash.at) / 0.3 * Math.PI) : 0, tip = Math.min(1, Math.max(0, t) / 0.8);
    e.root.position.copy(root.position);
    e.root.rotation.copy(root.rotation);
    e.hold([(views.length > 1 ? -0.22 : -0.3) - sx * 0.4, 1.2 + sy * 0.25, 0.6 + k * 0.1], swung(s, hands[s], now));
    e.cam.position.set(0, 1.53 - k * 0.04, 0.1 + k * 0.12 - jolt * 0.08);
    // A hit already rocks the whole body back, so the eyes make up for most of it.
    e.cam.rotation.x = -0.1 + (sunk ? tip * 0.55 : root.rotation.x * 0.5 - tip * 0.4) + (flash?.type === 'hit' ? 0 : jolt * 0.05);
    e.cam.rotation.z = flash?.type === 'hit' && flash.side !== s ? jolt * flash.v[0] * 0.09 : -sx * 0.03;
  }

  // White swoosh behind a blade that is moving fast.
  function trailOf(x, i, s, now) {
    if (trail[i][s].at(-1)?.now === now) return; // paused
    const t = trail[i][s], { cam } = own[i], blade = views[i] === s ? ownSwords[i] : swords[s];
    const a = toStage(blade.localToWorld(mid.set(0, 0.5, 0)), cam), b = toStage(blade.localToWorld(tip.set(0, 0.95, 0)), cam);
    if (a[2] < 0 || b[2] < 0) return void (t.length = 0); // behind the eyes
    t.push({ a, b, now });
    while (now - t[0].now > 0.12) t.shift();
    for (let i = 1; i < t.length; i++) {
      const p = t[i - 1], q = t[i];
      if (Math.hypot(q.b[0] - p.b[0], q.b[1] - p.b[1]) / (q.now - p.now || 1) < 700) continue;
      x.fillStyle = `rgb(255 255 255 / ${0.55 * i / t.length})`;
      x.beginPath(); x.moveTo(p.b[0], p.b[1]); x.lineTo(q.b[0], q.b[1]); x.lineTo(q.a[0], q.a[1]); x.lineTo(p.a[0], p.a[1]); x.fill();
    }
  }

  // Hit streaks and block sparks, in stage units.
  function effects(x, side, cam, middle, now) {
    if (!flash || now - flash.at >= 0.35) return;
    const p = (now - flash.at) / 0.35, mine = flash.side === side;
    if (flash.type === 'hit') {
      const [vx, vy] = flash.v, way = mine ? 1 : -1; // mirrored for the victim
      const [cx, cy] = mine ? toStage([0, 1.15, shown - dirOf(side) * APART], cam) : [middle, 450];
      const r = mine ? 190 : 420, dx = way * vx * r, dy = -vy * r, w = 26 * (1 - p), nx = -vy * w, ny = -way * vx * w;
      x.beginPath(); x.moveTo(cx - dx, cy - dy); x.lineTo(cx + nx, cy + ny); x.lineTo(cx + dx, cy + dy); x.lineTo(cx - nx, cy - ny); x.closePath();
      x.fillStyle = mine ? '#fff' : '#ff3b30'; x.fill(); x.strokeStyle = INK; x.lineWidth = 4; x.stroke();
    } else {
      const [cx, cy] = toStage([0, 1.4, shown], cam);
      x.strokeStyle = '#fff3a0'; x.lineWidth = 12 * (1 - p); x.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6 + 0.2, r = 25 + p * (i % 2 ? 170 : 100) * (flash.perfect ? 2 : 1);
        x.beginPath(); x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * (r + 45), cy + Math.sin(a) * (r + 45)); x.stroke();
      }
    }
  }

  return {
    // Restarts the current round; rounds won are kept.
    begin(now) {
      g = { ...newFight(now), rounds: g.rounds, winner: g.winner, phase: g.winner === null ? 'ready' : 'over' };
      cut.fill(null); cpu = [null, null]; flash = null; shown = 0;
      for (const t of trail.flat()) t.length = 0;
      newRound();
    },
    swing,
    update(now) {
      clock = now;
      for (const s of [0, 1]) if (isCpu(s)) computer(s, now);
      const e = tick(g, now, hands, table.delay);
      if (!e) return;
      if (e.type === 'ready') return newRound();
      if (e.type === 'fight') {
        table.call('Fight!');
        for (const s of [0, 1]) say(s, 'Fight!', 'Hold your sword up');
        return table.sound(700, 0.3, 0.2);
      }
      const s = e.side, foe = 1 - s;
      if (e.type === 'clash') {
        flash = { type: 'clash', at: now };
        for (const p of [0, 1]) say(p, 'Clash!', '', 60);
        table.shake();
        return table.sound(900, 0.35, 0.15);
      }
      if (e.type === 'block') {
        if (isCpu(foe) && cpu[foe]) cpu[foe].hit = now + 0.4 / (table.difficulty ?? 1);
        flash = { type: 'block', at: now, side: s, perfect: e.perfect };
        if (e.perfect) { table.call('Perfect parry!'); table.shake(); }
        say(foe, e.perfect ? 'Perfect parry!' : 'Blocked!', 'Now cut back', 60);
        say(s, 'Blocked', 'You are wide open', 40);
        return table.sound(1100, 0.3, 0.1);
      }
      flash = { type: 'hit', at: now, side: s, v: e.v };
      if (e.counter) table.call('Counter!');
      say(s, e.counter ? 'Counter!' : 'Hit!', '', 40);
      say(foe, 'Ouch', '', 150);
      table.shake();
      table.sound(200, 0.4, 0.15);
      if (e.type === 'fell') { table.call(`${nameOf(foe)} fell in!`); table.sound(120, 0.4, 0.5); }
    },
    result: () => (g.winner === null || g.phase !== 'over' || clock - g.since < 3.25 ? null : { winner: g.winner, text: `${g.rounds[g.winner]} to ${g.rounds[1 - g.winner]}` }),
    draw(x, now, view) {
      const dt = Math.min(0.1, Math.max(0, now - drawnAt));
      drawnAt = now;
      // The winning cut and the start of the fall play at 40% speed.
      if (g.phase === 'over') now -= Math.min(0.65, Math.max(0, now - g.since) * 0.6);
      shown = g.phase === 'ready' ? 0 : shown + (-g.push * STEP - shown) * Math.min(1, dt * 9);
      for (const s of [0, 1]) pose(s, now);
      own.forEach((e, i) => look(e, views[i], now));
      splash(now);
      render(scene, own.map(e => e.cam), now);
      split(x, view, (side, part) => {
        const i = views.indexOf(side), { cam } = own[i], middle = views.length > 1 ? 400 + i * 800 : 800;
        if (cam.getWorldPosition(mid).y < SEA) { x.fillStyle = 'rgb(30 110 150 / .7)'; x.fillRect(part.L, part.T, part.R - part.L, part.B - part.T); }
        x.translate(-middle, 0); // back to stage units, still clipped to this half
        for (const s of [0, 1]) trailOf(x, i, s, now);
        effects(x, side, cam, middle, now);
        const left = g.counterUntil[side] - now - table.delay; // time to cut back after a block
        if (left <= 0 || g.phase !== 'fight') return;
        x.fillStyle = INK; x.beginPath(); x.roundRect(middle - 150, 790, 300, 84, 24); x.fill();
        text(x, 'Cut back!', middle, 819, 36);
        x.fillStyle = COLORS[side]; x.fillRect(middle - 124, 846, 248 * left / 0.95, 12);
      }, views);
      scoreboard(x, g.rounds, [nameOf(0), nameOf(1)]);
      const w = 440 / (EDGE * 2), edge = 800 + g.push * w;
      x.fillStyle = INK; x.beginPath(); x.roundRect(572, 128, 456, 34, 17); x.fill();
      x.fillStyle = COLORS[0]; x.fillRect(580, 136, edge - 580, 18);
      x.fillStyle = COLORS[1]; x.fillRect(edge, 136, 1020 - edge, 18);
      x.fillStyle = '#fff'; x.fillRect(edge - 4, 130, 8, 30);
    },
  };
}
