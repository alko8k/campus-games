// A picture of one result, to keep or send.
export function drawCard(m, title) {
  const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }), x = c.getContext('2d');
  const ink = '#14171A', grey = '#5B636B', w = m.winner;
  const box = (color, left, top, width, height) => { x.fillStyle = color; x.fillRect(left, top, width, height); };
  const label = (text, top, size, color, left = 80) => {
    x.font = `${size > 40 ? 600 : 400} ${size}px Geist, system-ui, sans-serif`;
    x.textBaseline = 'middle';
    x.fillStyle = color;
    x.fillText(text, left, top, 1120 - left);
  };
  box('#FFFFFF', 0, 0, 1200, 630);
  box(['#1F5FE0', '#D9411E'][w], 80, 210, 8, 170);
  label('Campus Games', 90, 32, grey);
  label(title, 140, 32, ink);
  label(`${m.names[w]} wins`, 260, 96, ink, 116);
  label(`Against ${m.names[1 - w]}`, 350, 36, grey, 116);
  box('#DDE1E4', 80, 470, 1040, 1);
  label(m.text, 530, 44, ink);
  label(new Date(m.at).toLocaleDateString(), 530, 32, grey, 940);
  return c;
}
