import { drawMenu } from './world.js';

// Shared drawing for the flat layer on top of the 3D world: scores, text and markers. The stage is always 1600 x 900 units; `view` holds the visible edges, which can be wider or taller.
export const W = 1600, H = 900;
export const COLORS = ['#ffc53d', '#ff6f59'], INK = '#10243e', SKIN = ['#f0c39c', '#c98d63'], HAIR = ['#6b3f23', '#241a16'];
const FONT = 'ui-rounded, system-ui, sans-serif';

export function drawStage(canvas, now, shake, game) {
  const dpr = Math.min(2, devicePixelRatio), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const scale = Math.min(w / W, h / H), ox = (w - W * scale) / 2, oy = (h - H * scale) / 2;
  const x = canvas.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, w, h);
  x.setTransform(scale, 0, 0, scale, ox, oy);
  canvas.parentElement.style.translate = shake ? `${Math.sin(now * 90) * shake * 7}px 0` : '';
  const view = { L: -ox / scale - 10, R: W + ox / scale + 10, T: -oy / scale, B: H + oy / scale };
  if (game) game.draw(x, now, view);
  else drawMenu(now);
}

// Split screen: calls paint(side, halfView) for each half, with x = 0 at the middle of that half.
export function split(x, view, paint) {
  for (const side of [0, 1]) {
    const half = { L: side ? -400 : view.L - 400, R: side ? view.R - 1200 : 400, T: view.T, B: view.B };
    x.save();
    x.translate(side ? 1200 : 400, 0);
    x.beginPath(); x.rect(half.L, half.T, half.R - half.L, half.B - half.T); x.clip();
    paint(side, half);
    x.restore();
  }
  x.fillStyle = INK; x.fillRect(796, view.T, 8, view.B - view.T);
}

// Sunset sky, mountains and sea. The sea runs from `horizon` to the bottom unless a deck is drawn from `deck` down.
export function scenery(x, view, { horizon = 470, deck = 620, trees = true, center = 800 } = {}) {
  const { L, R, T, B } = view, wide = R - L;
  const sky = x.createLinearGradient(0, T, 0, horizon);
  sky.addColorStop(0, '#2b6ca8'); sky.addColorStop(0.65, '#8fc3d9'); sky.addColorStop(1, '#ffe0a8');
  x.fillStyle = sky; x.fillRect(L, T, wide, horizon - T + 1);
  x.fillStyle = '#fff3cf'; x.beginPath(); x.arc(center + 290, horizon - 140, 58, 0, 7); x.fill();
  const ridge = (color, base, amp, seed) => {
    x.fillStyle = color; x.beginPath(); x.moveTo(L, horizon + 1);
    for (let i = L; i <= R + 20; i += 20) x.lineTo(i, base - amp * (Math.abs(Math.sin(i / 210 + seed)) + 0.45 * Math.abs(Math.sin(i / 83 + seed * 2))));
    x.lineTo(R + 20, horizon + 1); x.fill();
  };
  ridge('#7fa3bd', horizon - 30, 120, 1); ridge('#54809f', horizon - 8, 74, 4);
  x.fillStyle = '#3b7fa6'; x.fillRect(L, horizon, wide, B - horizon);
  x.fillStyle = 'rgb(255 236 190 / .55)';
  for (let i = 0; i < 9; i++) x.fillRect(center + 290 - (70 - i * 5), horizon + 8 + i * 11, 140 - i * 10, 4);
  if (deck === null) return;
  x.fillStyle = '#2f6b57'; x.fillRect(L, deck - 52, wide, 60);
  if (trees) for (const [cx, s] of [[-1050, 1.5], [-890, 1.2], [-740, 1.7], [-630, 1.15], [640, 1.2], [750, 1.75], [890, 1.3], [1050, 1.6]]) fir(x, center + cx, deck - 35, s);
  x.fillStyle = '#d3a878'; x.fillRect(L, deck, wide, B - deck);
  x.strokeStyle = '#b98a5c'; x.lineWidth = 3;
  for (let y = deck, gap = 26; y < B; y += gap, gap *= 1.25) { x.beginPath(); x.moveTo(L, y); x.lineTo(R, y); x.stroke(); }
}

