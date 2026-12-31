import { THREE, newScene, bay, camera, render } from '../world.js';
import { scoreboard, split, text, COLORS, INK } from '../draw.js';
import { duel, aim } from './duel.js';

// Unit geometry and the small fixed palette are shared between lanes and rematches.
const shapes = {
  box: new THREE.BoxGeometry(),
  ball: new THREE.SphereGeometry(1, 18, 12),
  disc: new THREE.CylinderGeometry(1, 1, 1, 36),
  cone: new THREE.ConeGeometry(1, 1, 24),
  ring: new THREE.TorusGeometry(1, 0.065, 8, 48),
};
const materials = new Map();
export function prop(parent, shape, color, at, scale) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
  const m = new THREE.Mesh(shapes[shape], materials.get(color));
  m.position.set(...at);
  m.scale.set(...scale);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function stage(table, rules, build, { from = [0, 2.3, 6], to = [0, 1.55, 0], top, low, deck = true } = {}) {
  const game = duel(table, rules);
  const scene = newScene({ top, low, reach: 7 });
  bay(scene, { deck });
  const { views } = table;
  const cams = views.map(s => { const c = camera(42, from, to); c.userData.side = s; return c; });
  const lanes = game.players.map((p, s) => {
    const root = group(scene);
    root.userData.only = s;
    return build(root, COLORS[s], s);
  });
  return Object.assign(game, {
    draw(x, now, view) {
      const t = game.time;
      const captions = lanes.map((pose, s) => pose(game.players[s], t, aim(table.hands[s])));
      render(scene, cams, now);
      split(x, view, s => {
        const p = game.players[s];
        const label = p.until > t ? p.note : captions[s];
        x.fillStyle = INK;
        x.beginPath(); x.roundRect(-264, 777, 528, 66, 22); x.fill();
        text(x, label, 0, 811, 33, '#fff', 'center', 484);
      }, views);
      scoreboard(x, game.players.map(p => p.score), [table.nameOf(0), table.nameOf(1)], t >= rules.duration ? 'OT' : Math.ceil(rules.duration - t));
    },
  });
}
