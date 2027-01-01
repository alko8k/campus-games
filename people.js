// The players: realistic bodies from models/people.py, posed every frame from where a game puts the head, hands and feet.
import * as THREE from './vendor/three.js';
import { camera } from './world.js';
import { clothes } from './play/clothes.js';

const BODIES = ['man', 'woman'];
const HAIRS = ['HairShort', 'HairCrop', 'HairSwept', 'HairCurly', 'HairBob', 'HairLong', 'HairTail']; // in the wardrobe's order, after Default. The last choice is a buzz cut.
const HAIR_COLORS = ['#2b2523', '#6a4630', '#d9b679', '#8d3f33', '#8b8f94'];
export const SHIRTS = ['#2b57bd', '#c9482c']; // COLORS in draw.js, as cloth
const SKINS = [['light', 1.08, 1.04, 1.02], ['light', 1, 0.95, 0.9], ['light', 0.86, 0.75, 0.64], ['light', 0.66, 0.52, 0.42], ['dark', 1.35, 1.35, 1.35], ['dark', 0.95, 0.93, 0.95]];
const DEFAULTS = [{ body: 0, hair: 0, color: 0, skin: 1 }, { body: 1, hair: 6, color: 1, skin: 2 }];
const bodies = [], pictures = {}, looks = [{}, {}], made = new Map();
const waiting = new THREE.LoadingManager(), images = new THREE.TextureLoader(waiting);

export async function load() {
  const loader = new THREE.GLTFLoader();
  await Promise.all(BODIES.map(async (b, i) => { bodies[i] = study((await loader.loadAsync(`models/${b}.glb`)).scene); }));
  for (const side of [0, 1]) figure(side); // asks for the pictures that nearly every game needs
  await new Promise(done => { waiting.onLoad = done; });
}

// Loads a picture the first time something wears it.
function picture(name) {
  if (!name) return null;
  const show = t => made.forEach(m => { if (m.map === t) m.visible = true; }); // until then it would be black
  return pictures[name] ||= Object.assign(images.load(`models/skins/${name}.webp`, show), { flipY: false, anisotropy: 4, colorSpace: name.endsWith('bumps') ? '' : THREE.SRGBColorSpace });
}

// Where every bone rests, measured from the feet.
function study(scene) {
  scene.updateMatrixWorld(true);
  const rest = {};
  scene.traverse(o => { if (o.isBone) rest[o.name] = { at: o.getWorldPosition(new THREE.Vector3()), turn: o.getWorldQuaternion(new THREE.Quaternion()), up: o.parent.isBone ? o.parent.name : null }; });
  return { scene, rest };
}

// Sets what a player wears, as made by outfit() in play/wardrobe.js. A person made after this wears it. True if it changed.
export function dress(side, look) {
  const same = JSON.stringify(looks[side]) === JSON.stringify(look);
  looks[side] = look;
  return !same;
}

function material(name, settings) {
  const key = name + JSON.stringify(settings);
  if (!made.has(key)) {
    const { map, bumps, capped, color = '#ffffff', ...rest } = settings, m = new THREE.MeshStandardMaterial({ ...rest, map: picture(map), normalMap: picture(bumps) });
    if (Array.isArray(color)) m.color.setRGB(...color); else m.color.set(color);
    m.visible = !m.map || !!m.map.image;
    m.normalScale.setScalar(1.6);
    m.name = name;
    if (capped) { // hair that would stick through a cap is left out, going by where it rests
      m.customProgramCacheKey = () => 'capped';
      m.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRise;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRise = position.y + 0.1 * (0.046 - position.z);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRise;').replace('#include <map_fragment>', 'if (vRise > 1.652) discard;\n#include <map_fragment>');
      };
    }
    made.set(key, m);
  }
  return made.get(key);
}

