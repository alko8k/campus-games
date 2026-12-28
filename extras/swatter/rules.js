export function fly(i,t) {
  return [0.81*Math.sin((1.47+i*0.25)*t+2*i),0.78*Math.cos(2.23*t+i*3+Math.sin(t+i))];
}
export const rules = {
  duration:35, hint:'Aim at the flies. Golden flies are worth three.',
  player:()=>({score:0, gone:[0,0,0], next:0}),
  cpu(p,t,skill) {
    const i=[2,0,1].find(i=>t>=p.gone[i])??0;
    return [...fly(i,t-0.12/skill),t>p.next+0.55/skill];
  },
  flick(p,t,[x,y]) {
    if (t<p.next) return;
    p.next=t+0.4;
    let points=0;
    for (let i=0;i<3;i++) {
      const [a,b]=fly(i,t);
      if (t<p.gone[i] || Math.hypot(x-a,y-b)>0.34) continue;
      p.gone[i]=t+(i===2?3:1);
      points+=i===2?3:1;
    }
    p.score+=points;
    return points?'Swat +'+points:'Miss!';
  },
  step() {},
};
