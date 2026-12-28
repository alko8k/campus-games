import { THREE, person, newScene, camera, bay, render } from '../world.js';
import { COLORS, text, INK } from '../draw.js';

const step = new THREE.CylinderGeometry(0.88, 0.94, 1, 48);
const paint = COLORS.map(color => new THREE.MeshStandardMaterial({color}));

function stage(winner) {
  const scene = newScene({reach:4}), people = [person(0), person(1)];
  bay(scene);
  people.forEach((p,s) => {
    const base = new THREE.Mesh(step, paint[s]);
    base.scale.y = s === winner ? .66 : .26;
    base.position.set(s ? 1 : -1,base.scale.y/2,0);
    p.root.position.set(base.position.x,base.scale.y,0);
    base.receiveShadow = true;
    scene.add(base,p.root);
  });
  return {scene,people,cam:camera(33,[0,1.98,6.8],[0,1.36,0])};
}

export function podium({winner,names}, dance, still, title) {
  const {scene,people,cam} = stage(winner);
  let start;
  return {draw(x, now) {
    start ??= now;
    const t = still ? 0 : now - start;
    const jump = Math.abs(Math.sin(t * 5));
    people.forEach((p,s) => {
      p.stand(t);
      const won = s === winner;
      p.root.position.y = won ? .66 + (dance ? 0 : .24 * jump) : .26;
      p.root.rotation.y = won && dance === 1 ? Math.sin(t * 7) * .83 : s ? -.24 : .24;
      p.head.rotation.z = Math.sin(t * 5) * .11;
      for (const [i,hand] of [p.left,p.right].entries()) {
        hand.position.y += won ? .8 + .15 * Math.sin(t * 8 + i) : .27;
        if (won && dance === 2) hand.position.x += .19 * Math.sin(10*t);
        if (!won) {
          hand.position.z += .32;
          hand.position.x *= .28 + .45 * Math.abs(Math.sin(t * 6));
        }
      }
    });
    if (t > 0) cam.position.z = 6.8 + .8 * Math.exp(-t * 2);
    render(scene,[cam],t);
    for (let i = 1; i <= 95 && t < 6 && !still; i++) {
      x.save();
      x.translate((i * 317) % 1600 + 45*Math.sin(i+t*2), (i*67 + t*(220+i)) % 1200 - 220);
      x.rotate(i+t*4);
      x.fillStyle = [COLORS[0], COLORS[1], '#fff', '#2b779b'][i%4];
      x.fillRect(-5,-10,10,20);
      x.restore();
    }
    text(x, title || names[winner] + ' wins!',800,112,64,INK,'center',1100);
  }};
}

// Tied cups are decided by a single reaction. A false start concedes the point.
export function showdown(table) {
  const {scene, people,cam} = stage(-1);
  let go = Infinity, winner = null, cpuAt, signaled = false;
  function swing(s,p,v,now) {
    if (winner === null) winner = now < go ? 1-s : s;
  }
  return {
    begin(now) {
      go = now + 1.6 + Math.random() * 2.5;
      cpuAt = go + .36 / table.difficulty;
      signaled = false;
      table.call('Wait for green');
      for(const s of [0,1]) table.say(s,'Wait','Early flick loses');
    },
    swing,
    update(now) {
      if (now >= go && !signaled) {
        signaled = true;
        table.call('Flick!');
        for (const s of [0,1]) table.say(s, 'Flick!', 'First flick wins');
      }
      if (now >= cpuAt) for(const s of [0,1]) if(table.isCpu(s)) swing(s,0,null,now);
    },
    result: () => winner === null ? null : {winner,text:signaled ? 'Fastest flick' : 'False start'},
    draw(x,now) {
      people.forEach(p=>p.stand(now));
      render(scene,[cam],now);
      x.fillStyle = signaled ? '#19b879' : '#ad303e';
      x.beginPath(); x.arc(800,465,113,0,2*Math.PI); x.fill();
      text(x, signaled ? 'GO' : 'WAIT',800,465,62);
    }
  };
}
