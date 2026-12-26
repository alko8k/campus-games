import { newGame, startRound, punch, tick, LAND, RECOVER, HEALTH, ROUND } from './boxing-rules.js';
import { scenery, split, buddy, scoreboard, text, COLORS, INK } from './draw.js';

export const TITLE = 'Boxing';
export const HOW = 'Flick to punch left, middle or right, and tilt your phone to lean out of the way.';
export const PRESS = true;

const REST = [0, 0.6, 0.8], PUNCHES = [[-1, 0, 0], null, [1, 0, 0]];
const clamp = (v) => Math.max(-0.8, Math.min(0.8, v));

export function create(table) {
  const { hands, isCpu, nameOf, say, aim } = table, g = newGame();
  const thrown = [null, null], hurt = [null, null], shown = [0, 0]; // for drawing: last punch, last hit taken, smoothed lean
  const nextPunch = [null, null], dodge = [null, null];
  let drawnAt = 0;

  function swing(s, power, travel, now) {
    if (!punch(g, s, travel, now)) return;
    thrown[s] = { dir: g.punch[s].dir, at: now };
    table.sound(260 + power * 120, 0.2, 0.06);
    // The computer sees the punch coming and dodges some of them.
    const d = 1 - s;
    if (isCpu(d) && Math.random() < 0.4) dodge[d] = { way: thrown[s].dir || (Math.random() < 0.5 ? -1 : 1), until: now + LAND + 0.15 };
  }

  function computer(now) {
    for (const s of [0, 1]) {
      if (!isCpu(s)) continue;
      // Attacker's left is our right, so leaning "the same number" as the punch direction gets away from it.
      const way = dodge[s] && now < dodge[s].until ? dodge[s].way : 0;
      aim(s, way ? [way * 0.6, 0.6, 0.53] : REST);
      nextPunch[s] ??= now + 0.9 + Math.random() * 0.9;
      if (now >= nextPunch[s]) {
        nextPunch[s] = now + 0.9 + Math.random() * 0.9;
        swing(s, Math.random(), PUNCHES[Math.floor(Math.random() * 3)], now);
      }
    }
  }

  function announce() {
    table.call(`Round ${g.round}`);
    for (const s of [0, 1]) say(s, `Round ${g.round}`, 'Flick to punch, tilt to dodge');
  }

  function update(now) {
    computer(now);
    for (const e of tick(g, hands, now)) {
      const s = e.by, d = 1 - s, w = e.winner;
      if (e.type === 'hit') {
        hurt[d] = { at: now, dir: e.dir, big: e.power === 2 };
        say(s, 'Pow!', e.power === 2 ? 'Double!' : e.power < 1 ? 'Guarded' : '', 40);
        say(d, 'Ouch', '', e.power === 2 ? 150 : 80);
        if (e.power === 2) table.shake();
        table.sound(e.power < 1 ? 200 : 130, 0.4, 0.15);
      } else if (e.type === 'miss') {
        say(s, 'Missed', '');
        say(d, 'Dodged!', '', 30);
        table.sound(520, 0.15, 0.08);
      } else if (e.type === 'round' || e.type === 'over') {
        table.call(e.type === 'over' ? `${nameOf(w)} wins!` : `${nameOf(w)} takes the round`);
        say(w, 'You win!', e.type === 'over' ? 'Champion' : 'That round', 60);
        say(1 - w, 'So close', e.type === 'over' ? 'Good fight' : 'Next round soon', 150);
        table.sound(660, 0.4, 0.4);
      } else if (e.type === 'sudden') {
        table.call('Next hit wins!');
        for (const p of [0, 1]) say(p, 'Next hit wins', '', 100);
      } else announce();
    }
  }

  function glove(x, px, py, r, side, flip) {
    x.save();
    x.translate(px, py);
    x.scale(flip, 1);
    x.lineWidth = Math.max(5, r * 0.08); x.strokeStyle = INK;
    const part = (color, draw) => { x.fillStyle = color; x.beginPath(); draw(); x.fill(); x.stroke(); };
    part('#fff', () => x.roundRect(-r * 0.55, r * 0.65, r * 1.1, r * 0.6, r * 0.15));
    part(COLORS[side], () => x.arc(0, 0, r, 0, 7));
    part(COLORS[side], () => x.ellipse(-r * 0.72, r * 0.25, r * 0.32, r * 0.48, 0.5, 0, 7));
    x.strokeStyle = 'rgb(255 255 255 / .8)'; x.beginPath(); x.arc(0, 0, r * 0.68, -1.9, -0.7); x.stroke();
    x.restore();
  }

  function star(x, px, py, r) {
    x.beginPath();
    for (let i = 0; i < 18; i++) { const a = (i * Math.PI) / 9, q = i % 2 ? r * 0.5 : r; x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q); }
    x.closePath();
    x.fillStyle = '#fff'; x.fill(); x.lineWidth = 8; x.strokeStyle = INK; x.stroke();
  }

  // 0 at rest, 1 at the moment the punch lands, back to 0 over the recovery.
  const reach = (s, now) => {
    const t = thrown[s] ? now - thrown[s].at : 9;
    return t < LAND ? t / LAND : Math.max(0, 1 - (t - LAND) / RECOVER);
  };
  const mix = (a, b, p) => a + (b - a) * p;

  function view(x, side, half, now) {
    const foe = 1 - side, [r, u] = hands[side], [fr, fu] = hands[foe];
    const world = -shown[side] * 90; // our own lean slides everything else the other way
    scenery(x, half, { center: world });

    const lean = -shown[foe] * 0.36, S = 1.15, py = 885, t = now - (hurt[foe]?.at ?? -9);
    const fp = reach(foe, now);
    const rival = () => buddy(x, {
      x: world, y: py, side: foe, facing: 0, scale: S, now, lean,
      hand: null, // buddy paints skin over whatever it holds, so the glove is drawn on its own
    });
    rival();
    if (t < 0.35) {
      // Redraw just the head, squashed wide.
      const bob = Math.sin(now * 3 + foe * 2) * 4;
      x.save();
      x.translate(world, py); x.scale(S, S); x.translate(0, bob); x.rotate(lean); x.translate(0, -402);
      x.scale(1.35, 0.72);
      x.beginPath(); x.arc(0, 0, 82, 0, 7); x.clip();
      x.translate(0, 402); x.rotate(-lean); x.translate(0, -bob); x.scale(1 / S, 1 / S); x.translate(-world, -py);
      rival();
      x.restore();
      star(x, world + Math.sin(lean) * 460 - hurt[foe].dir * 80, py - 450, hurt[foe].big ? 120 : 75);
      text(x, hurt[foe].big ? 'Double!' : 'Pow!', world + Math.sin(lean) * 460 - hurt[foe].dir * 80, py - 450, hurt[foe].big ? 48 : 36, INK);
    }
    // Their punch flies at us: their left is our right.
    if (!fp) glove(x, world - 110 - clamp(fr) * 190 + lean * 300, 610 - clamp(fu - 0.6) * 150, 65, foe, -1);
    else glove(x, mix(world - 110 - clamp(fr) * 190, -thrown[foe].dir * 210, fp), mix(610, 570, fp), mix(65, 165, fp), foe, -1);

    const p = reach(side, now);
    const gx = 170 + shown[side] * 60 + clamp(r) * 300, gy = 770 - clamp(u - 0.6) * 220;
    if (p) glove(x, mix(gx, world + thrown[side].dir * 140, p), mix(gy, 490, p), mix(115, 75, p), side, 1);
    else glove(x, gx, gy, 115, side, 1);

    if (now - (hurt[side]?.at ?? -9) < 0.3) star(x, -hurt[side].dir * 240, 600, hurt[side].big ? 190 : 120);
    const state = now < g.wobbleUntil[side] ? 'Wobble!' : g.lean[side] ? (g.lean[side] < 0 ? 'Leaning left' : 'Leaning right') : g.guard[side] ? 'Guarding' : '';
    if (state) {
      x.fillStyle = INK; x.beginPath(); x.roundRect(-130, 828, 260, 56, 28); x.fill();
      text(x, state, 0, 857, 32);
    }
  }

  return {
    begin(now) {
      startRound(g, now);
      thrown.fill(null); hurt.fill(null); nextPunch.fill(null); dodge.fill(null);
      announce();
    },
    swing,
    update,
    result: () => (g.winner === null ? null : { winner: g.winner, text: `${g.wins[g.winner]} to ${g.wins[1 - g.winner]} in rounds` }),
    draw(x, now, visible) {
      const ease = 1 - Math.exp(-Math.min(0.1, Math.max(0, now - drawnAt)) * 18);
      drawnAt = now;
      for (const s of [0, 1]) shown[s] += (g.lean[s] - shown[s]) * ease;
      split(x, visible, (side, half) => view(x, side, half, now));
      const left = Math.max(0, Math.ceil(g.ends - now));
      scoreboard(x, g.wins, [nameOf(0), nameOf(1)], g.winner !== null || g.nextAt !== null ? 'End' : g.sudden ? '!' : Math.min(ROUND, left));
      for (const s of [0, 1]) {
        const at = s ? 880 : 320, w = (400 * g.health[s]) / HEALTH;
        x.fillStyle = INK; x.beginPath(); x.roundRect(at - 5, 127, 410, 40, 14); x.fill();
        x.fillStyle = COLORS[s]; x.fillRect(s ? at : at + 400 - w, 132, w, 30);
      }
    },
  };
}
