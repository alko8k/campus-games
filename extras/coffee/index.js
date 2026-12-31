import { stage, group, prop } from '../stage.js';
import { lane, rules } from './rules.js';
export const TITLE = 'Coffee run';
export const HOW = 'Steer through gates and tilt forward or back to keep the cup level.';
export const create = table => stage(table, rules, build, { from:[0,3.7,5.9], to:[0,0.85,0], top:'#61b5d4', low:'#ffdda2' });

function build(root, color) {
  prop(root, 'box', '#d2ae89', [0,0,-6], [4.6,0.08,22]);
  const cup = group(root);
  prop(cup,'disc','#fff0d8',[0,0,0],[0.33,0.82,0.33]);
  prop(cup,'disc',color,[0,0,0],[0.345,0.44,0.345]);
  prop(cup,'disc','#603529',[0,0.42,0],[0.31,0.035,0.31]);
  for (let i=0;i<3;i++) prop(cup,'ball','#ecd3ac',[0,0.44,-0.15+i*0.12],[0.1+i*0.025,0.01,0.04]);
  const drops = Array.from({length:5}, () => prop(cup,'ball','#824527',[0,0,0],[0.045,0.07,0.045]));
  const gates = [0,1,2].map(() => {
    const g = group(root);
    for (const side of [-1,1]) {
      prop(g,'disc','#114b46',[side*0.86,0.8,0],[0.056,1.6,0.056]);
      prop(g,'ball',color,[side*0.86,1.66,0],[0.12,0.12,0.12]);
    }
    prop(g,'box','#147568',[0,1.52,0],[1.74,0.18,0.11]);
    return g;
  });
  const buildings = Array.from({length:10},(_,i)=>{
    const g=group(root,i%2?3.3:-3.3);
    prop(g,'box',i%3?'#be6c55':'#f5c075',[0,1.5,0],[1.9,3,2.3]);
    for (const y of [1,2]) prop(g,'box','#284056',[i%2?-0.96:0.96,y,0],[0.05,0.5,1.7]);
    prop(g,'box','#fff1d9',[0,3,0],[2,0.18,2.4]);
    return g;
  });
  return (p,t)=>{
    cup.position.set(p.x*1.45,0.6+0.06*Math.sin(9*t),1.4);
    cup.rotation.x = p.tilt*0.75;
    drops.forEach((d,i)=>{
      const u=(t*3+i/5)%1;
      d.visible=Math.abs(p.tilt)>0.23;
      d.position.set(Math.sin(i)*0.12,0.4-u*u*0.9,Math.sign(p.tilt)*(0.32+0.32*u));
    });
    gates.forEach((g,i)=>g.position.set(1.45*lane(p.gate+i),0,1.4-2.6*((p.gate+1+i)*2-t)));
    buildings.forEach((g,i)=>g.position.z=(Math.floor(i/2)*3.6+t*2.6)%18-14);
    return Math.abs(p.tilt)<0.23 ? 'Level • keep it steady' : p.tilt>0 ? 'Tilt forward ↓' : 'Tilt back ↑';
  };
}