// A dressed copy of a body: the meshes, its bones and where they rest.
function figure(side) {
  const look = looks[side], base = DEFAULTS[side], pick = k => (look[k] ? look[k] - 1 : base[k]);
  const { scene, rest } = bodies[pick('body')], copy = scene.clone(), bones = {}, meshes = {};
  copy.traverse(o => { if (o.isBone) bones[o.name] = o; else if (o.isSkinnedMesh) meshes[o.name] = o; });
  let skeleton;
  for (const o of Object.values(meshes)) {
    skeleton ||= new THREE.Skeleton(o.skeleton.bones.map(b => bones[b.name]), o.skeleton.boneInverses);
    o.bind(skeleton, o.bindMatrix);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false; // its resting size says nothing about where the bones put it
  }
  const [tone, ...tint] = SKINS[pick('skin')], hairs = HAIR_COLORS[pick('color')], team = SHIRTS[side], outfit = look.outfit || 0;
  const sex = BODIES[pick('body')], skin = material('Skin', { map: `${sex}-${tone}`, color: tint, roughness: 0.58 });
  const cut = { alphaTest: 0.25, side: THREE.DoubleSide, alphaToCoverage: true };
  const cloth = (name, color, roughness = 0.92, bumps = `${name}-bumps`) => material(name, { map: name, bumps, color, roughness, side: THREE.DoubleSide });
  const wear = {
    Head: skin, Hands: skin, Arms: skin,
    Eyes: material('Eyes', { map: 'eye', roughness: 0.08 }),
    Brow: material('Brow', { map: 'brow', color: hairs, roughness: 0.9, transparent: true, depthWrite: false }),
    Lash: material('Lash', { map: 'lash', roughness: 0.9, ...cut }),
    Pants: cloth('pants', '#3a4149', 0.92, 'tee-bumps'), Shoes: material('Shoes', { map: 'shoes', color: '#eceeee', roughness: 0.7 }),
    Tee: outfit === 0 && cloth('tee', team),
    Sleeves: outfit === 1 && cloth('sleeves', team),
    Jacket: outfit === 2 && cloth('jacket', '#23282d', 0.8), Under: outfit === 2 && cloth('jacket', team),
  };
  for (const [i, h] of HAIRS.entries()) wear[h] = i === pick('hair') && material(h, { map: h.toLowerCase(), color: hairs, roughness: 0.72, capped: look.hat === 1 || look.hat === 2, ...cut });
  if (outfit) wear.Arms = null;
  for (const [name, o] of Object.entries(meshes)) {
    if (wear[name]) o.material = wear[name]; else { o.removeFromParent(); delete meshes[name]; }
  }
  return { rig: copy, bones, meshes, rest, look, team };
}

// Handles sit where the old joints would: the game moves these, and pose() bends the body to match.
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), q = () => new THREE.Quaternion();
const UP = v(0, 1, 0), AHEAD = v(0, 0, 1);
const between = (a, b) => q().setFromUnitVectors(a, b);
const flat = (a, along) => a.clone().addScaledVector(along, -a.dot(along)); // the part of a at right angles to along
function frame(x, y, z) { return q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }

