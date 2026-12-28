export const gate=n=>[0.74*Math.sin(2.4*n+0.7),0.7*Math.cos(1.83*n)];
export const rules={
  duration:45, hint:'Flick to launch, then tilt to fly through the hoops.',
  player:()=>({score:0,launch:null,n:0,x:0,y:0,next:0,streak:0}),
  cpu(p,t,skill) {
    const [x,y]=gate(p.n);
    return [x+0.4*Math.cos(t*4)/skill**2,y+0.3*Math.sin(t*3)/skill**2,p.launch===null];
  },
  flick(p,t) {
    if(p.launch!==null) return;
    p.launch=t;
    p.next=t+2.25;
    return 'Take off!';
  },
  step(p,t,dt,[x,y]) {
    if (p.launch===null) return;
    const [a,b]=gate(p.n);
    const follow=1-Math.exp(-5.2*dt);
    p.x+=(x-p.x)*follow;
    p.y+=(y-p.y)*follow;
    if(t<p.next) return;
    p.next+=Math.max(1.05,2-0.045*p.n++);
    const error=Math.hypot(p.x-a,p.y-b);
    if(error>0.39){ p.streak=0; return 'Missed hoop'; }
    p.streak++;
    const points=(error<0.16?2:1)+(p.streak%4===0?1:0);
    p.score+=points;
    return 'Through +'+points;
  },
};
