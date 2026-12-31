import { stage, group, prop } from '../stage.js';
import { rules, target, wind, flight } from './rules.js';
export const TITLE = 'Archery';
export const HOW = 'Lead the target, aim against the wind and flick to loose an arrow.';
export const create = table => stage(table,rules,build,{from:[0,1.65,5.9],to:[0,1.65,0]});
function build(root,color) {
  const board=group(root);
  ['#f5eee1','#2279ab','#d52e3b','#ffd04c'].forEach((c,i)=>{
    const r=[0.63,0.59,0.38,0.18][i];
    prop(board,'disc',c,[0,0,0.05*i],[r,0.075,r]).rotation.x=Math.PI/2;
  });
  const reticle=prop(root,'ring','#122438',[0,0,0.3],[0.15,0.15,0.15]);
  const bow=group(root,0,0.68,1.85);
  for(const s of [-1,1]) {
    prop(bow,'box','#804223',[s*0.34,0,0.1],[0.7,0.055,0.06]).rotation.y=-0.29*s;
    prop(bow,'box',color,[s*0.73,0,0.32],[0.39,0.061,0.061]).rotation.y=-0.76*s;
  }
  prop(bow,'box','#f9edda',[0,0,0.46],[1.74,0.012,0.012]);
  const arrow=group(root);
  prop(arrow,'disc','#844021',[0,0,0.36],[0.024,0.72,0.024]).rotation.x=Math.PI/2;
  prop(arrow,'cone','#27304b',[0,0,0],[0.077,0.22,0.077]).rotation.x=-Math.PI/2;
  prop(arrow,'box',color,[0,0,0.64],[0.15,0.045,0.19]);
  return (p,t,[x,y])=>{
    const [a,b]=target(t);
    board.position.set(a*1.32,1.65+b*1.32,0);
    reticle.position.set(x*1.25,1.65+y*1.25,0.3);
    bow.position.x=x*0.65;
    const q=p.shot,u=q?(t-q.at)/flight:0;
    arrow.position.set(q?(1-u)*q.x*0.65+u*1.32*(q.x+u*q.drift):x*0.65,
      0.68+u*(0.97+1.32*(q?.y??0))+1.6*u*(1-u),1.72-1.53*u);
    arrow.rotation.x=0.48*(1-2*u);
    const w=wind(t);
    return 'Wind '+(w<0?'← ':'→ ')+Math.round(Math.abs(w)*100)+' • '+(t<p.next?'Reloading':'Flick to fire');
  };
}
