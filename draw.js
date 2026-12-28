import { drawMenu } from './world.js';

// Shared drawing for the flat layer on top of the 3D world: scores, text and markers. The stage is always 1600 x 900 units; `view` holds the visible edges, which can be wider or taller.
export const W = 1600, H = 900;
export const COLORS = ['#ffc53d', '#ff6f59'], INK = '#10243e';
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
