import { TOP, LIMIT, DIRS, readDir, newRace, arrow, flick, tick } from './wall-rules.js';
import { scenery, split, buddy, scoreboard, fir, text, COLORS, INK, SKIN } from './draw.js';

export const TITLE = 'Climb the wall';
export const HOW = 'Flick the way the arrow points. First to the top wins.';

const RISE = 90, FEET = 770, SIZE = 0.7;
const NAME = { up: 'Up', left: 'Left', right: 'Right', down: 'Dip' };
const TURN = { up: 0, right: 1, down: 2, left: 3 };
// Where the next hold sits, relative to the climber's feet.
const HOLD = { up: [20, -405], left: [-165, -250], right: [165, -250], down: [135, -55] };

export function create(table) {
  const { isCpu, nameOf, say, hands } = table, g = newRace((Math.random() * 2 ** 32) | 0);
  const shown = [0, 0], cpuAt = [null, null], reach = [{ at: -9 }, { at: -9 }], slipped = [false, false];
  let clock = 0, last = null;

  const cue = s => {
    const d = arrow(g, g.p[s].step);
    say(s, NAME[d], d === 'down' ? 'Flick down' : `Flick ${d}`);
  };

  function finish() {
    for (const s of [0, 1]) say(s, s === g.winner ? 'You win!' : 'So close', `${g.p[s].step} to ${g.p[1 - s].step}`, s === g.winner ? 60 : 150);
    table.call(`${nameOf(g.winner)} wins!`);
    table.sound(880, 0.4, 0.4);
  }

  function move(s, dir, now) {
    const want = arrow(g, g.p[s].step), e = flick(g, s, dir, now);
    if (!e) return;
    reach[s] = { at: now, dir: e === 'slip' ? dir : want };
    if (e === 'slip') {
      slipped[s] = true;
      say(s, 'Slip!', 'Hang on', 150);
      table.sound(180, 0.3, 0.2);
    } else {
      if (e === 'boost') { table.call(`${nameOf(s)} boosts!`); table.shake(); }
      table.sound(e === 'boost' ? 780 : 520 + s * 80, 0.25);
      if (g.winner === null) cue(s);
    }
    if (g.winner !== null) finish();
  }

  function arrowBadge(x, d, cx, cy, r, color) {
    x.save();
    x.translate(cx, cy);
    x.fillStyle = color; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
    x.strokeStyle = INK; x.lineWidth = r * 0.1; x.stroke();
    x.rotate(TURN[d] * Math.PI / 2);
    x.scale(r / 70, r / 70);
    x.fillStyle = INK; x.beginPath();
    for (const [px, py] of [[0, -50], [46, -2], [19, -2], [19, 46], [-19, 46], [-19, -2], [-46, -2]]) x.lineTo(px, py);
    x.fill();
    x.restore();
  }

  function flag(c, now) {
    c.rotate(Math.sin(now * 9) * 0.35);
    c.fillStyle = '#fff'; c.fillRect(-5, -190, 10, 200);
    c.fillStyle = '#c2342d'; c.beginPath(); c.moveTo(5, -188);
    c.quadraticCurveTo(60, -180 + Math.sin(now * 12) * 16, 115, -158); c.lineTo(5, -122); c.fill();
  }

  function paint(x, s, view, now) {
    const p = g.p[s], h = shown[s], down = h * RISE, won = g.winner === s;
    const wide = view.R - view.L;
    scenery(x, view, { horizon: 430 + h * 9, deck: null, center: 0 });
    const ground = FEET + down;
    for (const [cx, size] of [[-345, 1.1], [-270, 0.8], [285, 0.9], [355, 1.2]]) fir(x, cx, FEET - 20 + h * 24, size);
    x.fillStyle = '#d3a878'; x.fillRect(view.L, ground - 15, wide, Math.max(0, view.B - ground + 15));

    const lip = FEET - TOP * RISE + down - 330; // top edge of the wall on screen
    x.fillStyle = '#a9743f'; x.fillRect(-220, lip, 440, ground - lip);
    x.strokeStyle = '#7d5228'; x.lineWidth = 4;
    for (let px = -132; px < 200; px += 88) { x.beginPath(); x.moveTo(px, lip); x.lineTo(px, ground); x.stroke(); }
    x.strokeStyle = INK; x.lineWidth = 8; x.strokeRect(-220, lip, 440, ground - lip);
    x.fillStyle = '#7d5228'; x.fillRect(-235, lip - 18, 470, 30);
    // Old holds scroll past, so the climb is easy to see.
    for (let i = 0; i <= TOP; i++) {
      const y = FEET - i * RISE + down - 40;
      if (y < lip + 40 || y > view.B + 20 || y > ground - 20) continue;
      x.fillStyle = i % 5 ? '#5b4030' : '#fff3cf';
      for (const px of [((i * 97) % 150) - 180, ((i * 61) % 150) + 30]) { x.beginPath(); x.ellipse(px, y, 26, 14, (i % 3) - 1, 0, 7); x.fill(); }
      if (i && !(i % 5)) text(x, i, -196, y - 34, 30, '#fff3cf');
    }
    if (!won) {
      const top = lip - 18;
      x.save(); x.translate(130, top); flag(x, 0); x.restore();
    }

    const slip = now < p.until, feet = FEET - (p.step - h) * RISE;
    const [r, u] = hands[s], grab = Math.max(0, 1 - (now - reach[s].at) / 0.25);
    let hand = [75 + r * 110, -350 - (u - 0.6) * 130];
    if (grab && reach[s].dir) {
      const to = HOLD[reach[s].dir];
      hand = hand.map((v, i) => v + (to[i] / SIZE - v) * grab);
    }
    const other = [-80, -400], wobble = slip ? Math.sin(now * 40) * 9 : 0;
    x.save();
    x.translate(wobble, feet);
    x.scale(SIZE, SIZE);
    for (const [from, to] of [[-45, other], [45, hand]]) {
      x.lineCap = 'round';
      for (const [w, color] of [[36, INK], [26, SKIN[s]]]) { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.moveTo(from, -285); x.lineTo(...to); x.stroke(); }
    }
    x.fillStyle = '#5b4030'; x.beginPath(); x.roundRect(-105, -6, 210, 30, 15); x.fill(); // foothold
    buddy(x, { x: 0, y: 0, side: s, facing: 'back', now, hand, other, hold: won ? c => flag(c, now) : undefined });
    x.restore();

    if (g.winner !== null) {
      if (won) text(x, 'Winner!', 0, 190, 72, COLORS[s]);
      return;
    }
    const d = arrow(g, p.step), [hx, hy] = HOLD[d];
    const beat = 1 + Math.sin(now * 8) * 0.05;
    arrowBadge(x, d, hx, FEET + hy, 72 * beat, slip ? '#8d9bac' : COLORS[s]);
    text(x, slip ? 'Slip!' : NAME[d], hx, FEET + hy + (d === 'down' ? -100 : 104), 44, '#fff');
    x.fillStyle = 'rgb(16 36 62 / .75)'; x.beginPath(); x.roundRect(-150, 134, 300, 92, 46); x.fill();
    text(x, 'Then', -82, 181, 36);
    for (const k of [1, 2]) if (p.step + k < TOP) arrowBadge(x, arrow(g, p.step + k), -60 + k * 78, 180, 34, '#fff');
  }

  return {
    begin(now) {
      g.start ??= now;
      cpuAt.fill(null);
      for (const s of [0, 1]) cue(s);
      table.call('Climb!');
    },
    swing(s, power, travel, now) { move(s, readDir(travel), now); },
    update(now) {
      clock = now;
      for (const s of [0, 1]) {
        if (slipped[s] && now >= g.p[s].until) { slipped[s] = false; if (g.winner === null) cue(s); }
        if (!isCpu(s)) continue;
        cpuAt[s] ??= now + 0.7 + Math.random() * 0.5;
        if (now < cpuAt[s]) continue;
        cpuAt[s] = now + 0.7 + Math.random() * 0.5;
        const want = arrow(g, g.p[s].step), bad = Math.random() < 0.12;
        const dir = bad ? DIRS[(DIRS.indexOf(want) + 1 + Math.floor(Math.random() * 3)) % 4] : want;
        table.aim(s, [dir === 'left' ? -0.6 : dir === 'right' ? 0.6 : 0, dir === 'down' ? 0.1 : dir === 'up' ? 0.95 : 0.6, 0.6]);
        move(s, dir, now);
      }
      const e = tick(g, now);
      if (e === 'sudden') { table.call('Next step wins!'); for (const s of [0, 1]) say(s, NAME[arrow(g, g.p[s].step)], 'Next step wins', 80); }
      if (e === 'over') finish();
    },
    result: () => (g.winner === null ? null : { winner: g.winner, text: `${g.p[g.winner].step} steps to ${g.p[1 - g.winner].step}` }),
    draw(x, now, view) {
      // Ease the camera towards each climber.
      const k = 1 - Math.exp(-Math.min(0.1, now - (last ?? now)) * 12);
      last = now;
      for (const s of [0, 1]) shown[s] += (g.p[s].step - shown[s]) * k;
      split(x, view, (s, half) => paint(x, s, half, now));
      const left = g.start === null ? LIMIT : Math.max(0, Math.ceil(LIMIT - (clock - g.start)));
      scoreboard(x, g.p.map(p => p.step), [nameOf(0), nameOf(1)], left);
    },
  };
}
