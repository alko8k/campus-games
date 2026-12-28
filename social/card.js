// A picture of one result, to keep or send.
export function drawCard(m, title) {
  const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }), x = c.getContext('2d');
  const ink = '#10243e', colors = ['#ffc53d', '#ff6f59'], w = m.winner;
  const slab = (color, ...points) => { x.fillStyle = color; x.beginPath(); points.forEach(p => x.lineTo(...p)); x.fill(); };
  const label = (text, left, top, size, color, max) => {
    x.font = `italic 900 ${size}px Rubik, system-ui, sans-serif`;
    x.textBaseline = 'middle';
    x.fillStyle = color;
    x.fillText(text, left, top, max);
  };
  slab(colors[1 - w], [0, 0], [1200, 0], [1200, 630], [0, 630]);
  slab(colors[w], [0, 0], [960, 0], [860, 630], [0, 630]);
  slab(ink, [0, 490], [882, 490], [860, 630], [0, 630]);
  label('Campus Games', 70, 80, 36, ink, 400);
  label(title, 70, 190, 52, ink, 760);
  label(`${m.names[w]} wins`, 70, 300, 120, ink, 780);
  label(`Against ${m.names[1 - w]}`, 70, 410, 48, ink, 760);
  label(m.text, 70, 562, 56, colors[w], 740);
  label(new Date(m.at).toLocaleDateString(), 955, 562, 34, ink, 215);
  return c;
}
