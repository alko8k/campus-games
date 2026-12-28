import { clamp } from '../duel.js';
export const target = (p,t) => {
  if (!p.toss) return p.x;
  const {start,at,drift,duration}=p.toss;
  return start+drift*clamp((t-at)/duration,0,1);
};
export const rules={
  duration:40, hint:'Flick to spin the pizza. Follow its shadow to catch it.',
  player:()=>({score:0,x:0,toss:null,streak:0,next:0,count:0}),
  cpu(p,t,skill) {
    return [target(p,t)+Math.sin(5*t)*0.26/skill,0,t>p.next+0.55/skill,0.6];
  },
  pending:p=>!!p.toss,
  flick(p,t,[x],power) {
    if (p.toss||t<p.next) return;
    const sign=Math.abs(x)>0.25?-Math.sign(x):p.count%2?1:-1;
    p.toss={at:t,start:x,duration:1.05+power*0.6,drift:sign*(0.4+0.37*power),turns:power>=0.45?2:1};
    p.count++;
  },
  step(p,t,dt,[x]) {
    p.x=x;
    if (!p.toss || t<p.toss.at+p.toss.duration) return;
    const off=Math.abs(target(p,t)-x);
    const points=p.toss.turns + (off<0.13?1:0);
    p.toss=null;
    p.next=t+0.35;
    if(off>0.31){ p.streak=0; return 'On the floor!'; }
    p.streak++;
    const total=points+(p.streak%3===0?2:0);
    p.score+=total;
    return (p.streak%3===0?'Combo +':'Caught +')+total;
  },
};
