import { stage, group, prop } from '../stage.js';
import { rules, lanes, slot } from './rules.js';
export const TITLE = 'Goose Defense';
export const HOW = 'Tilt to guard a lane and flick to shoo the geese. Giants take two hits.';
export const create = table => stage(table,rules,build,{from:[0,3.65,6.5],to:[0,0.56,0.05],low:'#fee6b5'});
function build(root,color) {
  prop(root,'box','#71b676',[0,0,0],[5.4,0.12,8]);
  for (const x of [-0.75,0.75]) prop(root,'box','#e4edbe',[x,0.08,0],[0.04,0.01,8]);
  const birds=lanes.map(a=>{
    const g=group(root,2*a,0,0);
    prop(g,'ball','#c19575',[0,0.35,0],[0.28,0.24,0.42]);
    prop(g,'disc','#192538',[0,0.68,0.23],[0.094,0.58,0.094]);
    prop(g,'ball','#192538',[0,0.98,0.26],[0.19,0.18,0.18]);
    prop(g,'box','#ff9c32',[0,0.96,0.48],[0.18,0.075,0.21]);
    const crown=prop(g,'cone','#ffba34',[0,1.21,0.26],[0.13,0.22,0.13]);
    const wings=[-1,1].map(s=>{
      prop(g,'ball','#fff8df',[s*0.13,1.02,0.38],[0.06,0.06,0.06]);
      prop(g,'ball','#121723',[s*0.13,1.02,0.43],[0.025,0.025,0.025]);
      prop(g,'ball','#f58834',[s*0.12,0.11,0.13],[0.09,0.05,0.13]);
      return prop(g,'ball','#8a624a',[s*0.29,0.46,0],[0.29,0.09,0.15]);
    });
    return {g,wings,crown};
  });
  const guard=group(root,0,0.15,1.86);
  prop(guard,'box',color,[0,0.18,0],[1.22,0.4,0.15]);
  for(const a of lanes) {
    for(const [i,c] of ['#ffc67a','#539c3f','#cc4427','#ffda99'].entries())
      prop(root,'box',c,[1.8*a,0.15+i*0.07,2.44],[0.54,0.081,0.42]).rotation.y=i*0.12;
  }
  return (p,t,[x])=>{
    guard.position.x=2*lanes[slot(x)];
    guard.rotation.x=-Math.max(0,p.next-t)*2.5;
    birds.forEach(({g,wings,crown},i)=>{
      const b=p.birds[i];
      g.visible=!!b;
      if(!b) return;
      g.position.z=2.04-5.4*(b.arrival-t)/b.duration;
      g.rotation.z=Math.sin(11*t+i)*0.13;
      g.scale.setScalar(b.big?1.28:0.91);
      crown.visible=b.hp===2;
      wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*Math.sin(16*t));
    });
    return 'Wave '+Math.min(5,1+Math.floor(t/10))+' • guard your lunch';
  };
}
