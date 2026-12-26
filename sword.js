import { newFight, attack, blocks, tick, EDGE } from './sword-rules.js';
import { split, scenery, buddy, scoreboard, COLORS, INK, SKIN } from './draw.js';

export const TITLE = 'Sword fight';
export const HOW = 'Flick across to cut, hold your sword across a cut to block. Four hits and they fall in.';

const HAND = [0.28, -0.42, 1.05], LEN = 0.95, RIVAL_Z = 2.6;
const BLADE = ['#ffd978', '#ff9c8b'];
const POSES = [[0, 1, 0.2], [0.9, 0.4, 0.2], [-0.9, 0.4, 0.2], [0.7, 0.7, 0.2], [-0.7, 0.7, 0.2]];
const unit = v => { const k = Math.hypot(...v) || 1; return v.map(q => q / k); };
const project = ([px, py, pz]) => { const z = Math.max(0.3, pz); return [620 * px / z, 430 - 620 * py / z, z]; };

export function create(table) {
  const { hands, isCpu, nameOf, say } = table;
  let g = newFight(0);
  const cut = [null, null], trail = [[], []];
  let flash = null, cpu = [null, null], lastNow = 0;

  const poly = (x, pts, fill, line = 5) => {
    x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath();
    x.fillStyle = fill; x.fill();
    if (line) { x.strokeStyle = INK; x.lineWidth = line; x.lineJoin = 'round'; x.stroke(); }
  };

  // Hilt and tip of a sword on screen. dir is [right, up, forward] from the hand.
  const ends = (hand, dir) => [project(hand), project(hand.map((v, i) => v + dir[i] * LEN))];

  function sword(x, [a, b], side) {
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    const wa = 36 / a[2], wb = 24 / b[2], nx = -dy, ny = dx;
    const at = (p, along, across) => [p[0] + dx * along + nx * across, p[1] + dy * along + ny * across];
    poly(x, [at(a, 0, wa), at(b, 0, wb), at(b, wb, wb * 0.6), at(b, wb * 1.3, 0), at(b, wb, -wb * 0.6), at(b, 0, -wb), at(a, 0, -wa)], BLADE[side]);
    const u = 1 / a[2];
    poly(x, [at(a, 0, 11 * u), at(a, -75 * u, 11 * u), at(a, -75 * u, -11 * u), at(a, 0, -11 * u)], '#8a5a34');
    poly(x, [at(a, 8 * u, 44 * u), at(a, -12 * u, 44 * u), at(a, -12 * u, -44 * u), at(a, 8 * u, -44 * u)], COLORS[side]);
    x.fillStyle = SKIN[side]; x.beginPath(); x.arc(...at(a, -40 * u, 0), 24 * u, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 4; x.stroke();
  }

  function trailOf(x, side, key, seg, now) {
    const t = trail[side][key] ??= [];
    t.push({ a: seg[0], b: seg[1], now });
    while (now - t[0].now > 0.12) t.shift();
    for (let i = 1; i < t.length; i++) {
      const p = t[i - 1], q = t[i];
      if (Math.hypot(q.b[0] - p.b[0], q.b[1] - p.b[1]) / (q.now - p.now || 1) < 700) continue;
      poly(x, [p.b, q.b, q.a.map((v, k) => (v + q.b[k]) / 2), p.a.map((v, k) => (v + p.b[k]) / 2)], `rgb(255 255 255 / ${0.45 * i / t.length})`, 0);
    }
  }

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
      const [a, b] = ends(HAND, hands[s]);
      v = unit([b[1] - a[1], b[0] - a[0], 0]);
      if (v[0] > 0 || (v[0] === 0 && v[1] > 0)) v = v.map(q => -q);
    }
    if (!attack(g, s, v, now)) return;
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
    const smart = Math.random() < 0.6, open = ways.filter(v => blocks(v, hands[1 - s]) !== smart);
    const list = open.length ? open : ways;
    swing(s, 0.5, list[Math.floor(Math.random() * list.length)], now);
    c.hit = now + 1.2 + Math.random();
  }

  function newRound() {
    table.recenter();
    for (const s of [0, 1]) say(s, 'Sword up', 'Hold your sword up');
  }

  function world(x, side, view, now) {
    const foe = 1 - side, ground = -1.15;
    const fallen = g.fell !== null && (g.phase === 'fell' || g.phase === 'over');
    const t = fallen ? now - g.since : 0;
    scenery(x, view, { horizon: 430, deck: null, center: 0 });

    // Dock: you stand at the near end; the far end is the rival's room to retreat.
    const room = EDGE + (side ? g.push : -g.push); // hits left before the rival falls
    const far = RIVAL_Z + 0.2 + Math.max(0, room - 1) * 0.55;
    const at = (px, z) => project([px, ground, z]);
    x.fillStyle = INK;
    for (const z of [far, (far + 1.4) / 2]) for (const px of [-1, 1]) { const p = at(px, z); x.fillRect(p[0] - 8, p[1], 16, 260 / z); }
    poly(x, [at(-1, 0.6), at(-1, far), at(1, far), at(1, 0.6)], '#d3a878');
    for (let z = far - 0.3; z > 0.6; z -= 0.3) { x.strokeStyle = '#b98a5c'; x.lineWidth = 3; x.beginPath(); x.moveTo(...at(-1, z).slice(0, 2)); x.lineTo(...at(1, z).slice(0, 2)); x.stroke(); }
    poly(x, [at(-1, far), at(1, far), [at(1, far)[0], at(1, far)[1] + 30 / far], [at(-1, far)[0], at(-1, far)[1] + 30 / far]], '#8a5a34');

    const sink = fallen && g.fell === foe ? t : 0;
    const feet = at(0, RIVAL_Z), scale = 620 * 1.55 / RIVAL_Z / 480;
    const hitAgo = flash && flash.type === 'hit' && flash.side === side ? now - flash.at : 9;
    const lean = hitAgo < 0.3 ? Math.sin(hitAgo / 0.3 * Math.PI) * 0.2 : 0;
    if (sink < 0.9) {
      x.save();
      if (sink) { x.beginPath(); x.rect(view.L, view.T, view.R - view.L, feet[1] + 60 - view.T); x.clip(); x.translate(0, sink * sink * 700); }
      buddy(x, { x: feet[0], y: feet[1], side: foe, facing: 0, scale, now, lean, hand: null, other: [-80, -200] });
      // Mirrored: the rival faces us.
      const [r, u, f] = swung(foe, hands[foe], now);
      const seg = ends([-HAND[0], HAND[1] + 0.05, RIVAL_Z - 0.35], [-r, u, -f]);
      sword(x, seg, foe);
      trailOf(x, side, 1, seg, now);
      x.restore();
    }
    if (sink > 0.35 && sink < 1.8) {
      const p = (sink - 0.35) / 1.45;
      x.fillStyle = '#eaf7ff';
      for (let i = 0; i < 22; i++) {
        const vx = i * 223 % 520 - 260, vy = 300 + i * 137 % 420;
        x.beginPath(); x.arc(feet[0] + vx * p, feet[1] + 40 - vy * p + 600 * p * p, 20 * (1 - p) + 4, 0, 7); x.fill();
      }
    }

    const seg = ends(HAND, swung(side, hands[side], now));
    trailOf(x, side, 0, seg, now);
    sword(x, seg, side);

    if (flash && now - flash.at < 0.35) {
      const p = (now - flash.at) / 0.35, mine = flash.side === side;
      if (flash.type === 'hit') {
        const [vx, vy] = flash.v, way = mine ? 1 : -1; // mirrored for the victim
        const cx = 0, cy = mine ? 420 : 450, r = mine ? 190 : 420;
        const dx = way * vx * r, dy = -vy * r, w = 26 * (1 - p), nx = -vy * w, ny = -way * vx * w;
        poly(x, [[cx - dx, cy - dy], [cx + nx, cy + ny], [cx + dx, cy + dy], [cx - nx, cy - ny]], mine ? '#fff' : '#ff3b30', 4);
      } else {
        x.strokeStyle = '#fff3a0'; x.lineWidth = 9 * (1 - p); x.lineCap = 'round';
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6 + 0.2, r = 30 + p * (i % 2 ? 190 : 120);
          x.beginPath(); x.moveTo(Math.cos(a) * r, 400 + Math.sin(a) * r); x.lineTo(Math.cos(a) * (r + 45), 400 + Math.sin(a) * (r + 45)); x.stroke();
        }
      }
    }

    // Your own fall: the water rises over the view.
    if (fallen && g.fell === side) {
      const top = Math.max(view.T, view.B - t * 2200);
      x.fillStyle = '#1d5c86'; x.beginPath(); x.moveTo(view.L, view.B);
      for (let px = view.L; px <= view.R + 30; px += 30) x.lineTo(px, top + Math.sin(px / 60 + now * 6) * 16);
      x.lineTo(view.R + 30, view.B); x.fill();
      x.strokeStyle = 'rgb(255 255 255 / .7)'; x.lineWidth = 5;
      for (let i = 0; i < 16; i++) {
        const by = view.B - ((t * 260 + i * 97) % 900);
        if (by > top + 30) { x.beginPath(); x.arc((i * 173 % 740) - 370, by, 8 + i % 4 * 5, 0, 7); x.stroke(); }
      }
    }
  }

  return {
    // Restarts the current round; rounds won are kept.
    begin(now) {
      g = { ...newFight(now), rounds: g.rounds, winner: g.winner, phase: g.winner === null ? 'ready' : 'over' };
      cut.fill(null); cpu = [null, null]; flash = null;
      newRound();
    },
    swing,
    update(now) {
      for (const s of [0, 1]) if (isCpu(s)) computer(s, now);
      const e = tick(g, now, hands);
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
        flash = { type: 'block', at: now, side: s };
        say(foe, 'Blocked!', 'Now cut back', 60);
        say(s, 'They blocked it', '', 40);
        return table.sound(1100, 0.3, 0.1);
      }
      flash = { type: 'hit', at: now, side: s, v: e.v };
      say(s, 'Hit!', '', 40);
      say(foe, 'Ouch', '', 150);
      table.shake();
      table.sound(200, 0.4, 0.15);
      if (e.type === 'fell') { table.call(`${nameOf(foe)} fell in!`); table.sound(120, 0.4, 0.5); }
    },
    result: () => (g.winner === null || g.phase !== 'over' || lastNow - g.since < 2.6 ? null : { winner: g.winner, text: `${g.rounds[g.winner]} to ${g.rounds[1 - g.winner]}` }),
    draw(x, now, view) {
      lastNow = now;
      split(x, view, (side, half) => world(x, side, half, now));
      scoreboard(x, g.rounds, [nameOf(0), nameOf(1)]);
      const w = 440 / (EDGE * 2), mid = 800 + g.push * w;
      x.fillStyle = INK; x.beginPath(); x.roundRect(572, 128, 456, 34, 17); x.fill();
      x.fillStyle = COLORS[0]; x.fillRect(580, 136, mid - 580, 18);
      x.fillStyle = COLORS[1]; x.fillRect(mid, 136, 1020 - mid, 18);
      x.fillStyle = '#fff'; x.fillRect(mid - 4, 130, 8, 30);
    },
  };
}
