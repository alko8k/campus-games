export const house=n=>[[-0.58,0.5],[0.56,0.68],[0,0.35],[0.35,0.58],[-0.33,0.39]][n%5];
export const travel=1.6;
export const rules={
  duration:45, hint:'Tilt to line up. Flick for distance. Tilt while sliding to curl.',
  player:()=>({score:0,round:0,stone:null,next:0}),
  cpu(p,t,skill) {
    const [x,power]=house(p.round);
    return [p.stone?0:x+0.21*Math.sin(4*t)/skill,0,t>p.next+0.74/skill,power+0.12*Math.sin(3*t)/skill];
  },
  pending:p=>!!p.stone,
  flick(p,t,[x,y],power) {
    if (t<p.next || p.stone) return;
    p.stone={x, power:Math.max(0,Math.min(1,power+0.36*y)),at:t,curl:0};
    p.next=t+travel+0.48;
  },
  step(p,t,dt,[x]) {
    const stone=p.stone;
    if (!stone) return;
    stone.curl+=0.3*x*dt;
    if(t-stone.at<travel) return;
    const [a,b]=house(p.round++);
    const error=Math.hypot(stone.x+stone.curl-a,1.65*(stone.power-b));
    p.stone=null;
    const points=error<0.12?3:error<0.26?2:error<0.43?1:0;
    p.score+=points;
    return points?'In the house +'+points:stone.power>b?'Too far':'Off target';
  },
};
