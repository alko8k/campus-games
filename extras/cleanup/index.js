import { stage, group, prop } from '../stage.js';
import { rules, names, item, bin } from './rules.js';
export const TITLE = 'Dorm Cleanup';
export const HOW = 'Tilt to match each item to a bin and flick to toss it. Five in a row earns a bonus.';
export const create = table => stage(table,rules,build,{from:[0,3.1,5.55],to:[0,0.88,-0.4]});
const colors=['#e34b59','#4274bd','#138967'];
function object(parent,i) {
  const g=group(parent),c=colors[i];
  if(i===0) {
    prop(g,'box',c,[0,0,0],[0.38,0.48,0.12]);
    for(const s of [-1,1]) prop(g,'box',c,[0.235*s,0.12,0],[0.19,0.19,0.12]).rotation.z=-0.47*s;
    prop(g,'box','#fff4db',[0,-0.08,0.061],[0.38,0.06,0.01]);
    prop(g,'ball','#fff4db',[0,0.22,0],[0.096,0.053,0.067]);
  } else if (i===1) {
    prop(g,'box','#fff2d1',[0,0,0],[0.44,0.53,0.14]);
    for(const z of [-0.08,0.08]) prop(g,'box',c,[0,0,z],[0.46,0.56,0.03]);
    prop(g,'box','#fff6d9',[0,0.12,0.1],[0.3,0.075,0.015]);
    prop(g,'box','#274790',[-0.21,0,0],[0.07,0.56,0.2]);
  } else {
    prop(g,'disc',c,[0,-0.06,0],[0.14,0.44,0.14]);
    prop(g,'ball',c,[0,0.14,0],[0.14,0.13,0.14]);
    prop(g,'disc','#d9f9fa',[0,0.26,0],[0.07,0.1,0.07]);
    prop(g,'disc','#fff4db',[0,-0.04,0],[0.145,0.15,0.145]);
  }
  return g;
}
function build(root,color) {
  prop(root,'box','#f1cf9c',[0,1.6,-2.5],[7,3.2,0.15]);
  prop(root,'box','#bd6e4f',[0,0.11,-2.39],[7,0.22,0.08]);
  const bins=colors.map((c,i)=>{
    const g=group(root,(i-1)*1.38,0,-0.98);
    prop(g,'box',c,[0,0.52,0],[1.06,1,0.96]);
    prop(g,'box','#212b41',[0,1.03,0],[0.91,0.03,0.82]);
    const badge=object(g,i);
    badge.position.set(0,0.53,0.54);
    prop(g,'box','#fffaf4',[0,0.53,0.48],[0.77,0.76,0.04]);
    return prop(g,'box',color,[0,1.04,0.46],[1.16,0.14,0.12]);
  });
  const pile=colors.map((_,i)=>object(root,i));
  const loose=Array.from({length:9},(_,i)=>{
    const g=object(root,i%3);
    g.rotation.set(Math.PI/2,i*0.3,i*2);
    return g;
  });
  return (p,t,[x])=>{
    const choice=p.shot?.bin??bin(x);
    bins.forEach((m,i)=>m.visible=choice===i);
    const u=p.shot?(t-p.shot.at)/0.48:0;
    pile.forEach((g,i)=>{
      g.visible=i===item(p);
      g.position.set(1.38*u*(choice-1)+(1-u)*x*0.55,0.78+0.24*u+4*u*(1-u),1.25-u*2.23);
      g.rotation.set(-0.32+Math.PI*2*u,0,0.19*x);
    });
    loose.forEach((g,i)=>{
      g.visible=i>=p.n%9;
      g.position.set((i%2?1:-1)*(1.06+(i%3)*0.18),0.16,0.24+i*0.17);
    });
    return names[item(p)]+' → '+names[choice]+' • streak '+p.streak;
  };
}
