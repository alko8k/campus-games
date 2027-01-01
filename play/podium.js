import { THREE, person, newScene, camera, bay, render } from '../world.js';
import { COLORS, INK, text } from '../draw.js';

const step = new THREE.CylinderGeometry(0.88, 0.94, 1, 48);
const paint = ['#efefec', '#efefec'].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));

// Both players on their steps, `x` metres to the right of the middle of the dock.
function stage(winner, x, from, to) {
  const scene = newScene({ reach: 5, focus: [x, 0, 0] }), people = [person(0), person(1)];
  bay(scene);
  people.forEach((p, s) => {
    const base = new THREE.Mesh(step, paint[s]);
    base.scale.y = s === winner ? 0.66 : 0.26;
    base.position.set(x + (s ? 1 : -1), base.scale.y / 2, 0);
    base.receiveShadow = base.castShadow = true;
    p.root.position.set(base.position.x, base.scale.y, 0);
    scene.add(base, p.root);
  });
  return { scene, people, cam: camera(33, from, to) };
}

// Stands beside the result, which covers the left two thirds of the screen. dance is an index into the wardrobe's dances.
export function podium(winner, dance, still) {
  const { scene, people, cam } = stage(winner, 2.7, [0, 1.6, 8], [0, 0.75, 0]);
  let start;
  return { draw(x, now) {
    start ??= now;
    const t = still ? 0 : now - start;
    people.forEach((p, s) => {
      p.stand(t);
      const won = s === winner;
      p.root.position.y = won ? 0.66 + (dance ? 0 : 0.24 * Math.abs(Math.sin(t * 5))) : 0.26;
      p.root.rotation.y = won && dance === 1 ? Math.sin(t * 7) * 0.83 : s ? -0.24 : 0.24;
      p.head.rotation.z = Math.sin(t * 5) * 0.11;
      p.face(won ? 'smile' : 'ouch');
      for (const [i, hand] of [p.left, p.right].entries()) {
        if (won) hand.position.set(hand.position.x * 1.25, 1.85 + 0.06 * Math.sin(t * 8 + i), 0.12);
        if (won && dance === 2) hand.position.x += 0.19 * Math.sin(10 * t);
        if (!won) hand.position.set((i ? -1 : 1) * (0.03 + 0.1 * Math.abs(Math.sin(t * 6))), 1.12, 0.34); // clapping
      }
    });
    render(scene, [cam], t);
  } };
}

// Breaks a tied cup with a single reaction. A false start gives the point away.
export function showdown(table) {
  const { scene, people, cam } = stage(-1, 0, [0, 1.98, 6.8], [0, 1.36, 0]);
  let go = Infinity, winner = null, cpuAt, green = false;
  function swing(s, power, travel, now) { winner ??= now < go ? 1 - s : s; }
  return {
    begin(now) {
      go = now + 1.6 + Math.random() * 2.5;
      cpuAt = go + 0.36 / table.difficulty;
      green = false;
      table.call('Wait for green');
      for (const s of [0, 1]) table.say(s, 'Wait', 'Too early loses');
    },
    swing,
    update(now) {
      if (now >= go && !green) {
        green = true;
        table.call('Flick!');
        for (const s of [0, 1]) table.say(s, 'Flick!', 'First flick wins');
      }
      if (now >= cpuAt) for (const s of [0, 1]) if (table.isCpu(s)) swing(s, 0, null, now);
    },
    result: () => (winner === null ? null : { winner, text: green ? 'Fastest flick' : 'Too early' }),
    draw(x, now) {
      people.forEach(p => p.stand(now));
      render(scene, [cam], now);
      x.fillStyle = green ? '#16794A' : INK;
      x.beginPath(); x.roundRect(690, 590, 220, 110, 8); x.fill();
      text(x, green ? 'Go' : 'Wait', 800, 647, 56, '#fff');
    },
  };
}