const THUMB = [[0.75, 0.25, 0.6], [0.3, -0.05, 0.95], [-0.35, -0.2, 0.9]]; // where its three parts point round a grip: out of the palm, up the grip, ahead
function puppet({ rig, bones, rest }, handles) {
  const turn = {}, at = {}; // how far each bone has turned from rest, and where it now is, both measured from the feet
  const home = n => rest[n].at, local = q();
  const follow = (name, up = rest[name].up) => (at[name] = home(name).clone().sub(home(up)).applyQuaternion(turn[up]).add(at[up]));
  function set(name, t) {
    const { up } = rest[name], b = bones[name];
    turn[name] = t.clone();
    if (up) {
      follow(name);
      b.quaternion.copy(local.copy(turn[up]).multiply(rest[up].turn).invert()).multiply(t).multiply(rest[name].turn);
    } else {
      b.position.copy(at[name]);
      b.quaternion.copy(t).multiply(rest[name].turn);
    }
  }
  // Points a two-part limb (arm or leg) at a goal, bending towards `pole`. Returns how much it had to give up to stay attached.
  function reach(a, b, c, goal, pole, pole0) {
    const long = home(b).distanceTo(home(a)), low = home(c).distanceTo(home(b)), from = follow(a);
    const way = goal.clone().sub(from), far = way.length() || 0.01, span = Math.min(Math.max(far, Math.abs(long - low) + 0.02), (long + low) * 0.998);
    way.divideScalar(far);
    const out = flat(pole, way).normalize(), k = (long * long - low * low + span * span) / (2 * span);
    const joint = from.clone().addScaledVector(way, k).addScaledVector(out, Math.sqrt(Math.max(0, long * long - k * k)));
    const end = from.clone().addScaledVector(way, span), hinge = way.clone().cross(out).negate().normalize();
    const swing = (n, m, dir) => {
      const d0 = home(m).clone().sub(home(n)).normalize(), h0 = d0.clone().cross(pole0).negate().normalize();
      return frame(dir, hinge, dir.clone().cross(hinge)).multiply(frame(d0, h0, d0.clone().cross(h0)).invert());
    };
    set(a, swing(a, b, joint.clone().sub(from).normalize()));
    return { turn: swing(b, c, end.clone().sub(joint).normalize()), end, dir: end.clone().sub(joint).normalize(), short: end.sub(goal) };
  }

  const hands = [[-1, 'r', handles.right], [1, 'l', handles.left]].map(([k, s, handle]) => {
    const wrist = home(`hand_${s}`), across = home(`index_01_${s}`).clone().sub(home(`pinky_01_${s}`)).normalize();
    const ahead = flat(home(`middle_01_${s}`).clone().sub(wrist), across).normalize(), x = across.clone().cross(ahead), palm = x.clone().multiplyScalar(-k);
    const grip = home(`middle_01_${s}`).clone().sub(wrist).multiplyScalar(0.84).addScaledVector(palm, 0.027);
    const curl = q().identity(), bend = (axis, a) => q().setFromAxisAngle(axis, a), axis = ahead.clone().cross(palm);
    const mix = (a, b, c) => palm.clone().multiplyScalar(a).addScaledVector(across, b).addScaledVector(ahead, c).normalize();
    // Closes the fingers round whatever is held, or leaves them loosely open.
    function fingers(closed) {
      for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
        let up = q(), before = `hand_${s}`, sum = 0;
        for (const [i, a] of (closed ? [1.2, 1.3, 0.7] : [0.35, 0.45, 0.25]).entries()) {
          const n = `${f}_0${i + 1}_${s}`;
          sum += a;
          curl.copy(f !== 'thumb' ? bend(axis, sum) : closed ? between(home(i < 2 ? `thumb_0${i + 2}_${s}` : n).clone().sub(home(i < 2 ? n : `thumb_02_${s}`)).normalize(), mix(...THUMB[i])) : bend(ahead, k * sum * 0.3));
          bones[n].quaternion.copy(up.clone().multiply(rest[before].turn).invert()).multiply(curl).multiply(rest[n].turn);
          up = curl.clone(); before = n;
        }
      }
    }
    return { k, s, handle, grip, back: frame(x, across, ahead).invert(), fingers, held: null };
  });

  return () => {
    const { head, body, footL, footR } = handles, lean = q();
    at.pelvis = body.position.clone();
    const spine = home('neck_01').clone().sub(home('pelvis')), nod = spine.clone().add(head.position).sub(home('neck_01'));
    if (nod.distanceToSquared(spine) > 1e-6) lean.copy(between(spine.clone().normalize(), nod.normalize()));
    const chest = lean.multiply(body.quaternion).multiply(q().setFromAxisAngle(v(1), (1 - body.scale.y) * 1.6));
    set('pelvis', q().slerp(chest, 0.25));
    set('spine_01', q().slerp(chest, 0.5)); set('spine_02', q().slerp(chest, 0.75)); set('spine_03', chest);
    set('neck_01', chest.clone().slerp(head.quaternion, 0.5)); set('head', head.quaternion);
    head.position.copy(at.neck_01);
    for (const [s, foot] of [['l', footL], ['r', footR]]) {
      const leg = reach(`thigh_${s}`, `calf_${s}`, `foot_${s}`, foot.position, AHEAD.clone().applyQuaternion(turn.pelvis).add(v(s === 'l' ? 0.12 : -0.12)), AHEAD);
      set(`calf_${s}`, leg.turn); set(`foot_${s}`, foot.quaternion);
    }
    for (const h of hands) {
      const { k, s, handle } = h, held = handle.children.length > 0;
      if (h.held !== held) h.fingers(h.held = held);
      set(`clavicle_${s}`, chest);
      const shoulder = home(`upperarm_${s}`).clone().sub(home(`clavicle_${s}`)).applyQuaternion(chest).add(at[`clavicle_${s}`]);
      const shrug = Math.min(0.4, Math.max(-0.14, (handle.position.y - shoulder.y) * 0.7)); // shoulders drop with the arms and rise with them
      set(`clavicle_${s}`, q().setFromAxisAngle(AHEAD, k * shrug).multiply(chest));
      const up = UP.clone().applyQuaternion(handle.quaternion), pole = v(k * 0.55, -1, -0.45).applyQuaternion(chest);
      let along = handle.position.clone().sub(shoulder).normalize(), grab = q(), arm;
      for (let i = 0; i < 2; i++) { // the hand's angle needs the forearm's and the other way round, so settle them in two rounds
        const fwd = AHEAD.clone().applyQuaternion(handle.quaternion);
        const y = held ? up : flat(up.clone().addScaledVector(AHEAD, 0.6), along).normalize();
        const z = held ? flat(along, up).addScaledVector(fwd, 0.35).normalize() : along.clone();
        grab = frame(y.clone().cross(z), y, z).multiply(h.back);
        arm = reach(`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`, handle.position.clone().sub(h.grip.clone().applyQuaternion(grab)), pole, AHEAD.clone().negate());
        along = arm.dir;
      }
      handle.position.add(arm.short); // out of reach: what is held stays in the hand
      const roll = grab.clone().multiply(arm.turn.clone().invert());
      if (roll.w < 0) roll.set(-roll.x, -roll.y, -roll.z, -roll.w);
      const twist = 2 * Math.atan2(roll.x * arm.dir.x + roll.y * arm.dir.y + roll.z * arm.dir.z, roll.w);
      set(`lowerarm_${s}`, q().setFromAxisAngle(arm.dir, twist * 0.55).multiply(arm.turn));
      set(`hand_${s}`, grab);
    }
  };
}

