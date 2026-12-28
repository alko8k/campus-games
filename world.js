// The 3D stage: loads the Blender models, lights scenes, and draws them behind the flat canvas used for scores and text.
import { decorate } from './play/environments.js';
import { clothes } from './play/clothes.js';
import * as THREE from './vendor/three.js';
export { THREE };

let backdrop, reacting = false;
export function themed(kind, arena, build) {
  backdrop = {kind, arena};
  try { return build(); }
  finally { backdrop = null; }
}
export function cheer() { reacting = true; }

let economy = false;
export function quality(low) {
  economy = low;
  renderer.shadowMap.enabled = !low;
}
const FILES = ['person', 'bay', 'pong', 'hoops', 'longboat', 'bowling', 'geese', 'wall', 'boxing', 'sword'];
const SKIN = ['#f0c39c', '#c68a60'], HAIR = ['#6b3f23', '#2a1f1b'], SHIRT = ['#ffc53d', '#ff6f59'];
const models = {};
const looks = [{}, {}];
export function dress(s, look) {
  if (JSON.stringify(looks[s]) === JSON.stringify(look)) return;
  looks[s] = look;
  if (menu) {
    const old = menu.people[s], next = person(s);
    next.root.position.copy(old.root.position);
    next.root.rotation.copy(old.root.rotation);
    menu.scene.remove(old.root);
    menu.scene.add(next.root);
    menu.people[s] = next;
  }
}
let renderer, canvas, room, ripples, lastSun;

export async function load(target, files = ['person', 'bay']) {
  canvas = target;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  room = new THREE.PMREMGenerator(renderer).fromScene(new THREE.RoomEnvironment(), 0.04).texture;
  ripples = rippleMap();
  await Promise.all(files.map(prepare));
}

const pending = new Map();
export async function prepare(id) {
  if (models[id] || !FILES.includes(id)) return;
  if (!pending.has(id)) {
    const request = new THREE.GLTFLoader().loadAsync(`models/${id}.glb`)
      .then(gltf => { models[id] = gltf.scene; })
      .finally(() => pending.delete(id));
    pending.set(id, request);
  }
  return pending.get(id);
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
  if (backdrop) scene.userData.animate = decorate(scene, backdrop.kind, backdrop.arena);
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
export function bay(scene, { deck = true, sea = -1.2, turn = 0, firs = [[-8.5, -11, 1.25], [-11.5, -13, 1.6], [-6.3, -15, 1.1], [8.2, -11.5, 1.35], [11.4, -13, 1.15], [6.2, -16, 1]] } = {}) {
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
  const look = looks[side] || {};
  const skin = [SKIN[side], '#ffe0cc', '#f8b789', '#da945f', '#b97851', '#824628', '#563329'];
  const hair = [HAIR[side], '#201c29', '#713823', '#f2bc62', '#be426b', '#137f80'];
  paint(root, 'Skin', skin[look.skin] || SKIN[side]); paint(root, 'Hair', hair[look.color] || HAIR[side]); paint(root, 'Shirt', SHIRT[side]);
  const part = n => root.getObjectByName(n);
  const curls = look.hair ? look.hair === 2 : side === 1;
  part(curls ? 'HairA' : 'HairB').visible = false;
  part(curls ? 'HairB' : 'HairA').name = 'Hair';
  part('Hair').visible = look.hair !== 3;
  const head = part('Head');
  for (const n of ['Smile', 'Ouch', 'Hair']) head.attach(part(n)); // so the face and hair turn with the head
  const p = { root, head, body: part('Body'), left: part('HandL'), right: part('HandR'), footL: part('FootL'), footR: part('FootR') };
  clothes(p, look, SHIRT[side]);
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
  return p;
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
// shows up in just that player's half.
export function render(scene, cameras, now) {
  const dpr = Math.min(economy ? 1 : 2, devicePixelRatio), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); }
  scene.userData.animate?.(now, reacting);
  reacting = false;
  ripples.offset.set(now * 0.02, now * 0.013);
  const each = w / cameras.length, only = [];
  scene.traverse(o => { if (o.userData.only !== undefined) only.push(o); });
  renderer.setScissorTest(cameras.length > 1);
  cameras.forEach((c, i) => {
    frame(c, each / h, 16 / 9 / cameras.length);
    for (const o of only) o.visible = o.userData.only === i;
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
// Where a 3D point lands on the flat 1600 x 900 stage, for labels and rings. half is 0 or 1 in split screen.
// Returns [x, y, pixels per metre there].
export function toStage(at, cam, half) {
  const w = canvas.clientWidth, h = canvas.clientHeight, scale = Math.min(w / 1600, h / 900), each = half === undefined ? w : w / 2;
  cam.updateMatrixWorld();
  spot.copy(at.isVector3 ? at : way.set(...at)).applyMatrix4(cam.matrixWorldInverse);
  const depth = -spot.z;
  spot.applyMatrix4(cam.projectionMatrix);
  return [((spot.x + 1) / 2 * each + (half || 0) * each - (w - 1600 * scale) / 2) / scale, ((1 - spot.y) / 2 * h - (h - 900 * scale) / 2) / scale,
    h / 2 / Math.tan(cam.fov * Math.PI / 360) / depth / scale];
}

// Behind the menu: two friends waving on the dock.
let menu, liveHands;
export function lobbyHands(hands, slots) {
  liveHands = hands.map((d, s) => slots[s] ? d : null);
}
export function drawMenu(now) {
  if (!menu) {
    const scene = newScene({ reach: 4 }), people = [person(0), person(1)];
    bay(scene);
    people.forEach((p, s) => { p.root.position.set(s ? 1.05 : -1.05, 0, 0.4); p.root.rotation.y = s ? -0.35 : 0.35; scene.add(p.root); });
    menu = { scene, people, cam: camera(34, [0, 1.5, 5.2], [0, 1.33, 0]) };
  }
  menu.people.forEach((p, s) => {
    p.stand(now);
    const hand = s ? p.left : p.right, sway = Math.sin(now * 5 + s);
    if (liveHands?.[s]) {
      const [x,y,z] = liveHands[s];
      hand.position.set((s ? 0.34 : -0.34) + x * 0.27, 0.93 + y * 0.38, z * 0.38);
      p.head.rotation.y = x * .55;
      p.head.rotation.x = -y * .22;
      point(hand, liveHands[s]);
      return;
    }
    hand.position.y += 0.62; hand.position.x += s ? 0.08 : -0.08; hand.rotation.z = sway * 0.35;
  });
  render(menu.scene, [menu.cam], now);
}
