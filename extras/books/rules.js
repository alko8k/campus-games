import { clamp } from '../duel.js';
export const center = p => p.pile.at(-1) ?? 0;
export const glide = (p,t,x) => clamp(0.82*Math.sin(t*(2.25+0.08*p.pile.length)) + 0.4*x);
export const rules = {
  duration: 40, hint: 'Tilt to nudge, flick to drop. Stack eight for a bonus.',
  player: () => ({ score:0, pile:[], drop:null, reset:0 }),
  cpu(p,t,skill) {
    const x = center(p);
    return [x, 0, t>p.reset+0.6/skill && Math.abs(glide(p,t,x)-x)<Math.min(0.37,0.31/skill)];
  },
  pending: p => !!p.drop,
  flick(p,t,[x]) {
    if (!p.drop && t>=p.reset) p.drop={x:glide(p,t,x),at:t};
  },
  step(p,t) {
    if (!p.drop || t-p.drop.at<0.32) return;
    const offset = Math.abs(p.drop.x-center(p));
    const positions = [...p.pile,p.drop.x];
    p.drop=null;
    p.reset=t+0.22;
    // The centre of mass above each joint must lie inside its supporting cover.
    let sum=0;
    for (let i=positions.length-1;i>=0;i--) {
      sum+=positions[i];
      if (Math.abs(sum/(positions.length-i)-(positions[i-1]??0))>0.41) {
        p.pile=[];
        p.reset=t+0.8;
        return 'Toppled!';
      }
    }
    p.pile=positions;
    p.score+=offset<0.12?2:1;
    if (p.pile.length===8) {
      p.pile=[];
      p.score+=4;
      p.reset=t+0.8;
      return 'Shelf full +4';
    }
    return offset<0.12?'Perfect +2':'Stacked +1';
  },
};
