// Ping pong rules. No drawing or networking, so test.mjs can play whole matches. Times are in seconds.
export const WINDOW = 0.18;  // how early or late a swing still connects
export const LAG = 0.08;     // phone swing detection plus network delay, credited back to the player
export const BOUNCE = 0.68;  // how far along its flight the ball touches the table
const WIN = 7;

export const newGame = () => ({ score: [0, 0], server: 0, phase: 'serve', since: 0, rally: 0, ball: null, lock: [0, 0], winner: null });

export const receiver = g => 1 - g.ball.from;

function launch(g, side, power, now, quality, out) {
  const T = Math.max(0.5, (1.3 - 0.5 * power - Math.min(g.rally, 12) * 0.02) * (quality === 'perfect' ? 0.88 : 1));
  g.ball = { from: side, t0: now, T, out };
  g.phase = 'rally';
  g.rally++;
  return { type: 'hit', side, quality };
}

export function swing(g, side, power, now, lag = LAG) {
  if (g.phase === 'serve') return side === g.server ? launch(g, side, power * 0.6, now, 'serve', false) : null;
  if (g.phase !== 'rally' || receiver(g) !== side || g.ball.out || now < g.lock[side]) return null;
  const off = now - lag - (g.ball.t0 + g.ball.T);
  if (off < -0.6) return null; // still following through from the last shot
  if (off < -WINDOW) {
    g.lock[side] = now + 0.25; // discourages shaking, but forgives a quick backswing
    return { type: 'early', side };
  }
  if (off > WINDOW) return null;
  const quality = Math.abs(off) < 0.07 ? 'perfect' : off < 0 ? 'bit early' : 'bit late';
  return launch(g, side, power, now, quality, power > 0.85 && Math.abs(off) > 0.12);
}

// wait is the extra delay of an online match, so a late swing still has time to arrive.
export function tick(g, now, wait = 0) {
  if (g.phase === 'point' && now - g.since > 1.8) {
    g.phase = 'serve';
    g.since = now;
    g.ball = null;
    return { type: 'serve', side: g.server };
  }
  if (g.phase !== 'rally') return null;
  const { from, t0, T, out } = g.ball;
  if (now < t0 + T + (out ? 0 : WINDOW + LAG + wait)) return null;
  const side = out ? 1 - from : from;
  g.score[side]++;
  g.rally = 0;
  g.lock = [0, 0];
  g.since = now;
  const [a, b] = g.score;
  g.server = Math.floor((a + b) / 2) % 2;
  if (Math.max(a, b) >= WIN && Math.abs(a - b) >= 2) {
    g.phase = 'over';
    g.winner = side;
    return { type: 'over', side, out };
  }
  g.phase = 'point';
  return { type: 'point', side, out };
}

// Replays the current point, for when a phone drops out.
export function restartPoint(g, now) {
  if (g.phase === 'over') return;
  Object.assign(g, { phase: 'serve', since: now, ball: null, rally: 0, lock: [0, 0] });
}

// Height above the table (1 is about head height) at progress p, where 1 is the ideal moment to swing.
export function height(p, out) {
  if (out) return 0.5 + 0.9 * p * (1.1 - p);
  if (p < BOUNCE) { const u = p / BOUNCE; return 0.5 * (1 - u) + 1.4 * u * (1 - u); }
  const u = (p - BOUNCE) / (1 - BOUNCE);
  return u * (1.1 - 0.6 * u);
}