function handlesFor(root, rest) {
  const make = (name, x, y, z) => { const o = new THREE.Group(); o.name = name; o.position.set(x, y, z); root.add(o); return o; };
  const put = n => rest[n].at.toArray();
  return { root, head: make('Head', ...put('neck_01')), body: make('Body', ...put('pelvis')), left: make('HandL', 0.27, 0.8, 0.09), right: make('HandR', -0.27, 0.8, 0.09), footL: make('FootL', 0.1, rest.foot_l.at.y, rest.foot_l.at.z), footR: make('FootR', -0.1, rest.foot_r.at.y, rest.foot_r.at.z) };
}

// A player, 1.74 m tall. They face +Z; turn with root.rotation.y. Move head, body, left, right, footL and footR freely each frame.
export function person(side) {
  const root = new THREE.Group(), fig = figure(side), p = handlesFor(root, fig.rest);
  root.add(fig.rig);
  // Something worn: placed as if the player stood still with their feet at 0, and carried along by that bone.
  p.worn = bone => {
    const g = new THREE.Group(), r = fig.rest[bone];
    g.quaternion.copy(r.turn).invert();
    g.position.copy(r.at).negate().applyQuaternion(g.quaternion);
    fig.bones[bone].add(g);
    return g;
  };
  clothes(p, fig.look, fig.team);
  const rest = Object.entries(p).filter(([k, o]) => o.isObject3D && k !== 'root').map(([k, o]) => [k, o.position.clone()]);
  const faces = Object.values(fig.meshes).filter(m => m.morphTargetInfluences), mood = { Smile: 0.35, Ouch: 0, Blink: 0 };
  const show = () => faces.forEach(m => { for (const n in mood) m.morphTargetInfluences[m.morphTargetDictionary[n]] = mood[n]; });
  // Back to a standing pose with a little breathing. Call it first each frame, then change what you need.
  p.stand = now => {
    for (const [k, at] of rest) { p[k].position.copy(at); p[k].rotation.set(0, 0, 0); }
    const t = now + side * 2, sway = Math.sin(t * 0.8) * 0.012;
    p.body.position.x += sway; p.head.position.x += sway * 0.6; p.body.position.y -= 0.012;
    p.body.scale.y = 1 + Math.sin(t * 1.9) * 0.012;
    p.head.rotation.y = Math.sin(t * 0.7) * 0.06;
    mood.Blink = Math.max(0, 1 - Math.abs((t * 0.9) % 3.4 - 0.1) * 12);
    show();
  };
  p.face = m => { mood.Smile = m === 'ouch' ? 0 : 0.8; mood.Ouch = m === 'ouch' ? 1 : 0; show(); };
  p.stand(0);
  root.userData.pose = puppet(fig, p);
  return p;
}

