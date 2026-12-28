// The 3D stage: loads the Blender models, lights scenes, and draws them behind the flat canvas used for scores and text.
import * as THREE from './vendor/three.js';
export { THREE };

const FILES = ['person', 'bay', 'pong', 'hoops', 'longboat', 'bowling', 'geese', 'wall', 'boxing', 'sword', 'arm'];
const SKIN = ['#f0c39c', '#c68a60'], HAIR = ['#6b3f23', '#2a1f1b'], SHIRT = ['#ffc53d', '#ff6f59'];
const models = {};
let renderer, canvas, room, ripples, lastSun;

export async function load(target, files = FILES) {
  canvas = target;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  room = new THREE.PMREMGenerator(renderer).fromScene(new THREE.RoomEnvironment(), 0.04).texture;
  ripples = rippleMap();
  const loader = new THREE.GLTFLoader();
  await Promise.all(files.map(async f => { models[f] = (await loader.loadAsync(`models/${f}.glb`)).scene; }));
}

// A fresh copy of a model file, or of one named part of it, sitting at the origin unless it is a whole file.
export function model(file, part) {
  const source = part ? models[file].getObjectByName(part) : models[file];
  if (!source) throw new Error(`No part "${part}" in models/${file}.glb`);
  const copy = source.clone();
  if (part) copy.position.set(0, 0, 0);
  copy.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return copy;
}

// Changes the colour of one named material on this copy only.
export function paint(object, material, color) {
  object.traverse(o => {
    if (o.isMesh && o.material.name === material) { o.material = o.material.clone(); o.material.color.set(color); }
  });
  return object;
}

// A scene with sky, sunlight and soft shadows. `reach` is how many metres around `focus` get crisp shadows.
export function newScene({ top = '#2f8fe4', low = '#ffeed6', sun = [5, 9, 6], focus = [0, 0, 0], reach = 5 } = {}) {
  const scene = new THREE.Scene();
  scene.environment = room;
  scene.environmentIntensity = 0.42;
  scene.fog = new THREE.Fog('#cfe6f2', 30, 330);
  scene.add(new THREE.HemisphereLight('#dff0ff', '#c9a87c', 1.15));
  const light = new THREE.DirectionalLight('#fff1d6', 2.7);
  light.position.set(...sun).add(new THREE.Vector3(...focus));
  light.target.position.set(...focus);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.radius = 5;
  light.shadow.normalBias = 0.02;
  Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 40 });
  scene.add(light, light.target);
  lastSun?.dispose(); // frees the last game's shadow map, or every rematch would keep one
  lastSun = light;

  const dome = new THREE.SphereGeometry(240, 32, 32), at = dome.attributes.position, colors = [];
  const a = new THREE.Color(low), b = new THREE.Color(top), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) { c.lerpColors(a, b, Math.min(1, Math.max(0, at.getY(i) / 240) ** 0.4)); colors.push(c.r, c.g, c.b); }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false })));
  return scene;
}

function rippleMap() {
  const n = 128, data = new Uint8Array(n * n * 4), t = Math.PI * 2 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = Math.cos((x * 3 + y) * t) + 0.7 * Math.cos((x * 5 - y * 3) * t) + 0.5 * Math.cos((x * 2 + y * 7) * t);
    const dy = Math.cos((y * 4 + x) * t) + 0.7 * Math.cos((y * 6 - x * 2) * t) + 0.5 * Math.cos((y * 3 + x * 8) * t);
    data.set([128 + dx * 22, 128 + dy * 22, 240, 255], (y * n + x) * 4);
  }
  const map = new THREE.DataTexture(data, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.repeat.set(60, 60);
  map.needsUpdate = true;
  return map;
}

