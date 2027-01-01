import { THREE, newScene, bay, render, model, paint, eyes, point } from '../world.js';
import { scoreboard, split, text, INK } from '../draw.js';
import { duel, aim } from './duel.js';

const TONES = ['#2b57bd', '#c9482c']; // the players' colours, as calm as their shirts

// A copy of one thing in models/extras.py. Its `material` takes `color` if there is one.
export function part(parent, name, color, material = 'Team') {
  const o = model('extras', name);
  if (color) paint(o, material, color);
  parent.add(o);
  return o;
}
export function group(parent) {
  const g = new THREE.Group();
  parent.add(g);
  return g;
}
export const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

// Each player's lane lives in its own group, seen only by them, through their own eyes: +x is right and -z is ahead.
// build(root, color, me) sets me.cam and returns pose(player, time, aim), which moves things and returns the caption.
export function stage(table, rules, build, { deck = true, focus = [0, 0.8, 0], reach = 3, sea } = {}) {
  const game = duel(table, rules);
  const scene = newScene({ focus, reach });
  bay(scene, { deck, sea });
  const { views } = table;
  const seen = views.map(s => {
    const root = group(scene), me = eyes(s, null, 50), held = new THREE.Group();
    root.userData.only = s;
    scene.add(me.root, me.cam);
    me.root.rotation.y = Math.PI;
    me.cam.rotation.y = 0;
    me.look = (x, y, z, tip = 0, fov = 50) => { me.cam.position.set(x, y, z); me.cam.rotation.x = tip; me.cam.userData.fov = fov; };
    // Puts their hand, and what is in it, at a point in the lane, pointing along dir, with their shoulder at another point.
    me.hold = ([x, y, z], [r, u, f], [a, b, c]) => {
      me.root.position.set(a - 0.17, b - 1.43, c);
      me.hand.position.set(a - 0.17 - x, y - b + 1.43, c - z);
      point(me.hand, [r, u, f]);
    };
    me.grip = closed => (closed ? me.hand.add(held) : held.removeFromParent()); // fingers close round a thing that is not a child of the hand
    return { me, pose: build(root, TONES[s], me) };
  });
  return Object.assign(game, {
    draw(x, now, view) {
      const t = game.time;
      const captions = seen.map(({ pose }, i) => pose(game.players[views[i]], t, aim(table.hands[views[i]])));
      render(scene, seen.map(({ me }) => me.cam), now);
      split(x, view, s => {
        const p = game.players[s];
        const label = p.until > t ? p.note : captions[views.indexOf(s)];
        x.fillStyle = INK;
        x.beginPath(); x.roundRect(-264, 777, 528, 66, 22); x.fill();
        text(x, label, 0, 811, 33, '#fff', 'center', 484);
      }, views);
      scoreboard(x, game.players.map(p => p.score), [table.nameOf(0), table.nameOf(1)], t >= rules.duration ? 'OT' : Math.ceil(rules.duration - t));
    },
  });
}
