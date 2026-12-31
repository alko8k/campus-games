import { THREE, newScene, bay, camera, render, finish } from '../world.js';
import { scoreboard, split, text, COLORS, INK } from '../draw.js';
import { duel, aim } from './duel.js';

// Unit geometry and materials are shared between lanes and rematches.
const shapes = {
  box: new THREE.BoxGeometry(),
  ball: new THREE.SphereGeometry(1, 32, 20),
  disc: new THREE.CylinderGeometry(1, 1, 1, 48),
  cone: new THREE.ConeGeometry(1, 1, 32),
  ring: new THREE.TorusGeometry(1, 0.065, 12, 64),
};
const materials = new Map(), sized = new Map();
// look, optional, is one of the surface names in models/kit.py, such as 'Oak' or 'Steel'. It adds that texture at real size, in `color`.
export function prop(parent, shape, color, at, scale, look = '') {
  const key = look + color;
  if (!materials.has(key)) materials.set(key, Object.assign(new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), { name: look }));
  const m = new THREE.Mesh(shapes[shape], materials.get(key));
  if (look) {
    const size = [shape, look, color, ...scale].join();
    if (sized.has(size)) m.geometry = sized.get(size);
    else {
      m.geometry = m.geometry.clone().scale(...scale); // sized first, so the texture is not stretched with it
      finish(m);
      sized.set(size, m.geometry);
    }
  } else m.scale.set(...scale);
  m.position.set(...at);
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

export function stage(table, rules, build, { from = [0, 2.3, 6], to = [0, 1.55, 0], deck = true } = {}) {
  const game = duel(table, rules);
  const scene = newScene({ reach: 7 });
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
