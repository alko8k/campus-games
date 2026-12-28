import { stage, group, prop } from '../stage.js';
import { rules, fly } from './rules.js';
export const TITLE = 'Fly Swatter';
export const HOW = 'Point at a fly and flick to swat it. Gold flies score triple.';
export const create = table => stage(table,rules,build,{from:[0,1.7,5.7],to:[0,1.7,0],top:'#428bc4',low:'#f7ffbb'});
function build(root,color) {
  const flies=[0,1,2].map(i=>{
    const g=group(root), shell=i===2?'#ffb211':'#283249';
    prop(g,'ball',shell,[0,0,0],[0.17,0.2,0.15]);
    const wings=[-1,1].map(s=>{
      prop(g,'ball','#fff7ec',[s*0.083,0.06,0.13],[0.084,0.092,0.065]);
      prop(g,'ball','#191e34',[s*0.07,0.05,0.19],[0.036,0.046,0.027]);
      for (let k=0;k<3;k++) prop(g,'box','#172339',[s*0.17,-k*0.07,0],[0.14,0.02,0.03]).rotation.z=s*(0.3-k*0.5);
      return prop(g,'ball','#bff8ff',[s*0.2,0.15,-0.04],[0.19,0.09,0.05]);
    });
    return {g,wings};
  });
  const swatter=group(root);
  prop(swatter,'box',color,[0,-0.88,0],[0.07,1.1,0.06]);
  for (const s of [-1,1]) {
    prop(swatter,'box',color,[s*0.34,0,0],[0.05,0.73,0.05]);
    prop(swatter,'box',color,[0,s*0.34,0],[0.67,0.05,0.05]);
  }
  for(let i=-2;i<=2;i++) {
    prop(swatter,'box','#42526b',[i*0.12,0,0],[0.012,0.65,0.02]);
    prop(swatter,'box','#42526b',[0,i*0.12,0],[0.65,0.012,0.02]);
  }
  return (p,t,[x,y])=>{
    flies.forEach(({g,wings},i)=>{
      const [a,b]=fly(i,t);
      g.visible=t>=p.gone[i];
      g.position.set(1.34*a,1.7+1.3*b,0);
      g.rotation.z=0.26*Math.sin(4*t+i);
      wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(0.5+0.32*Math.cos(55*t)));
    });
    const slap=Math.max(0,(p.next-t)/0.4);
    swatter.position.set(1.22*x,1.7+1.18*y,0.52-slap*0.35);
    swatter.rotation.x=-0.6*slap;
    return slap?'Recovering…':'Aim and flick • gold +3';
  };
}
