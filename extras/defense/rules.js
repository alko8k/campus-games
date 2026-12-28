export const lanes=[-0.75,0,0.75];
export const slot=x=>x< -0.36?0:x>0.36?2:1;
export const rules={
  duration:42, hint:'Tilt to guard a lane and flick to repel geese. Giants take two hits.',
  player:()=>({score:0,birds:[null,null,null],next:0,spawn:0,n:0}),
  cpu(p,t,skill) {
    const i=p.birds.findIndex(b=>b && b.arrival===Math.min(...p.birds.map(q=>q?.arrival??Infinity)));
    return [lanes[i]??0,0,i>=0&&t>p.next+0.45/skill&&p.birds[i].arrival-t<1.55];
  },
  flick(p,t,[x]) {
    if(t<p.next) return;
    const i=slot(x),b=p.birds[i];
    p.next=t+0.32;
    if (!b) return 'Empty lane';
    if (--b.hp) return 'One more!';
    p.birds[i]=null;
    p.score+=b.big?3:1;
    return b.big?'Giant +3':'Shoo +1';
  },
  step(p,t) {
    if (t>=p.spawn) {
      const first=[1,0,2,1,2,0,0,1,2][p.n%9];
      const i=[first,(first+1)%3,(first+2)%3].find(i=>!p.birds[i]);
      const wave=Math.min(4,Math.floor(t/10));
      if(i!==undefined) {
        const big=++p.n%(5-Math.min(3,wave))===0;
        const duration=3.3-0.34*wave;
        p.birds[i]={big,hp:big?2:1,arrival:t+duration,duration};
        p.spawn=t+1.25-0.18*wave;
      }
    }
    for(let i=0;i<3;i++) if (p.birds[i] && p.birds[i].arrival<=t) {
      p.birds[i]=null;
      p.score=Math.max(0,p.score-1);
      return 'Lunch stolen!';
    }
  },
};
