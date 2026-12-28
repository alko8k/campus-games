// Lane units: x runs -1 to 1 across the lane, pins sit in four rows 0.3 apart.
export const FRAMES = 3;
export const PINS = [0, 1, 2, 3].flatMap((row) => Array.from({ length: row + 1 }, (_, k) => ({ row, x: (k - row / 2) * 0.3 })));
const POCKET = 0.07; // how close to the head pin a ball must be to scatter the rack properly

// Which pins fall, front first. `standing` is ten booleans, x is where the ball arrives, power 0 to 1.
export function knock(standing, x, rand, power = 0.5) {
  const down = [], reach = 0.11 + 0.035 * power;
  const chain = (0.56 + 0.25 * power) * (standing[0] && Math.abs(x) > POCKET ? 0.8 : 1);
  PINS.forEach((p, i) => {
    if (!standing[i]) return;
    const ball = Math.abs(p.x - x) < reach + (rand() - 0.5) * 0.06;
    // Each fallen neighbour in the row ahead gets its own chance to take this pin with it.
    const domino = down.some((j) => PINS[j].row === p.row - 1 && Math.abs(PINS[j].x - p.x) < 0.2 && rand() < chain);
    if (ball || domino) down.push(i);
  });
  return down;
}

// Match the visible guide. Level gives a straight roll, raising the tip hooks left, lowering it hooks right.
export const hook = up => Math.max(-0.48, Math.min(0.48, (0.5 - up) * 1.1));
export const path = (x, curve, q) => x + curve * Math.min(1.25, q) ** 2;

export function trick(frame, ball, count) {
  if (!count) return false;
  if (frame === 0) return Math.abs(ball.x0) >= 0.32;
  if (frame === 1) return Math.abs(ball.curve) >= 0.2;
  return ball.x0 * path(ball.x0, ball.curve, 1) < 0;
}

export const rack = () => Array(10).fill(true);
export const newGame = () => ({ turn: 0, frame: 0, frames: [[[]], [[]]], tie: [[], []], standing: rack(), winner: null });

export function score(g, s) {
  const balls = g.frames[s].flat();
  let total = 0, i = 0;
  for (const f of g.frames[s]) {
    const sum = f.reduce((a, b) => a + b, 0);
    i += f.length;
    total += sum + (sum === 10 ? balls[i] ?? 0 : 0);
  }
  return total;
}

// Records one ball that knocked over the pins in `down`, and moves the game on.
export function roll(g, down) {
  const s = g.turn, n = down.length;
  for (const i of down) g.standing[i] = false;
  const left = g.standing.filter(Boolean).length;
  if (g.frame >= FRAMES) {
    g.tie[s].push(n);
    next(g);
    const [a, b] = g.tie.map((t) => t.at(-1));
    if (s === 1 && a !== b) g.winner = a > b ? 0 : 1;
    return { type: n === 10 ? 'strike' : 'pins', count: n };
  }
  const f = g.frames[s][g.frame];
  f.push(n);
  const type = left ? 'pins' : f.length === 1 ? 'strike' : 'spare';
  if (!left || f.length === 2) next(g);
  return { type, count: n };
}

function next(g) {
  g.standing = rack();
  g.turn = 1 - g.turn;
  if (g.turn === 0) g.frame++;
  if (g.frame < FRAMES) g.frames[g.turn][g.frame] ??= [];
  else if (g.frame === FRAMES && g.turn === 0) {
    const [a, b] = [score(g, 0), score(g, 1)];
    if (a !== b) g.winner = a > b ? 0 : 1;
  }
}