// The view behind every outdoor game: sea, mountains (towards -Z), clouds and firs. deck: false leaves only water.
// firs is a list of [x, z, size]. turn spins the mountains, in radians, for cameras that look another way.
// around: true puts the same view behind too, for two players who face each other.
export function bay(scene, { deck = true, sea = -1.2, turn = 0, around = false, firs = [[-8.5, -11, 1.25], [-11.5, -13, 1.6], [-6.3, -15, 1.1], [8.2, -11.5, 1.35], [11.4, -13, 1.15], [6.2, -16, 1]] } = {}) {
  const water = new THREE.Mesh(new THREE.PlaneGeometry(480, 480), new THREE.MeshStandardMaterial({ color: '#2f86ad', roughness: 0.24, metalness: 0.1, normalMap: ripples, normalScale: new THREE.Vector2(0.55, 0.55) }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = sea;
  water.receiveShadow = true;
  const far = new THREE.Group();
  for (const part of ['FarPeaks', 'NearPeaks']) { const m = model('bay', part); m.position.y = sea - 0.5; m.traverse(o => { o.castShadow = false; }); far.add(m); }
  [[-38, 27, -130, 4.2], [10, 34, -140, 5], [52, 25, -125, 3.6], [-86, 32, -95, 4.4], [98, 34, -90, 4.6]].forEach(([x, y, z, s]) => {
    const c = model('bay', 'Cloud'); c.position.set(x, y, z); c.scale.setScalar(s); c.traverse(o => { o.castShadow = o.receiveShadow = false; }); far.add(c);
  });
  far.rotation.y = turn;
  scene.add(water, far);
  if (around) { const back = far.clone(); back.rotation.y = turn + Math.PI; scene.add(back); firs = [...firs, ...firs.map(([x, z, s]) => [-x, -z, s])]; }
  if (firs.length) {
    // Each fir stands on its own little island so it never floats.
    for (const [x, z, s] of firs) {
      const isle = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshStandardMaterial({ color: '#4f8a5b', roughness: 1 }));
      isle.scale.set(1.9 * s, 0.75, 1.7 * s); isle.position.set(x, sea, z); isle.receiveShadow = true;
      const fir = model('bay', 'Fir'); fir.position.set(x, sea + 0.6, z); fir.scale.setScalar(s); fir.rotation.y = x * 7;
      const rock = model('bay', 'Rock'); rock.position.set(x + 1.3 * s, sea + 0.15, z + 0.7 * s); rock.rotation.y = z;
      scene.add(isle, fir, rock);
    }
  }
  if (deck) scene.add(model('bay', 'Deck'));
}

// A player. They face +Z; turn with root.rotation.y. Move head, body, left, right, footL and footR freely each frame.
export function person(side) {
  const root = model('person');
  paint(root, 'Skin', SKIN[side]); paint(root, 'Hair', HAIR[side]); paint(root, 'Shirt', SHIRT[side]);
  const part = n => root.getObjectByName(n);
  part(side ? 'HairA' : 'HairB').visible = false;
  part(side ? 'HairB' : 'HairA').name = 'Hair';
  const head = part('Head');
  for (const n of ['Smile', 'Ouch', 'Hair']) head.attach(part(n)); // so the face and hair turn with the head
  const p = { root, head, body: part('Body'), left: part('HandL'), right: part('HandR'), footL: part('FootL'), footR: part('FootR') };
  const rest = Object.fromEntries(Object.entries(p).map(([k, o]) => [k, o.position.clone()]));
  // Back to a standing pose with a little breathing. Call it first each frame, then change what you need.
  p.stand = now => {
    for (const k in rest) if (k !== 'root') { p[k].position.copy(rest[k]); p[k].rotation.set(0, 0, 0); }
    const breath = Math.sin(now * 2.6 + side * 2) * 0.012;
    p.head.position.y += breath; p.body.scale.y = 1 + breath; p.left.position.y += breath; p.right.position.y += breath;
    head.rotation.y = Math.sin(now * 0.7 + side * 3) * 0.06;
  };
  p.face = mood => { head.getObjectByName('Smile').visible = mood !== 'ouch'; head.getObjectByName('Ouch').visible = mood === 'ouch'; };
  p.face('smile');
  p.stand(0);
  const arms = [[-1, p.right], [1, p.left]].map(([k, hand]) => arm(root, side, [k * 0.15, 0.95, 0], [k * 0.6, -0.8, -0.4], hand));
  root.userData.pose = () => arms.forEach(bend => bend());
  return p;
}

// An arm from a shoulder to a hand, with an elbow that bends towards `out`. render() calls it, after the game has moved the hand.
function arm(root, side, shoulder, out, hand) {
  const upper = model('arm', 'Upper'), fore = model('arm', 'Fore'), from = new THREE.Vector3(...shoulder), pole = new THREE.Vector3(...out);
  const wrist = new THREE.Vector3(), elbow = new THREE.Vector3(), along = new THREE.Vector3();
  for (const o of [upper, fore]) { paint(o, 'Shirt', SHIRT[side]); paint(o, 'Skin', SKIN[side]); root.add(o); }
  const limb = (o, a, b) => {
    o.position.copy(a);
    o.scale.y = along.subVectors(b, a).length() || 0.01;
    o.quaternion.setFromUnitVectors(UP, along.normalize());
  };
  return () => {
    wrist.set(0, -0.05, 0).applyQuaternion(hand.quaternion).add(hand.position);
    const span = wrist.distanceTo(from), bone = Math.max(0.28, span / 2 + 0.005); // stretches a little rather than letting go
    along.subVectors(wrist, from).normalize();
    elbow.copy(pole).addScaledVector(along, -pole.dot(along)).normalize().multiplyScalar(Math.sqrt(bone * bone - span * span / 4));
    elbow.add(from).addScaledVector(along, span / 2);
    limb(upper, from, elbow);
    limb(fore, elbow, wrist);
  };
}

// What a player sees through their own eyes: a camera, and their arm reaching into view. Move root exactly like the player's
// person(side).root, which is hidden in their own view. cam sits in the same space: x is their left, y up, z ahead, and
// cam.rotation.x looks up or down. Add held items to `hand`, then call hold(position, table.hands[side]) every frame.
export function eyes(side, own, fov = 62) {
  const root = new THREE.Group(), cam = camera(fov, [0, 1.5, 0.1], [0, 1.5, -1]);
  cam.rotation.set(0, Math.PI, 0, 'YXZ');
  cam.userData.side = side;
  const reach = new THREE.Group(), hand = paint(paint(model('person', 'HandR'), 'Skin', SKIN[side]), 'Shirt', SHIRT[side]);
  reach.userData.only = side;
  if (own) own.root.userData.only = 1 - side;
  reach.add(hand);
  reach.userData.pose = arm(reach, side, [-0.3, 1.02, -0.05], [-0.5, -0.8, -0.2], hand);
  root.add(cam, reach);
  return { root, cam, hand, hold(at, dir) { hand.position.set(...at); point(hand, dir); } };
}

const UP = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3();
// Points a hand, and whatever it holds, where the player's phone points: dir is table.hands[side], [right, up, forward].
export function point(hand, [r, u, f]) {
  hand.quaternion.setFromUnitVectors(UP, way.set(-r, u, f).normalize());
}

export function camera(fov, from, to) {
  const c = new THREE.PerspectiveCamera(fov, 1, 0.05, 500);
  c.position.set(...from);
  c.lookAt(...to);
  c.userData.fov = fov;
  return c;
}

// Draws a scene through one camera, or two side by side for split screen. An object whose userData.only is 0 or 1
// shows up in just that player's view.
export function render(scene, cameras, now) {
  const dpr = Math.min(2, devicePixelRatio), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); }
  ripples.offset.set(now * 0.02, now * 0.013);
  const each = w / cameras.length, only = [];
  scene.traverse(o => { o.userData.pose?.(); if (o.userData.only !== undefined) only.push(o); });
  renderer.setScissorTest(cameras.length > 1);
  cameras.forEach((c, i) => {
    c.userData.half = cameras.length > 1 ? i : undefined;
    frame(c, each / h, 16 / 9 / cameras.length);
    for (const o of only) o.visible = o.userData.only === (c.userData.side ?? i);
    renderer.setViewport(i * each, 0, each, h);
    renderer.setScissor(i * each, 0, each, h);
    renderer.render(scene, c);
  });
}

