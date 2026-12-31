// The 3D stage: loads the Blender models, lights scenes, and draws them behind the flat canvas used for scores and text.
import * as THREE from './vendor/three.js';
import { clothes } from './play/clothes.js';
export { THREE };

const FILES = ['person', 'bay', 'pong', 'hoops', 'longboat', 'bowling', 'geese', 'wall', 'boxing', 'sword', 'arm'];
const SKIN = ['#f0c39c', '#c68a60'], HAIR = ['#6b3f23', '#2a1f1b'], SHIRT = ['#ffc53d', '#ff6f59'];
const SKINS = ['#ffe0cc', '#f8b789', '#da945f', '#b97851', '#824628', '#563329'], HAIRS = ['#201c29', '#713823', '#f2bc62', '#be426b', '#137f80']; // the wardrobe's, after Default
const models = {}, looks = [{}, {}];
let renderer, canvas, skyLight, ripples, lastSun, economy = false;

// For slow laptops: no shadows, and no more pixels than the screen needs.
export function quality(low) { economy = low; }

// Sets what a player wears, as made by outfit() in play/wardrobe.js. A person made after this wears it.
export function dress(side, look) {
  if (JSON.stringify(looks[side]) === JSON.stringify(look)) return;
  looks[side] = look;
  if (menu) { menu.scene.remove(menu.people[side].root); menu.people[side] = friend(menu.scene, side); }
}
const skinOf = side => SKINS[looks[side].skin - 1] ?? SKIN[side];

// Surfaces for materials, found by the name they were given in Blender (models/kit.py lists the names to use):
// [names, pattern, metres per tile, bumpiness, roughness].
const SURFACES = [
  [/^(Oak|Plank|Maple|Board\d|Wood|Cedar|Inner|Beam|Post$)/, 'oak', 1.2, 0.35, 0.55],
  [/^(Concrete|Clay|Key|Slab|Kerb|Grout|Sand)/, 'concrete', 2, 0.1, 0.85],
  [/^(Steel|Iron|Frame|Bolt)/, 'steel', 0.4, 0.12, 0.42],
  [/^(Fabric|Shirt|Pants|Canvas|Curtain|Apron|Flag|Bunt|Pad|Wrap|Cuff)/, 'fabric', 0.1, 0.5, 0.92],
  [/^(Leather|Glove|Grip)/, 'leather', 0.09, 0.2, 0.5],
  [/^(Rubber|Tyre|Back$)/, 'rubber', 0.12, 0.25, 0.8],
  [/^Grass/, 'grass', 1.2, 1.2, 0.95],
  [/^(Stone|Rock|Trunk)/, 'stone', 1.5, 1.6, 0.9],
  [/^(Needle|Fir\d)/, 'grass', 0.8, 0.8, 0.95],
  [/^Hair/, 'hair', 0.4, 1, 0.6],
  [/^Skin/, 'skin', 0.3, 0.2, 0.62],
];

export async function load(target, files = FILES) {
  canvas = target;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  // A cloudy morning on a beach, 256 x 128, lights everything and shows in every reflection. See models/kit.py for where it comes from.
  const shot = await fetch('models/sky.bin');
  if (!shot.ok) throw new Error('No models/sky.bin');
  const beach = new THREE.DataTexture(new Uint32Array(await shot.arrayBuffer()), 256, 128, THREE.RGBFormat, THREE.UnsignedInt5999Type, THREE.EquirectangularReflectionMapping);
  beach.magFilter = beach.minFilter = THREE.LinearFilter;
  beach.needsUpdate = true;
  skyLight = new THREE.PMREMGenerator(renderer).fromEquirectangular(beach).texture;
  beach.dispose();
  ripples = surface('water', 6).normalMap;
  ripples.repeat.set(80, 80);
  const loader = new THREE.GLTFLoader();
  await Promise.all(files.map(async f => { models[f] = (await loader.loadAsync(`models/${f}.glb`)).scene; }));
  Object.values(models).forEach(m => m.traverse(o => { if (o.isMesh) finish(o); }));
}

