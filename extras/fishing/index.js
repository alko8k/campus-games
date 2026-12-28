import { stage, prop, group } from '../stage.js';
import { rules, fishX, catches } from './rules.js';
export const TITLE = 'Fishing Duel';
export const HOW = 'Tilt to aim, flick to cast ahead of the fish, then flick on each tug.';
export const create = table => stage(table,rules,build,{deck:false,from:[0,4.8,4.4],to:[0,-1,0],top:'#ef855a',low:'#ffe899'});
function build(root,color) {
  const rod=group(root,0,-0.8,2);
  prop(rod,'box','#63382f',[0,0.65,0],[0.06,1.3,0.06]);
  prop(rod,'box',color,[0,1.3,0],[0.075,0.13,0.075]);
  const float=group(root);
  prop(float,'ball','#ff4e44',[0,0,0],[0.11,0.15,0.11]);
  prop(float,'disc','#fff6dd',[0,0,0],[0.114,0.06,0.114]);
  const line=prop(root,'disc','#fffde4',[0,0,0],[0.009,1,0.009]);
  const fish=['#51d2c9','#955430','#f7c355','#465fbc'].map((c,i)=>{
    const g=group(root);
    if(i===1){
      prop(g,'box',c,[0,0,0],[0.62,0.24,0.32]);
      prop(g,'box',c,[-0.18,0.22,0],[0.26,0.32,0.32]);
      prop(g,'box','#3a2535',[0,-0.11,0],[0.68,0.09,0.34]);
    }else{
      prop(g,'ball',c,[0,0,0],[0.36, i===2?0.31:0.23,0.24]);
      prop(g,'cone',c,[-0.38,0,0],[0.19,0.26,0.12]).rotation.z=-Math.PI/2;
      for(const s of [-1,1]) prop(g,'ball','#1b2334',[0.21,0.12,s*0.17],[0.043,0.043,0.043]);
      if(i===2) for(let n=0;n<12;n++) prop(g,'cone','#f29644',[0.31*Math.sin(n),0.2,0.22*Math.cos(n)],[0.065,0.16,0.065]);
    }
    g.scale.setScalar(0.78+i*0.19);
    return g;
  });
  return (p,t,[x])=>{
    const tug=p.cast!==null && t>=p.next;
    const hook=p.cast??x;
    rod.rotation.z=-0.48*x;
    float.position.set(1.7*hook,-0.84+(tug?0.24*Math.sin(23*t):0.08*Math.cos(4*t)),0.42);
    line.position.set(1.3*Math.sin(-rod.rotation.z),-0.8+1.3*Math.cos(rod.rotation.z),2);
    line.scale.y=line.position.distanceTo(float.position);
    line.position.lerp(float.position,0.5);
    line.lookAt(float.position);
    line.rotateX(Math.PI/2);
    fish.forEach((f,i)=>{
      f.visible=i===p.kind;
      const target=p.cast===null?fishX(p,t):p.pulls?p.cast:fishX(p,Math.min(t,p.next));
      f.position.set(target*1.7,-1+0.06*Math.sin(t*6),-0.6+0.3*p.pulls);
      f.rotation.z=0.18*Math.sin(6*t);
    });
    return tug?'Tug! Flick now':p.cast!==null?'Wait for the tug':catches[p.kind]+' • cast ahead';
  };
}
