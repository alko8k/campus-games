import { drawMenu } from './world.js';

// Shared drawing for the flat layer on top of the 3D world: scores, text and markers. The stage is always 1600 x 900 units; `view` holds the visible edges, which can be wider or taller.
export const W = 1600, H = 900;
export const COLORS = ['#1F5FE0', '#D9411E'], INK = '#14171A';
const FONT = 'Geist, system-ui, sans-serif'; // style.css loads it
const PLATE = 'rgb(255 255 255 / .88)', TRACK = 'rgb(20 23 26 / .16)';

export function drawStage(canvas, now, shake, game, ...menu) {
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
  else drawMenu(now, ...menu);
}

// Calls paint(side, itsView) for each player on this screen, with x = 0 at the middle of their part of it.
export function split(x, view, paint, views = [0, 1]) {
  if (views.length === 1) {
    x.save();
    x.translate(800, 0);
    paint(views[0], { ...view, L: view.L - 800, R: view.R - 800 });
    return x.restore();
  }
  for (const side of [0, 1]) {
    const half = { L: side ? -400 : view.L - 400, R: side ? view.R - 1200 : 400, T: view.T, B: view.B };
    x.save();
    x.translate(side ? 1200 : 400, 0);
    x.beginPath(); x.rect(half.L, half.T, half.R - half.L, half.B - half.T); x.clip();
    paint(side, half);
    x.restore();
  }
  x.fillStyle = '#fff'; x.fillRect(798, view.T, 4, view.B - view.T);
}

// The see-through white box behind anything that sits on the 3D view.
export function plate(x, left, top, width, height) {
  x.fillStyle = PLATE; x.beginPath(); x.roundRect(left, top, width, height, 8); x.fill();
}

// The score at the top, with a thin bar in each player's colour. `middle` is optional text between the scores, such as a clock.
export function scoreboard(x, score, names, middle) {
  const gap = middle === undefined ? 0 : 56, wide = 270 + gap;
  plate(x, 800 - wide, 20, wide * 2, 60);
  for (const s of [0, 1]) {
    const way = s ? 1 : -1;
    x.fillStyle = COLORS[s]; x.fillRect(800 + way * (wide - 14) - 3, 32, 6, 36);
    text(x, names[s], 800 + way * (wide - 30), 51, 28, INK, s ? 'right' : 'left', 160);
    text(x, score[s], 800 + way * (gap + 38), 51, 38);
  }
  x.fillStyle = TRACK;
  if (middle === undefined) x.fillRect(799, 34, 2, 32);
  else { x.fillRect(743, 34, 2, 32); x.fillRect(855, 34, 2, 32); text(x, middle, 800, 51, 30); }
}

export function text(x, str, cx, cy, size, color = INK, align = 'center', max) {
  x.font = `${size < 34 ? 500 : 600} ${size}px ${FONT}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle';
  // Canvas has no tabular figures, so centred numbers get one equal cell for each digit and don't shiver as they count.
  if (align === 'center' && /^\d+$/.test(str)) {
    const cell = x.measureText('0').width;
    return [...String(str)].forEach((n, i, all) => x.fillText(n, cx + (i - (all.length - 1) / 2) * cell, cy));
  }
  x.fillText(str, cx, cy, max);
}

// Words on a plate, readable over anything. `dot` is an optional player colour, and `inside` keeps the plate between its L and R.
export function label(x, str, cx, cy, size = 28, dot, inside) {
  text(x, '', 0, 0, size); // sets the font, so it can be measured
  const lead = dot ? size * 0.75 : 0, half = x.measureText(str).width / 2 + size * 0.55 + lead / 2, high = size * 1.75;
  if (inside) cx = Math.max(inside.L + half + 20, Math.min(inside.R - half - 20, cx));
  plate(x, cx - half, cy - high / 2, half * 2, high);
  text(x, str, cx + lead / 2, cy + size * 0.04, size);
  if (dot) { x.fillStyle = dot; x.beginPath(); x.arc(cx - half + size * 0.85, cy, size * 0.22, 0, 7); x.fill(); }
}

// A thin bar that fills to `part`, from 0 to 1. A `flip` one fills from the right.
export function meter(x, left, top, width, height, part, color, flip) {
  const full = width * Math.max(0, Math.min(1, part));
  x.fillStyle = TRACK; x.fillRect(left, top, width, height);
  x.fillStyle = color; x.fillRect(flip ? left + width - full : left, top, full, height);
}
