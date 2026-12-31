import { drawMenu } from './world.js';

// Shared drawing for the flat layer on top of the 3D world: scores, text and markers. The stage is always 1600 x 900 units; `view` holds the visible edges, which can be wider or taller.
export const W = 1600, H = 900;
export const COLORS = ['#ffc53d', '#ff6f59'], INK = '#10243e';
const FONT = 'Rubik, system-ui, sans-serif'; // style.css loads it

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
  x.fillStyle = INK; x.fillRect(796, view.T, 8, view.B - view.T);
}

// A box with the same slant as the type.
function plate(x, left, top, width, height, color) {
  const lean = height * 0.1;
  x.fillStyle = color; x.beginPath();
  x.moveTo(left + lean, top); x.lineTo(left + width + lean, top); x.lineTo(left + width - lean, top + height); x.lineTo(left - lean, top + height);
  x.fill();
}

// The score at the top: a plate in each player's colour. `middle` is optional text between them, such as a clock.
export function scoreboard(x, score, names, middle) {
  const gap = middle === undefined ? 0 : 65;
  for (const s of [0, 1]) {
    const left = s ? 800 + gap : 400 - gap, box = s ? left : left + 300;
    plate(x, left, 34, 400, 84, COLORS[s]);
    plate(x, box, 34, 100, 84, INK);
    text(x, score[s], box + 50, 79, 58, COLORS[s]);
    text(x, names[s], s ? left + 122 : left + 278, 78, 34, INK, s ? 'left' : 'right', 250);
  }
  if (middle !== undefined) { plate(x, 735, 34, 130, 84, '#fff'); text(x, middle, 800, 79, 46, INK); }
  else plate(x, 797, 34, 6, 84, '#fff');
}

export function text(x, str, cx, cy, size, color = '#fff', align = 'center', max) {
  x.font = `italic 900 ${size}px ${FONT}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle';
  x.fillText(str, cx, cy, max);
}
