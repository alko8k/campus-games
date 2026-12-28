import { stage, prop, group } from '../stage.js';
import { rules, glide } from './rules.js';
export const TITLE = 'Book Stack';
export const HOW = 'Tilt to nudge the moving book, then flick to drop it onto your stack.';
export const create = table => stage(table,rules,build,{from:[0,2.5,5.9],to:[0,1.65,0],top:'#806ec2',low:'#ffd591'});
function build(root,color) {
  prop(root,'disc','#602e41',[0,0.22,0],[0.62,0.44,0.62]);
  prop(root,'box','#de9962',[0,0.46,0],[1.3,0.13,1]);
  const books = Array.from({length:8},(_,i)=>{
    const g=group(root), cover=[color,'#288b84','#c64948','#644897'][i%4];
    prop(g,'box','#ffefd0',[0,0,0],[1.18,0.17,0.78]);
    for (const y of [-0.1,0.1]) prop(g,'box',cover,[0,y,0],[1.24,0.03,0.84]);
    prop(g,'box',cover,[-0.6,0,0],[0.06,0.2,0.84]);
    prop(g,'box','#b42a30',[0.37,0.04,0.415],[0.12,0.11,0.055]);
    return g;
  });
  return (p,t,[x])=>{
    const n=p.pile.length;
    books.forEach((g,i)=>{
      g.visible=i<n || (i===n && t>=p.reset);
      const progress=i<n ? 1 : p.drop ? Math.min(1,(t-p.drop.at)/0.32) : 0;
      const target=0.64+i*0.23;
      const pos=p.pile[i]??p.drop?.x??glide(p,t,x);
      g.position.set(pos*1.45,3.02+(target-3.02)*progress**2,0);
      g.rotation.z=(1-progress)*0.06*Math.sin(4*t);
    });
    return n+' of 8 • flick to drop';
  };
}
