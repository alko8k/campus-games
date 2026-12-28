export const names=['Laundry','Books','Bottles'];
const order=[0,2,1,0,1,1,2,0,0,2,2,1,0,2,1,2,0];
export const item=p=>order[p.n%order.length];
export const bin=x=>x< -0.36?0:x>0.36?2:1;
export const rules={
  duration:35, hint:'Match the item to a bin, then flick. Five in a row earns a bonus.',
  player:()=>({score:0,n:0,streak:0,shot:null,next:0}),
  cpu(p,t,skill) {
    const choice=(item(p)+(Math.sin(3*p.n)>0.84*skill?1:0))%3;
    return [(choice-1)*0.76,0,t>p.next+0.55/skill];
  },
  pending:p=>!!p.shot,
  flick(p,t,[x]) {
    if(p.shot||t<p.next) return;
    p.shot={bin:bin(x),at:t};
  },
  step(p,t) {
    if(!p.shot || t<p.shot.at+0.48) return;
    const hit=p.shot.bin===item(p);
    p.shot=null;
    p.n++;
    p.next=t+(hit?0.12:0.72);
    if (!hit) { p.streak=0; return 'Wrong bin!'; }
    const bonus=++p.streak%5===0;
    p.score+=bonus?3:1;
    return bonus?'Five neat +3':'Sorted +1';
  },
};