// Keeps everything that fits a 16:9 screen visible on taller ones.
function frame(c, aspect, base) {
  const half = Math.tan(c.userData.fov * Math.PI / 360);
  c.aspect = aspect;
  c.fov = 2 * Math.atan(half * Math.max(1, base / aspect)) * 180 / Math.PI;
  c.updateProjectionMatrix();
}

const spot = new THREE.Vector3();
// Where a 3D point lands on the flat 1600 x 900 stage, for labels and rings. Call it after render.
// Returns [x, y, pixels per metre there].
export function toStage(at, cam) {
  const { half } = cam.userData;
  const w = canvas.clientWidth, h = canvas.clientHeight, scale = Math.min(w / 1600, h / 900), each = half === undefined ? w : w / 2;
  cam.updateWorldMatrix(true, false);
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  spot.copy(at.isVector3 ? at : way.set(...at)).applyMatrix4(cam.matrixWorldInverse);
  const depth = -spot.z;
  spot.applyMatrix4(cam.projectionMatrix);
  return [((spot.x + 1) / 2 * each + (half || 0) * each - (w - 1600 * scale) / 2) / scale, ((1 - spot.y) / 2 * h - (h - 900 * scale) / 2) / scale,
    h / 2 / Math.tan(cam.fov * Math.PI / 360) / depth / scale];
}

// Behind the menu: two friends waving on the dock.
let menu;
export function drawMenu(now) {
  if (!menu) {
    const scene = newScene({ reach: 4 }), people = [person(0), person(1)];
    bay(scene);
    people.forEach((p, s) => { p.root.position.set(s ? 2.25 : -2.25, 0, 0.4); p.root.rotation.y = s ? -0.35 : 0.35; scene.add(p.root); });
    menu = { scene, people, cam: camera(34, [0, 1.5, 6.2], [0, 1.05, 0]) };
  }
  menu.people.forEach((p, s) => {
    p.stand(now);
    const hand = s ? p.left : p.right, sway = Math.sin(now * 5 + s);
    hand.position.y += 0.62; hand.position.x += s ? 0.08 : -0.08; hand.rotation.z = sway * 0.35;
  });
  render(menu.scene, [menu.cam], now);
}
