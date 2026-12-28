export const target=t=>[0.56*Math.sin(1.64*t),0.46*Math.cos(1.18*t)];
export const wind=t=>0.29*Math.sin(0.65*t+0.5);
export const flight=0.56;
export const rules={
  duration:36, hint:'Lead the moving target and aim into the wind.',
  player:()=>({score:0, shot:null, next:0}),
  cpu(p,t,skill) {
    const [x,y]=target(t+flight);
    return [x-wind(t)+0.34*Math.sin(3*t)/skill,y+0.17*Math.sin(6*t)/skill,t>p.next+0.55/skill];
  },
  pending:p=>!!p.shot,
  flick(p,t,[x,y]) {
    if (p.shot||t<p.next) return;
    p.shot={x,y,at:t,drift:wind(t)};
    p.next=t+1.15;
  },
  step(p,t) {
    if (!p.shot || t<p.shot.at+flight) return;
    const {x,y,at,drift}=p.shot, [a,b]=target(at+flight);
    p.shot=null;
    const d=Math.hypot(x+drift-a,y-b);
    const points=d<0.14?3:d<0.29?2:d<0.45?1:0;
    p.score+=points;
    return ['Miss!','Outer +1','Inner +2','Bullseye +3'][points];
  },
};