const ARM = /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb).*_r$/, sleeves = new WeakMap();
// Just the right arm of a mesh, cut out once for each model.
function armOnly(mesh) {
  const { geometry: g, skeleton } = mesh;
  if (!sleeves.has(g)) {
    const keep = new Set(skeleton.bones.flatMap((b, i) => (ARM.test(b.name) ? i : [])));
    const { skinIndex: joint, skinWeight: weight } = g.attributes;
    const mine = i => { let sum = 0; for (let k = 0; k < 4; k++) if (keep.has(joint.getComponent(i, k))) sum += weight.getComponent(i, k); return sum > 0.5; };
    const all = g.index.array, some = [];
    for (let i = 0; i < all.length; i += 3) if (mine(all[i]) && mine(all[i + 1]) && mine(all[i + 2])) some.push(all[i], all[i + 1], all[i + 2]);
    const cut = g.clone();
    cut.setIndex(some);
    sleeves.set(g, cut);
  }
  mesh.geometry = sleeves.get(g);
  return mesh.geometry.index.count > 0;
}

// What a player sees through their own eyes: a camera, and their arm reaching into view. Move root exactly like the player's
// person(side).root, which is hidden in their own view. cam sits in the same space: x is their left, y up, z ahead, and
// cam.rotation.x looks up or down. Add held items to `hand`, then call hold(position, table.hands[side]) every frame.
export function eyes(side, own, fov = 62) {
  const root = new THREE.Group(), cam = camera(fov, [0, 1.62, 0.1], [0, 1.62, -1]), reach = new THREE.Group(), fig = figure(side), p = handlesFor(reach, fig.rest);
  cam.rotation.set(0, Math.PI, 0, 'YXZ');
  cam.userData.side = side;
  reach.userData.only = side;
  if (own) own.root.userData.only = 1 - side;
  for (const m of Object.values(fig.meshes)) if (!armOnly(m)) m.removeFromParent();
  reach.add(fig.rig);
  reach.userData.pose = puppet(fig, p);
  root.add(cam, reach);
  return { root, cam, hand: p.right, hold(at, dir) { p.right.position.set(...at); point(p.right, dir); } };
}

const way = v();
// Points a hand, and whatever it holds, where the player's phone points: dir is table.hands[side], [right, up, forward].
export function point(hand, [r, u, f]) {
  hand.quaternion.setFromUnitVectors(UP, way.set(-r, u, f).normalize());
}
