// Extra pieces worn over a person's model: hat, bag, glasses and pin. Sizes are in metres, on someone standing with their feet at 0.
import * as T from '../vendor/three.js';
const INK = '#1b1f23', WHITE = '#eceeee', GOLD = '#b8924a';
const paints = new Map(), shapes = {};
const shape = (name, make) => (shapes[name] ||= make());
const turned = points => new T.LatheGeometry(points.map(p => new T.Vector2(...p)), 48);
const crown = () => turned([[0.106, 0], [0.108, 0.03], [0.1, 0.07], [0.078, 0.1], [0.045, 0.118], [0.012, 0.124], [0.012, 0.128], [0, 0.13]]);
// The peak of a cap: a bent half disc.
function peak() {
  const g = new T.CircleGeometry(1, 32, 0, Math.PI).rotateX(Math.PI / 2).scale(0.088, 1, 0.085), at = g.attributes.position;
  for (let i = 0; i < at.count; i++) at.setY(i, -3.2 * at.getX(i) ** 2 - 0.15 * at.getZ(i));
  g.computeVertexNormals();
  return g;
}
const pack = () => new T.ExtrudeGeometry(new T.Shape().absarc(0.1, 0.34, 0.05, 0, Math.PI / 2).absarc(-0.1, 0.34, 0.05, Math.PI / 2, Math.PI).absarc(-0.11, 0.04, 0.04, Math.PI, 1.5 * Math.PI).absarc(0.11, 0.04, 0.04, 1.5 * Math.PI, 2 * Math.PI), { depth: 0.1, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 4 });
const strap = side => new T.TubeGeometry(new T.CatmullRomCurve3([[0.09, 1.43, -0.13], [0.1, 1.49, -0.03], [0.105, 1.42, 0.09], [0.115, 1.28, 0.13], [0.165, 1.1, 0.04], [0.14, 1.04, -0.13]].map(([x, y, z]) => new T.Vector3(x * side, y, z))), 32, 0.014, 6);

export function clothes(p, look, team) {
  function piece(parent, color, geometry, at = [0, 0, 0], turn = [0, 0, 0], metalness = 0) {
    if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({ color, roughness: metalness ? 0.3 : 0.85, metalness, side: T.DoubleSide }));
    const mesh = new T.Mesh(geometry, paints.get(color));
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  if (look.hat) {
    const head = new T.Group();
    head.position.set(0, 1.657, 0.044);
    head.rotation.x = -0.1;
    p.worn('head').add(head);
    if (look.hat === 3) piece(head, GOLD, shape('band', () => turned([[0.103, 0], [0.106, 0], [0.107, 0.022], [0.104, 0.022], [0.103, 0]])), [0, 0.005, 0], [0, 0, 0], 1).scale.z = 1.16;
    else {
      const goose = look.hat === 2;
      piece(head, goose ? WHITE : team, shape('crown', crown)).scale.z = 1.16;
      piece(head, goose ? '#c98a3a' : team, shape('peak', peak), [0, 0.01, 0.108]);
      if (goose) for (const s of [-1, 1]) piece(head, INK, shape('bead', () => new T.SphereGeometry(0.008, 12, 8)), [s * 0.05, 0.055, 0.108]);
    }
  }
  if (look.glasses) {
    const head = p.worn('head');
    for (const s of [-1, 1]) {
      piece(head, INK, shape('rim', () => new T.TorusGeometry(0.022, 0.0016, 8, 32)), [s * 0.032, 1.626, 0.155], [0, s * 0.12, 0]);
      piece(head, INK, shape('arm', () => new T.CylinderGeometry(0.0013, 0.0013, 0.1, 6).rotateX(Math.PI / 2)), [s * 0.068, 1.63, 0.098], [0, s * -0.24, 0]);
    }
    piece(head, INK, shape('bridge', () => new T.CylinderGeometry(0.0014, 0.0014, 0.02, 6).rotateZ(Math.PI / 2)), [0, 1.63, 0.157]);
  }
  if (look.bag) {
    const back = p.worn('spine_03');
    piece(back, INK, shape('pack', pack), [0, 1.04, -0.27]);
    piece(back, team, shape('pocket', () => pack().scale(0.72, 0.42, 0.4)), [0, 1.08, -0.3]);
    for (const s of [-1, 1]) piece(back, INK, shape(`strap${s}`, () => strap(s)));
  }
  if (look.pin) piece(p.worn('spine_03'), GOLD, shape('star', () => {
    const star = new T.Shape(Array.from({ length: 10 }, (_, i) => new T.Vector2(Math.sin(i * Math.PI / 5), Math.cos(i * Math.PI / 5)).multiplyScalar(i % 2 ? 0.006 : 0.014)));
    return new T.ExtrudeGeometry(star, { depth: 0.003, bevelEnabled: false });
  }), [0.075, 1.34, 0.135], [-0.15, 0.25, 0], 1);
}