export function fir(x, cx, base, s) {
  x.fillStyle = '#5b4030'; x.fillRect(cx - 5 * s, base - 30 * s, 10 * s, 32 * s);
  x.fillStyle = '#1d5145';
  for (let i = 0; i < 4; i++) { const y = base - (22 + i * 42) * s, r = (62 - i * 12) * s; x.beginPath(); x.moveTo(cx - r, y); x.lineTo(cx, y - 76 * s); x.lineTo(cx + r, y); x.fill(); }
}

// A player. (x, y) is the ground under their feet and they stand 480 units tall at scale 1.
// facing: 1 right, -1 left, 0 towards us, 'back' away from us. hand: main hand, relative to the feet (x is forward when facing sideways).
// hold(x) draws whatever is in the hand, with the origin at the hand. now makes them bob.
export function buddy(x, { x: px, y: py, side, facing = 1, scale = 1, now = 0, hand = [74, -242], other = [-58, -186], hold, lean = 0 }) {
  const skin = SKIN[side], turned = facing === 1 || facing === -1;
  x.save();
  x.translate(px, py);
  x.scale(facing === -1 ? -scale : scale, scale);
  x.fillStyle = 'rgb(16 36 62 / .22)'; x.beginPath(); x.ellipse(0, 0, 92, 18, 0, 0, 7); x.fill();
  x.fillStyle = INK;
  for (const f of [-34, 36]) { x.beginPath(); x.roundRect(f - 20, -122, 34, 112, 14); x.fill(); x.beginPath(); x.roundRect(f - 20, -26, turned ? 54 : 36, 24, 12); x.fill(); }
  x.translate(0, Math.sin(now * 3 + side * 2) * 4);
  x.rotate(lean);
  x.fillStyle = COLORS[side]; x.beginPath(); x.roundRect(-62, -322, 124, 226, 54); x.fill();
  x.fillStyle = 'rgb(255 255 255 / .8)'; x.fillRect(-62, -232, 124, 16);
  const head = turned ? 4 : 0;
  x.fillStyle = skin; x.beginPath(); x.arc(head, -402, 74, 0, 7); x.fill();
  x.fillStyle = HAIR[side]; x.beginPath();
  if (facing === 'back') x.arc(0, -406, 78, 0, 7);
  else if (turned) { x.arc(0, -414, 78, Math.PI * 0.98, Math.PI * 1.86); x.quadraticCurveTo(20, -430, -40, -424); }
  else { x.arc(0, -410, 78, Math.PI * 1.02, Math.PI * 1.98); x.quadraticCurveTo(0, -450, -76, -414); }
  x.fill();
  if (facing !== 'back') {
    const eyes = turned ? [22, 52] : [-24, 24], mouth = turned ? 36 : 0;
    x.fillStyle = INK; for (const e of eyes) { x.beginPath(); x.ellipse(e, -398, 6, 10, 0, 0, 7); x.fill(); }
    x.strokeStyle = INK; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.arc(mouth, -380, 14, 0.3, Math.PI - 0.3); x.stroke();
  }
  if (other) { x.fillStyle = skin; x.beginPath(); x.arc(...other, 21, 0, 7); x.fill(); }
  if (hand) {
    x.translate(...hand);
    hold?.(x);
    x.fillStyle = skin; x.beginPath(); x.arc(0, 0, 23, 0, 7); x.fill();
  }
  x.restore();
}

// The two score pills at the top. `middle` is optional text between them, such as a clock.
export function scoreboard(x, score, names, middle) {
  const gap = middle === undefined ? 15 : 80;
  for (const s of [0, 1]) {
    const left = s ? 800 + gap : 400 - gap, box = s ? left : left + 310;
    x.fillStyle = INK; x.beginPath(); x.roundRect(left, 34, 400, 84, 20); x.fill();
    x.fillStyle = COLORS[s]; x.beginPath(); x.roundRect(box, 34, 90, 84, 20); x.fill();
    text(x, score[s], box + 45, 79, 54, INK);
    text(x, names[s], s ? left + 112 : left + 288, 78, 32, '#fff', s ? 'left' : 'right', 230);
  }
  if (middle !== undefined) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(732, 34, 136, 84, 20); x.fill(); text(x, middle, 800, 79, 48, INK); }
}

export function text(x, str, cx, cy, size, color = '#fff', align = 'center', max) {
  x.font = `800 ${size}px ${FONT}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle';
  x.fillText(str, cx, cy, max);
}
