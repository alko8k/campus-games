import { stage, prop, group } from '../stage.js';
import { rules, house, travel } from './rules.js';
export const TITLE = 'Curling';
export const HOW = 'Tilt to aim, flick for power, then steer the stone as it slides.';
export const create = table => stage(table,rules,build,{from:[0,7.1,5],to:[0,0,0],top:'#8fb4c7'});
function build(root,color) {
  prop(root,'box','#c9effe',[0,0,0],[4.6,0.11,8]);
  for(const x of [-2.25,2.25]) prop(root,'box','#185992',[x,0.12,0],[0.1,0.24,8]);
  for(const z of [1.8,-2.65]) prop(root,'box','#bf394a',[0,0.07,z],[4.5,0.01,0.05]);
  const rings=group(root);
  ['#2073bc','#ffffff','#d7233d'].forEach((c,i)=>{
    const r=[0.84,0.51,0.235][i];
    prop(rings,'disc',c,[0,0.08+0.012*i,0],[r,0.015,r]);
  });
  const stone=group(root);
  prop(stone,'disc','#36435b',[0,0.18,0],[0.26,0.18,0.26]);
  prop(stone,'disc',color,[0,0.29,0],[0.23,0.055,0.23]);
  prop(stone,'box',color,[0,0.36,0],[0.24,0.096,0.09]);
  const dots=Array.from({length:7},()=>prop(root,'disc','#407b95',[0,0.12,0],[0.035,0.02,0.035]));
  return (p,t,[x,y])=>{
    const [a,b]=house(p.round);
    rings.position.set(a*1.95,0,0.5-3.22*b);
    const q=p.stone, u=q?(t-q.at)/travel:0, slide=u*(2-u);
    stone.position.set(q?1.95*(q.x*slide+q.curl):0,0,2.24-slide*(1.74+3.22*(q?.power??0)));
    stone.rotation.y=slide*Math.PI*3;
    dots.forEach((d,i)=>{
      d.visible=!q;
      d.position.set(x*1.95*(i+1)/7,0.12,2.24-(1.74+3.22*(0.5+y*0.36))*(i+1)/7);
    });
    return q?'Tilt gently to curl':'Power goal '+Math.round(100*b)+'% • tilt up for more';
  };
}