// Gives a mesh the fine texture its material's name asks for, at real size. A material that brings its own picture is left alone.
const made = {}, ours = new Set();
export function finish(mesh) {
  const found = (!mesh.material.map || ours.has(mesh.material)) && SURFACES.find(([names]) => names.test(mesh.material.name));
  if (!found) return;
  const [, kind, tile, bump, roughness] = found;
  unwrap(mesh, tile, kind === 'oak');
  ours.add(mesh.material);
  Object.assign(mesh.material, made[kind] ||= surface(kind, bump), { roughness });
}

// Tileable value noise, `cells` lumps across the 0..1 square.
const DICE = Float32Array.from({ length: 1024 }, (_, i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1), ease = t => t * t * (3 - 2 * t);
function noise(u, v, cells, rows = cells) {
  const x = u * cells, y = v * rows, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j);
  const p = i % cells * 37, q = (i + 1) % cells * 37, r = j % rows * 241, s = (j + 1) % rows * 241;
  return (DICE[p + r & 1023] * (1 - a) + DICE[q + r & 1023] * a) * (1 - b) + (DICE[p + s & 1023] * (1 - a) + DICE[q + s & 1023] * a) * b;
}
const lumps = (u, v, c) => 0.55 * noise(u, v, c) + 0.3 * noise(u, v, c * 2) + 0.15 * noise(u, v, c * 4);

const speck = (u, v) => DICE[Math.floor(u * 512) * 193 + Math.floor(v * 512) * 757 + (Math.floor(v * 512) >> 3) * 91 & 1023];
const WAVES = Array.from({ length: 34 }, (_, i) => { // mostly one wind, many sizes, always a whole number of waves per tile
  const size = 2 + i * 0.9, turn = (DICE[i + 1] - 0.5) * 2.4;
  return [Math.round(size * Math.cos(turn)), Math.round(size * Math.sin(turn)), DICE[i + 50] * 6.28, 0.5 / size ** 1.25];
});

// Each returns [height, brightness], both 0 to 1. Brightness multiplies the material's own colour.
const PATTERNS = {
  oak(u, v) { // u runs along the board: growth rings that wander, fine fibres, and short dark pores
    const ring = (v * 40 + lumps(u, v, 2) * 9) % 1, fibre = noise(u, v, 5, 170), pore = Math.max(0, noise(u, v, 36, 256) - 0.74) * 3;
    return [0.6 * fibre - pore, 0.86 + 0.07 * ring * ring + 0.07 * fibre - 0.16 * pore + 0.04 * lumps(u, v, 2)];
  },
  concrete(u, v) { // cloudy, sandy, with a few pinholes
    const pit = Math.max(0, noise(u, v, 110) - 0.9) * 8, sand = speck(u, v);
    return [0.4 * sand + 0.3 * noise(u, v, 170) - pit, 0.925 + 0.045 * lumps(u, v, 3) + 0.03 * sand - 0.1 * pit];
  },
  steel(u, v) { const h = noise(u, v, 90); return [h, 0.96 + 0.04 * h]; },
  fabric(u, v) { const h = Math.abs(Math.sin(u * 40 * Math.PI + Math.sin(v * 80 * Math.PI) * 0.6)); return [h * 0.8 + 0.2 * noise(u, v, 60), 0.88 + 0.08 * h + 0.04 * noise(u, v, 24)]; },
  leather(u, v) { const h = Math.min(1, 3.2 * Math.abs(noise(u, v, 44) - 0.5) + Math.abs(noise(u, v, 62) - 0.5)); return [h, 0.9 + 0.1 * h]; },
  rubber(u, v) { const h = noise(u, v, 128); return [h, 0.95 + 0.05 * h]; },
  grass(u, v) { const h = 0.6 * noise(u, v, 128, 40) + 0.4 * noise(u, v, 60, 128); return [h, 0.66 + 0.3 * h + 0.12 * lumps(u, v, 4)]; },
  stone(u, v) { const h = 0.7 * lumps(u, v, 6) + 0.3 * lumps(u, v, 40); return [h, 0.78 + 0.24 * h]; },
  hair(u, v) { const h = 0.6 * noise(u, v, 4, 64) + 0.4 * noise(u, v, 3, 24); return [h, 0.8 + 0.2 * h]; },
  skin(u, v) { const h = lumps(u, v, 40); return [h, 0.97 + 0.03 * h]; },
  water(u, v) { return [WAVES.reduce((sum, [x, y, phase, tall]) => sum + tall * Math.sin((x * u + y * v) * 6.28319 + phase), 0.5), 1]; },
};

