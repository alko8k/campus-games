export const catches=['Minnow','Old boot','Puffer','Whale'];
export const fishX=(p,t)=>0.72*Math.sin(t*(1.4+p.kind*0.24)+p.kind);
export const rules={
  duration:45, hint:'Flick to cast near a fish, then flick on each tug.',
  player:()=>({score:0, kind:0, cast:null, pulls:0, next:0}),
  cpu(p,t,skill) {
    return [fishX(p,t+0.34),0,p.cast===null?t>p.next+0.8/skill:t>p.next+0.18/skill];
  },
  flick(p,t,[x]) {
    if (p.cast===null) {
      if(t<p.next) return;
      p.cast=x;
      p.next=t+0.44;
      p.pulls=0;
      p.until=t; return;
    }
    if (t<p.next) return;
    if (!p.pulls && Math.abs(p.cast-fishX(p,p.next))>0.4) {
      p.cast=null; p.next=t+0.45;
      return 'Too far!';
    }
    if (++p.pulls<=p.kind) { p.next=t+0.57; return; }
    p.score+=p.kind+1;
    const name=catches[p.kind];
    p.kind=(p.kind+1)%4;
    p.cast=null; p.next=t+0.7;
    return name+' +'+p.pulls;
  },
  step(p,t) {
    if (p.cast!==null && t>p.next+0.82) {
      p.cast=null; p.next=t+0.45;
      return 'Got away!';
    }
  },
};
