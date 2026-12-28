import { stage, group, prop } from '../stage.js';
import { rules, target } from './rules.js';
export const TITLE = 'Pizza toss';
export const HOW = 'Flick to toss the pizza, then tilt to catch it on the paddle.';
export const create = table => stage(table,rules,build,{from:[0,3.65,6.4],to:[0,1.48,0],top:'#dc7253',low:'#ffe6ad'});
function build(root,color) {
  prop(root,'box','#fdede5',[0,0.18,0],[4.7,0.36,2]);
  for (let i=-5;i<=5;i++) for(let j=-2;j<=2;j++)
    if ((i+j)%2===0) prop(root,'box','#d44845',[i*0.4,0.36,j*0.4],[0.4,0.02,0.4]);
  const paddle=group(root,0,0.68,0);
  prop(paddle,'disc','#b86a35',[0,0,0],[0.64,0.09,0.64]);
  prop(paddle,'box',color,[0,0,0.85],[0.19,0.13,0.82]);
  const pizza=group(root);
  prop(pizza,'disc','#d58336',[0,0,0],[0.61,0.13,0.61]);
  prop(pizza,'disc','#ffca57',[0,0.071,0],[0.53,0.04,0.53]);
  for(let i=0;i<7;i++) {
    const r=i===6?0:0.36;
    prop(pizza,'disc','#cd3c28',[r*Math.sin(i*1.05),0.1,r*Math.cos(i*1.05)],[0.097,0.03,0.097]);
  }
  const marker=prop(root,'ring','#0a544d',[0,0.39,0],[0.5,0.5,0.5]);
  marker.rotation.x=-Math.PI/2;
  return (p,t,[x])=>{
    const u=p.toss?(t-p.toss.at)/p.toss.duration:0;
    paddle.position.x=x*1.46;
    pizza.position.set((p.toss?target(p,t):x)*1.46,0.82+7.4*u*(1-u),0);
    pizza.rotation.set(0.16+0.45*Math.sin(Math.PI*u),u*2*Math.PI*(p.toss?.turns??0),0.22*Math.sin(6*u));
    marker.position.x=pizza.position.x;
    marker.visible=!!p.toss;
    return p.toss?'Catch it!':'Flick to toss • streak '+p.streak;
  };
}
