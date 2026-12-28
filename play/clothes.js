// Extra pieces worn over a person's model: outfit, hat, bag, glasses and pin.
import * as T from '../vendor/three.js';
const sphere = new T.SphereGeometry(1, 16, 12), block = new T.BoxGeometry();
const rim = new T.TorusGeometry(0.077, 0.009, 8, 28);
const paints = new Map();
export function clothes(p, look, team) {
  const ink = '#1d2740', white = '#fff9eb';
  function piece(parent, color, at, size, shape = sphere) {
    if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({color, roughness:0.65}));
    const mesh = new T.Mesh(shape, paints.get(color));
    mesh.position.set(...at);
    mesh.scale.set(...size);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const { head, body } = p;
  if (look.outfit === 1) {
    piece(body,team,[0,.54,-.11],[.24,.15,.17]);
    piece(body,team,[0,.13,.18],[.14,.07,.035]);
    for (const s of [-1,1]) piece(body,white,[s*.05,.46,.15],[.012,.18,.012],block).rotation.x = -.32;
  } else if (look.outfit === 2) {
    piece(body,ink,[0,.26,.018],[.23,.31,.192]);
    for (const s of [-1,1]) piece(body,white,[s*.19,.39,0],[.085,.115,.12]);
    for (let i=0;i<4;i++) piece(body,team,[0,.125+.08*i,.21],[.016,.016,.012]);
  } else if (look.outfit === 3) {
    for (const s of [-1,1]) piece(body,ink,[s*.112,.28,.164],[.03,.32,.025],block);
    piece(body,white,[0,.31,.195],[.05,.135,.014],block);
  }
  if (look.bag) {
    piece(body,ink,[0,.27,-.22],[.23,.288,.128]);
    piece(body,team,[0,.21,-.32],[.19,.115,.05]);
    for(const s of [-1,1]) piece(body,ink,[s*.136,.43,.077],[.034,.19,.061]);
  }
  if (look.glasses) {
    for (const s of [-1,1]) piece(head,ink,[s*.097,.285,.28],[1,1,1],rim);
    piece(head,ink,[0,.285,.295],[.046,.014,.012],block);
  }
  if (look.pin) {
    for (let i=0;i<5;i++) {
      const a = i * 2 * Math.PI / 5;
      piece(body, '#ffbf24', [.092 + Math.sin(a)*.021,.37 + Math.cos(a)*.021,.21], [.012,.032,.011],block).rotation.z = -a;
    }
  }
  if (look.hat === 3) {
    piece(head,'#ffbf24',[0,.57,0],[.31,.065,.3]);
    for (let i=0;i<8;i++) {
      const a = Math.PI * i / 4;
      piece(head,'#ffbf24',[.24*Math.cos(a),.63,.24*Math.sin(a)],[.052,.105,.052]);
    }
  } else if (look.hat) {
    const goose = look.hat === 2;
    piece(head,goose ? white : team,[0,.514,0],[.342,.19,.332]);
    piece(head,goose ? '#ff9527' : team,[0,.476,.294],[.237,.033,.175]);
    if (goose) for (const s of [-1,1]) piece(head,ink,[s*.089,.56,.32],[.022,.03,.016]);
  }
}
