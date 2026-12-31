// Ping pong rules. No drawing or networking, so test.mjs can play whole matches. Times are in seconds.
export const WINDOW = 0.11;  // how early or late a swing still connects
const PERFECT = 0.045, BACKSWING = 0.45; // a flick this long before the ball arrives is only winding up
export const LAG = 0.08;     // phone swing detection plus network delay, credited back to the player
export const BOUNCE = 0.68;  // how far along its flight the ball touches the table
export const SERVE = 8;    // seconds to serve before the point is lost
const WIN = 7;

export const newGame = () => ({ score: [0, 0], server: 0, phase: 'serve', since: 0, rally: 0, ball: null, winner: null });

export const receiver = g => 1 - g.ball.from;

function launch(g, side, power, now, quality, out, aim, brush) {
  const T = Math.max(0.42, (1.2 - 0.5 * power - Math.min(g.rally, 14) * 0.035) * (quality === 'perfect' ? 0.8 : 1));
  // Where the ball crosses from and to. Keep shots continuous. The players face each other, so their rights are opposite.
  const z0 = g.ball?.z1 ?? (side ? -0.3 : 0.3), z1 = (side ? -1 : 1) * Math.max(-0.53, Math.min(0.53, aim));
  const spin = (side ? -1 : 1) * brush * 0.19;
  g.ball = { from: side, t0: now, T, out, z0, z1, spin };
  const smash = quality === 'perfect' && g.rally >= 3 && power >= 0.5;
  if (smash) g.ball.T = Math.max(0.42, T * 0.75);
  g.phase = 'rally';
  g.rally++;
  return { type: 'hit', side, quality, smash };
}

export function swing(g, side, power, now, lag = LAG, aim = 0, brush = 0) {
  if (g.phase === 'serve') return side === g.server ? launch(g, side, power * 0.6, now, 'serve', false, aim, brush) : null;
  if (g.phase !== 'rally' || receiver(g) !== side || g.ball.out || g.ball.missed) return null;
  const off = now - lag - (g.ball.t0 + g.ball.T);
  if (off < -BACKSWING || off > WINDOW) return null;
  if (off < -WINDOW) {
    g.ball.missed = true; // one swing per ball; tick gives the point away
    return { type: 'early', side };
  }
  const quality = Math.abs(off) < PERFECT ? 'perfect' : off < 0 ? 'bit early' : 'bit late';
  return launch(g, side, power, now, quality, power > 0.75 && Math.abs(off) > 0.06, aim, brush);
}

// Sidespin kicks sideways off the bounce but still finishes on the timing ring.
export function across({ z0, z1, spin }, p) {
  const curve = p < BOUNCE ? p / BOUNCE : (1 - p) / (1 - BOUNCE);
  return z0 + (z1 - z0) * p + spin * curve;
}

// wait is the extra delay of an online match, so a late swing still has time to arrive.
export function tick(g, now, wait = 0) {
  if (g.phase === 'point' && now - g.since > 1.8) {
    g.phase = 'serve';
    g.since = now;
    g.ball = null;
    return { type: 'serve', side: g.server };
  }
  let side, out = false;
  if (g.phase === 'serve') {
    if (now - g.since <= SERVE) return null;
    side = 1 - g.server;
  } else if (g.phase === 'rally') {
    out = g.ball.out;
    if (now < g.ball.t0 + g.ball.T + (out ? 0 : WINDOW + LAG + wait)) return null;
    side = out ? receiver(g) : g.ball.from;
  } else return null;
  g.score[side]++;
  g.rally = 0;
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
  Object.assign(g, { phase: 'serve', since: now, ball: null, rally: 0 });
}

// Height above the table (1 is about head height) at progress p, where 1 is the ideal moment to swing.
export function height(p, out) {
  if (out) return 0.5 + 0.9 * p * (1.1 - p);
  if (p < BOUNCE) { const u = p / BOUNCE; return 0.5 * (1 - u) + 1.4 * u * (1 - u); }
  const u = (p - BOUNCE) / (1 - BOUNCE);
  return u * (1.1 - 0.6 * u);
}