// A colour map and a normal map, made once from a pattern.
function surface(kind, bump) {
  const n = kind === 'oak' || kind === 'concrete' ? 512 : 256, high = new Float32Array(n * n), colour = new Uint8ClampedArray(n * n * 4).fill(255), normal = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let i = 0; i < n * n; i++) {
    const [h, tone] = PATTERNS[kind](i % n / n, Math.floor(i / n) / n);
    high[i] = h;
    colour[i * 4] = colour[i * 4 + 1] = colour[i * 4 + 2] = tone * 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const at = (p, q) => high[(y + q + n) % n * n + (x + p + n) % n], dx = (at(1, 0) - at(-1, 0)) * bump, dy = (at(0, 1) - at(0, -1)) * bump;
    const k = 127 / Math.sqrt(dx * dx + dy * dy + 1), i = (y * n + x) * 4;
    normal[i] = 128 - dx * k; normal[i + 1] = 128 - dy * k; normal[i + 2] = 128 + k;
  }
  const [map, normalMap] = [colour, normal].map(data => Object.assign(new THREE.DataTexture(new Uint8Array(data.buffer), n, n), {
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true,
  }));
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap };
}

// The models carry no UVs, so lay each triangle flat along its nearest axis. The grain (u) runs along a board's longer side,
// and down everything else. Each shade of plank starts at a different spot, so the grain never runs on into the next board.
function unwrap(mesh, tile, board) {
  const g = mesh.geometry = mesh.geometry.toNonIndexed(), p = g.attributes.position.array, normal = g.attributes.normal.array, uv = new Float32Array(p.length / 3 * 2);
  const shift = (mesh.material.name.charCodeAt(mesh.material.name.length - 1) % 7) * 0.37;
  for (let i = 0; i < p.length; i += 9) {
    const e = k => p[i + 3 + k] - p[i + k], f = k => p[i + 6 + k] - p[i + k];
    const long = k => Math.max(0, e(k), f(k)) - Math.min(0, e(k), f(k));
    const face = [e(1) * f(2) - e(2) * f(1), e(2) * f(0) - e(0) * f(2), e(0) * f(1) - e(1) * f(0)], [x, y, z] = face.map(Math.abs), size = Math.hypot(x, y, z) || 1;
    const drop = x > y && x > z ? 0 : y > z ? 1 : 2;
    let s = drop ? 0 : 1, t = drop === 2 ? 1 : 2;
    if (board ? long(t) > long(s) : drop) [s, t] = [t, s];
    for (let v = 0; v < 3; v++) {
      const at = i + v * 3;
      // Square-edged boards come with rounded-off normals, which smear the light across them: use the face's own.
      if ((normal[at] * face[0] + normal[at + 1] * face[1] + normal[at + 2] * face[2]) / size < 0.8) normal.set(face.map(k => k / size), at);
      uv[(i / 3 + v) * 2] = p[at + s] / tile + shift;
      uv[(i / 3 + v) * 2 + 1] = p[at + t] / tile + shift;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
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

// A scene with sky, daylight and soft shadows. `reach` is how many metres around `focus` get shadows.
export function newScene({ top = '#9dbbd0', low = '#edf1f3', sun = [5, 8, 6], focus = [0, 0, 0], reach = 5 } = {}) {
  const scene = new THREE.Scene();
  scene.environment = skyLight;
  scene.environmentIntensity = 0.7;
  scene.environmentRotation.y = Math.atan2(sun[0], sun[2]) + Math.PI / 2; // the bright part of the sky goes behind the sun
  scene.fog = new THREE.Fog(low, 30, 420);
  const light = new THREE.DirectionalLight('#fff6ea', 2.1);
  const lower = [sun[0], sun[1] * 0.75, sun[2]]; // a morning sun stretches the shadows
  light.position.set(...lower).setLength(20).add(new THREE.Vector3(...focus));
  light.target.position.set(...focus);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.radius = Math.max(2, 18 / reach); // about 3 cm of blur either side, thin cloud over the sun
  light.shadow.normalBias = 0.012 * reach; // the wider the shadow map, the coarser it is
  light.shadow.bias = -0.001;
  Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 40 });
  scene.add(light, light.target);
  lastSun?.dispose(); // frees the last game's shadow map, or every rematch would keep one
  lastSun = light;
  scene.add(scene.userData.sky = sky(top, low, lower));
  return scene;
}

// The sky dome: a clean gradient, a hint of high cloud, and two hazy ridges, drawn last so hidden pixels cost nothing.
// bay() sets `ridge`: how far the ridges turn, 1 if they are behind the player too, and 1 to show them.
function sky(top, low, sun) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(top) }, low: { value: new THREE.Color(low) }, sun: { value: new THREE.Vector3(...sun).normalize() }, ridge: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, low, sun, ridge; varying vec3 way;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y);
      }
      float rough(vec2 p) { return 0.5 * noise(p) + 0.26 * noise(p * 2.1) + 0.14 * noise(p * 4.3) + 0.07 * noise(p * 9.1) + 0.03 * noise(p * 21.0); }
      void main() {
        vec3 d = normalize(way);
        float h = max(d.y, 0.0), s = max(dot(d, sun), 0.0);
        vec3 c = mix(low, top, pow(h, 0.55));
        c = mix(c, vec3(1.0), 0.4 * pow(s, 5.0));
        c = mix(c, vec3(0.93, 0.95, 0.96), 0.3 * smoothstep(0.45, 0.85, rough(d.xz / (h + 0.35) * vec2(0.9, 2.6))) * smoothstep(0.03, 0.4, h));
        if (ridge.z > 0.0 && d.y < 0.12) {
          float a = atan(d.x, -d.z) + ridge.x, blur = fwidth(d.y);
          a = ridge.y > 0.0 ? mod(a + 1.5708, 3.14159) - 1.5708 : mod(a + 3.14159, 6.28318) - 3.14159;
          float ends = smoothstep(1.5, 0.7, abs(a));
          float far = ends * (0.02 + 0.115 * pow(rough(vec2(a * 5.0 + 3.0, 1.5)), 1.5)), near = ends * 0.13 * (rough(vec2(a * 3.2 + 9.0, 7.5)) - 0.34);
          float spur = rough(vec2(a * 34.0 + d.y * 90.0, d.y * 70.0)) - 0.5;
          c = mix(c, mix(low, vec3(0.30, 0.40, 0.48), 0.30 + 2.2 * d.y + 0.06 * spur), smoothstep(-blur, blur, far - d.y));
          c = mix(c, mix(low, vec3(0.16, 0.25, 0.29), 0.48 + 3.0 * d.y + 0.14 * spur), smoothstep(-blur, blur, near - d.y));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (dice(gl_FragCoord.xy) - 0.5) / 255.0; // or the smooth gradient would show steps
      }`,
  }));
  dome.renderOrder = 1;
  return dome;
}

// The view behind every outdoor game: a calm sea, hazy ridges (towards -Z) and a 12 x 9 m terrace. deck: false leaves only water.
// turn spins the ridges, in radians, for cameras that look another way. around: true puts them behind too, for two players
// who face each other. firs is still accepted, but no trees are drawn.
export function bay(scene, { deck = true, sea = -1.2, turn = 0, around = false } = {}) {
  const water = new THREE.Mesh(new THREE.PlaneGeometry(480, 480), new THREE.MeshStandardMaterial({ color: '#4a7086', roughness: 0.36, normalMap: ripples, normalScale: new THREE.Vector2(0.35, 0.35) }));
  // A second, larger set of waves runs the other way, so the pattern never looks tiled.
  water.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll(
      'texture2D( normalMap, vNormalMapUv ).xyz * 2.0', '(texture2D( normalMap, vNormalMapUv ).xyz + texture2D( normalMap, vNormalMapUv.yx * -0.29 ).xyz)')
      .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale / (1.0 + 0.02 * length(vViewPosition));')) // far waves blur together, or their repeats would show
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.3;'); // a veiled sun hardly glitters
  };
  water.rotation.x = -Math.PI / 2;
  water.position.y = sea;
  water.receiveShadow = true;
  scene.add(water);
  scene.userData.sky.material.uniforms.ridge.value.set(turn, around ? 1 : 0, 1);
  if (deck) scene.add(model('bay', 'Deck'));
}

// A player. They face +Z; turn with root.rotation.y. Move head, body, left, right, footL and footR freely each frame.
export function person(side) {
  const root = model('person');
  const look = looks[side], curls = look.hair ? look.hair === 2 : side === 1;
  paint(root, 'Skin', skinOf(side)); paint(root, 'Hair', HAIRS[look.color - 1] ?? HAIR[side]); paint(root, 'Shirt', SHIRT[side]);
  const part = n => root.getObjectByName(n);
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
  const arms = [[-1, p.right], [1, p.left]].map(([k, hand]) => arm(root, side, [k * 0.15, 0.95, 0], [k * 0.6, -0.8, -0.4], hand));
  root.userData.pose = () => arms.forEach(bend => bend());
  return p;
}

// An arm from a shoulder to a hand, with an elbow that bends towards `out`. render() calls it, after the game has moved the hand.
function arm(root, side, shoulder, out, hand) {
  const upper = model('arm', 'Upper'), fore = model('arm', 'Fore'), from = new THREE.Vector3(...shoulder), pole = new THREE.Vector3(...out);
  const wrist = new THREE.Vector3(), elbow = new THREE.Vector3(), along = new THREE.Vector3();
  for (const o of [upper, fore]) { paint(o, 'Shirt', SHIRT[side]); paint(o, 'Skin', skinOf(side)); root.add(o); }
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
  const reach = new THREE.Group(), hand = paint(paint(model('person', 'HandR'), 'Skin', skinOf(side)), 'Shirt', SHIRT[side]);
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
  const dpr = Math.min(economy ? 1 : 2, devicePixelRatio), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); }
  ripples.offset.set(now * 0.02, now * 0.013);
  const each = w / cameras.length, only = [];
  scene.traverse(o => { o.userData.pose?.(); if (o.isDirectionalLight) o.castShadow = !economy; if (o.userData.only !== undefined) only.push(o); });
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

// Behind the menu: two friends waving on the dock. live holds the direction each phone points, or null
// for a wave, and front is the player on the right, where nothing covers them.
let menu;
function friend(scene, s) {
  const p = person(s);
  scene.add(p.root);
  return p;
}
export function drawMenu(now, live = [], front = 1) {
  if (!menu) {
    const scene = newScene({ reach: 4 });
    bay(scene);
    menu = { scene, people: [0, 1].map(s => friend(scene, s)), cam: camera(34, [0, 1.5, 6.2], [0, 1.05, 0]) };
  }
  menu.people.forEach((p, s) => {
    p.stand(now);
    p.root.position.set(s === front ? 2.25 : -2.25, 0, 0.4);
    p.root.rotation.y = s === front ? -0.35 : 0.35;
    const hand = s ? p.left : p.right, sway = Math.sin(now * 5 + s);
    if (live[s]) {
      const [x, y, z] = live[s];
      hand.position.set((s ? 0.34 : -0.34) - x * 0.27, 0.93 + y * 0.38, z * 0.38);
      return point(hand, live[s]);
    }
    hand.position.y += 0.62; hand.position.x += s ? 0.08 : -0.08; hand.rotation.z = sway * 0.35;
  });
  render(menu.scene, [menu.cam], now);
}
