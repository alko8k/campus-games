import { button, element } from './ui.js';

export function drawCard(m, title) {
  const c = element('canvas');
  c.width = 1200;
  c.height = 630;
  const x = c.getContext('2d');
  const ink = '#10243e', paper = '#f7f4ea', colors = ['#ffc53d','#ff6f59'];
  const box = (l,t,w,h,r,color) => {
    x.fillStyle = color;
    x.beginPath(); x.roundRect(l,t,w,h,r); x.fill();
  };
  const label = (text,left,top,size,color,max) => {
    x.font = '800 ' + size + 'px system-ui, sans-serif';
    x.textBaseline = 'middle';
    x.fillStyle = color;
    x.fillText(text, left, top, max);
  };
  box(0,0,1200,630,0,ink);
  box(54,50,1092,530,38,paper);
  const w = m.winner;
  for (const s of [0,1]) {
    const left = 855 + s * 106, top = s === w ? 206 : 306;
    box(left, top, 102, 580 - top, 20, colors[s]);
    label(s === w ? '1' : '2', left + 32, top + 50, 52, ink, 50);
  }
  label('CAMPUS GAMES', 106, 121, 32, ink, 420);
  label(new Date(m.at).toLocaleDateString(), 863, 121, 28, ink, 220);
  label(title, 106, 215, 44, ink, 690);
  label(m.names[w] + ' wins', 106, 315, 88, ink, 695);
  label('Against ' + m.names[1 - w], 106, 405, 42, ink, 678);
  label(m.text, 106, 504, 46, ink, 710);
  return c;
}

export function cardActions(row, m, title, notify) {
  const open = button('Result card', () => {
    if (preview.firstChild) { preview.hidden = !preview.hidden; return; }
    const canvas = drawCard(m, title);
    canvas.setAttribute('aria-label', 'Result for ' + m.names.join(' versus ') + ' · ' + m.text);
    preview.append(canvas);
    canvas.toBlob(blob => {
      if (!blob) return notify('This browser could not save a PNG.');
      const file = new File([blob], 'campus-games.png', { type: 'image/png' });
      preview.append(button('Download PNG', () => {
        const link = element('a');
        link.href = URL.createObjectURL(blob);
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }));
      if (navigator.canShare?.({ files:[file] })) preview.append(button('Share…', async () => {
        try { await navigator.share({ files:[file], title:'Campus Games' }); }
        catch (e) { if (e.name !== 'AbortError') notify('Sharing unavailable. Try downloading the PNG.'); }
      }));
    }, 'image/png');
  });
  const preview = element('div');
  row.append(open, preview);
}
