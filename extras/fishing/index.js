import { THREE } from '../../world.js';
import { stage, part, mix } from '../stage.js';
import { rules, fishX, catches } from './rules.js';
export const TITLE = 'Fishing duel';
export const HOW = 'Tilt to aim, flick to cast ahead of the fish, then flick on each tug.';
export const create = table => stage(table, rules, build, { deck: false, sea: SEA, focus: [0, 0, -1.5], reach: 4 });

const WIDE = 1.18, SEA = -0.35, EYE = [0, 1.62, 1], FAR = -2.6, HAND = [0.27, 1.22, 0.42], ROD = 1.74, UP = new THREE.Vector3(0, 1, 0);
function build(root, color, me) {
  part(root, 'Pier').position.z = 19.8;
  part(me.hand, 'Rod', color);
  const float = part(root, 'Float', color), line = part(root, 'Line'), ring = part(root, 'Ripple'), way = new THREE.Vector3();
  const fish = ['Minnow', 'Boot', 'Puffer', 'Whale'].map(name => {
    const g = part(root, name);
    // Flat and a little clear, just above the surface, it looks as if it swims just below.
    g.scale.set(1.5, 0.5, 1.5).multiplyScalar(name === 'Minnow' ? 1.4 : 1);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material = Object.assign(o.material.clone(), { transparent: true, opacity: 0.85 }); } });
    return g;
  });
  me.look(...EYE, -0.31);
  return (p, t, [x]) => {
    const tug = p.cast !== null && t >= p.next, hook = p.cast ?? x, flying = p.cast !== null && !p.pulls && !tug, pull = p.pulls && !tug ? Math.max(0, (p.next - t) / 0.57) : 0;
    const cast = flying ? 1 - (p.next - t) / 0.44 : 0, arc = Math.sin(Math.PI * Math.min(1, cast * 1.5)) * (cast < 0.67 ? 1 : 0), whip = flying ? Math.sin(cast * Math.PI * 2) * 0.25 : 0;
    const dir = [x * 0.35 - 0.1, 0.24 + pull * 0.35 + whip - (tug ? 0.12 + 0.03 * Math.sin(23 * t) : 0), 0.95], long = Math.hypot(...dir) / ROD;
    me.hold(HAND, dir, [0.36, 1.02, 0.82]);
    const tip = [HAND[0] + dir[0] / long, HAND[1] + dir[1] / long, HAND[2] - dir[2] / long];
    const spot = mix(EYE, [hook * WIDE, SEA, FAR], 0.93); // on the line from the eye to the fish it is aimed at
    spot[1] = SEA + 0.02 + arc * 0.7 + (tug ? 0.035 * Math.sin(23 * t) - 0.03 : 0.01 * Math.cos(4 * t));
    float.position.set(...spot);
    float.rotation.z = tug ? 0.25 * Math.sin(17 * t) : 0.06 * Math.sin(3 * t);
    ring.visible = tug;
    ring.position.set(spot[0], SEA + 0.03, spot[2]);
    ring.scale.setScalar(0.5 + t * 2 % 1 * 1.6);
    const end = [spot[0], spot[1] + 0.13, spot[2]];
    line.position.set(...mix(tip, end, 0.5));
    line.quaternion.setFromUnitVectors(UP, way.set(...tip).sub(float.position).normalize());
    line.scale.y = Math.hypot(...tip.map((v, i) => v - end[i]));
    fish.forEach((f, i) => {
      f.visible = i === p.kind;
      if (!f.visible) return;
      const at = s => (p.cast === null ? fishX(p, s) : p.pulls ? p.cast : fishX(p, Math.min(s, p.next))), here = at(t);
      f.position.set(here * WIDE, SEA + 0.06 + 0.01 * Math.sin(t * 6), FAR + 0.1 * p.pulls);
      f.rotation.y = (at(t - 0.02) > here ? Math.PI : 0) + 0.14 * Math.sin(7 * t) + (tug ? 0.2 * Math.sin(23 * t) : 0);
    });
    return tug ? 'Tug! Flick now' : p.cast !== null ? 'Wait for the tug' : catches[p.kind] + ' • cast ahead';
  };
}
