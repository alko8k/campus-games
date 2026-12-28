import * as THREE from '../vendor/three.js';

// Zenith, horizon, sunlight and distant haze. Tint only the new scene's sky and lights.
const palettes = {
  sunset: [0x91488d, 0xffbc6d, 0xffdfaf, 0xefa582],
  hoops: [0x366aba, 0xf6d9b9, 0xffedcb, 0xcdd9fc],
  bowling: [0x100c38, 0x392472, 0xc9caff, 0x2c215b],
  boxing: [0x1e265c, 0x9d5366, 0xffebd2, 0x7c577b],
  longboat: [0x157db1, 0xcef3eb, 0xffefcb, 0xb8e1ed],
  geese: [0x42587e, 0xb2c8d5, 0xc1d7f1, 0x95abbd],
  snow: [0x357eb9, 0xf6fcff, 0xedf7ff, 0xd7eafb],
  night: [0x090e35, 0x485797, 0xb9cdff, 0x343d72],
};
const sides = [-1, 1];
const shapes = {
  box: new THREE.BoxGeometry(),
  ball: new THREE.SphereGeometry(.5, 10, 6),
  peak: new THREE.ConeGeometry(.5, 1, 7),
  lamp: new THREE.SphereGeometry(.5, 10, 6),
  strip: new THREE.BoxGeometry(),
};
const lit = new THREE.MeshLambertMaterial(), glow = new THREE.MeshBasicMaterial({ toneMapped:false });

export function decorate(scene, kind, arena) {
  const theme = kind === 'sword' ? arena || 'night' : kind === 'wall' ? 'snow' : kind === 'pong' ? 'sunset' : kind;
  if (!Object.hasOwn(palettes, theme)) return () => {};
  const [top, low, sun, haze] = palettes[theme];
  const sky = scene.children.find(o => o.geometry?.attributes.color && o.material?.side === THREE.BackSide);
  if (sky) {
    const { position, color } = sky.geometry.attributes;
    const a = new THREE.Color(low), b = new THREE.Color(top), c = new THREE.Color();
    for (let i=0; i<color.count; i++) {
      c.lerpColors(a, b, Math.sqrt(Math.min(1, Math.max(0, position.getY(i) / 115))));
      color.setXYZ(i, c.r, c.g, c.b);
    }
    color.needsUpdate = true;
  }
  const key = scene.children.find(o => o.isDirectionalLight);
  if (key) key.color.setHex(sun);
  const dim = ['night','boxing','bowling'].includes(theme);
  if (dim) {
    const fill = scene.children.find(o => o.isHemisphereLight);
    if (fill) fill.color.setHex(0xabbcff);
    scene.environmentIntensity = .26;
  }
  scene.fog = new THREE.Fog(haze, dim ? 9 : 15, dim ? 52 : theme === 'geese' ? 67 : 155);

  // Batch details by shape. Only animated batches upload transforms each frame.
  const groups = new Map(), pose = new THREE.Object3D();
  function add(shape, color, x, y, z, w, h, d, twist=0, animate) {
    const key = shape + (animate ? '-moving' : '');
    if (!groups.has(key)) groups.set(key, { shape, parts:[] });
    groups.get(key).parts.push({ color, x,y,z,w,h,d,twist,animate });
  }
  const box = (...args) => add('box', ...args);
  const ball = (...args) => add('ball', ...args);
  const peak = (...args) => add('peak', ...args);
  const strip = (...args) => add('strip', ...args);
  const lamp = (color,x,y,z,d) => add('lamp',color,x,y,z,d,d,d);
  const wrap = (t, span) => ((t % span) + span) % span;

  function beach(z) {
    const dir = Math.sign(z);
    lamp(0xfff4bd, dir*5, 2.85, z*2, 2.2);
    for (const side of sides) {
      const x = side*5.9;
      ball(0xffcc7c, x,-1.16,z, 7.4,1.6,4.3);
      box(0x75483d, x,.62,z, .085,2.4,.085);
      peak(side<0 ? 0xe24f48 : 0x20bfb7, x,1.9,z, 3.15,.75,3.15);
      peak(0xffebb7, x,1.98,z, 2.45,.63,2.45);
      peak(side<0 ? 0xe24f48 : 0x20bfb7, x,2.13,z, 1.3,.41,1.3);
      const tx = x + side*1.45;
      box(0x78412a, tx,1.32,z+dir*.7, .24,3.9,.23, side*.14);
      for (let k=0; k<7; k++) {
        const a = k*2.4;
        ball(k%2 ? 0x197665 : 0x469752,tx-side*.26+Math.cos(a)*.73,3.12+Math.sin(k)*.22,
          z+dir*.7+Math.sin(a)*.7, 1.24,.36,1.18,Math.cos(a)*-.38);
      }
    }
  }

  if (theme === 'sunset') {
    beach(-9);
    if (kind === 'sword') beach(9);
  }
  if (theme === 'night') {
    for (const dir of sides) {
      lamp(0xfff6cf, dir*10.4,2.4,dir*25,2.3);
      for (let i=0; i<50; i++) lamp(0xc8defd, Math.sin(i*13)*19, 3+i*7%13, dir*(25+i%5), .04+i%3*.025);
      // Low wharf lights on the opposite shore, visible from either end.
      for (let i=-10; i<=10; i++) {
        const x = i*1.81, z = dir*22, h = .78+.5*Math.cos(i*3.8);
        box(0x212a54,x,h*.5-1,z,1.9,h+1,1.7);
        for (const dx of sides) lamp(i%3 ? 0xffcf81 : 0xc2def4,x+dx*.33,h-.83,z-dir*.87,.16);
      }
      for (let i=0; i<6; i++) {
        const x = dir*(2.55 + .09*i), z = (i-2.5)*2.55;
        box(0x4d3a31,x,-.1,z,.16,2.6,.16);
        box(0x382b34,x,1.1,z,.37,.12,.37);
        strip(0xffd88a,x,1.39,z,.25,.48,.25);
        peak(0x302f40,x,1.76,z,.59,.29,.59);
        for (let j=0; j<3; j++) strip(0xe6a455,x-.2*dir,-1.18,z+j*.19,.24-j*.05,.012,.065);
      }
    }
  }
  if (theme === 'snow') {
    for (const dir of kind === 'sword' ? sides : [-1]) {
      for (let i=-4; i<=4; i++) {
        const h = (kind==='sword' ? 5 : 12) + Math.abs((i+5)*17%9), x=i*9, z=dir*(30+6*Math.cos(i));
        peak(i%2 ? 0x7997bf : 0x5f7fa7,x,h/2-2,z,23,h,19);
        peak(0xe8fcff,x,h*.79-1.9,z,9.85,h*.42,8.1);
      }
      for (const side of sides) for (let i=0; i<5; i++) {
        const x = (i*2.1+5)*side, z = dir*(8+i%3*3);
        ball(0xe0f1ff,x,-.78,z,6.3,2,5.5);
        for (let k=0; k<3; k++) {
          const w = 2.6-k*.5, y=1+k*.94+i%2*.3;
          peak(0x21666b,x,y,z,w,2,w);
          peak(0xecfaff,x,y+.24,z,w*.84,1.68,w*.84);
        }
      }
    }
  }
  if (kind === 'hoops') {
    // Rooftop parapet, water towers and two staggered rows of city windows.
    box(0x646d85,0,.24,-4.4,12,.48,.24);
    box(0xe8dfcc,0,.51,-4.4,12,.07,.31);
    for (let i=0; i<18; i++) {
      const x=(i%9-4)*3.8 + (i>8 ? 1.7 : 0), z=i>8 ? -24 : -15;
      const h=(i*17%11)*.82-1.5+(i>8 ? 2.5 : 0);
      box([0x49688d,0x8998a9,0x637b9b][i%3],x,h-9,z,3.4,18,3.8);
      box(0xaab6c6,x,h,z,3.5,.2,3.9);
      if (i%3===0) {
        box(0x425978,x,h+.7,z,1.45,1.5,1.45);
        peak(0x973e3e,x,h+1.8,z,2.35,.9,2.35);
      }
      for (let a=-1; a<=1; a++) for (let k=0; k<7; k++) {
        box((i+a+k*7)%4 ? 0x394d6c : 0xffce83,x+a*.95,h-.7-k*1.21,z+1.92,.56,.72,.06);
      }
    }
  }
  if (kind === 'bowling') {
    box(0x251e41,0,1.9,-7.8,17,6,.24);
    box(0x38204a,0,-.35,-2,15,.48,13);
    for (const s of sides) {
      const neon = s===1 ? 0x40eff9 : 0xff749f;
      for (let i=0; i<4; i++) {
        strip(i%2 ? 0xb596ff : neon,s*(2.6+i*1.56),1.23,-7.62,.105,6.3,.13,-s*.51);
        strip(neon,s*(2.45+i*1.35),-.095,-2,.054,.025,13);
      }
      strip(neon,s*1.24,.06,-2,.044,.036,8);
      for (let j=0; j<4; j++) {
        strip(neon,s*3.57,1.55,-j*2,.086,3.2,.09);
        strip(0xffe9f1,s*3.57,3.12,-j*2,.53,.14,.45);
      }
    }
  }
  if (kind === 'geese') {
    // The path scrolls beneath the players. Keep the quad on the horizon.
    for (const s of sides) {
      const x=s*10;
      box(0x9e513d,x,3.6,-39,14,7.3,6);
      box(0xe3ccac,x,7.3,-39,14.4,.55,6.4);
      for (let i=0; i<7; i++) {
        for (let k=0; k<3; k++) box((i+k)%4 ? 0x324456 : 0xf4cc78,x-6+i*2,1.35+2.16*k,-35.9,1.15,1.48,.2);
      }
    }
    box(0xac785e,0,5,-41,6.3,10,6);
    box(0x453d3c,0,1.52,-37.85,3.3,3.1,.25);
    ball(0x453d3c,0,3,-37.86,3.3,3.3,.3);
    box(0xe4e0d2,0,1.48,-37.65,.13,3,.15);
    box(0xe4e0d2,0,3,-37.65,3.3,.13,.15);
    peak(0x225969,0,12,-41,9,4.5,9);
    ball(0xf9e8bb,0,7.9,-37.9,2.7,2.7,.3);
    box(0x2e4150,.25,8,-37.68,.12,1,.1,-.59);
    box(0x2e4150,-.33,7.94,-37.68,.79,.14,.1);
  }
  if (kind === 'longboat') {
    const x=-21.6, z=-21;
    ball(0x416666,x,-.77,z,8,3.6,5);
    for (let i=0; i<5; i++) box(i%2 ? 0xed5146 : 0xfdf4db,x,1.3+i*.82,z,1.9-i*.16,.85,1.9-i*.16);
    box(0x213951,x,5.13,z,2.1,.23,2.1);
    strip(0xffdd88,x,5.7,z,1.1,1.04,1.1);
    peak(0x96362e,x,6.64,z,2.34,1,2.34);
  }
  if (kind === 'boxing') {
    for (const s of sides) {
      box(0x20223b,s*6,1.3,0,.32,4.8,13);
      for (let i=-3; i<=3; i++) {
        strip(i%2 ? 0x9679fb : 0xbaddff,s*5.8,3.51,i*1.8,.08,.17,1.6);
        for (let j=0; j<3; j++) lamp(0xffefbe,s*5.6,3.1,i*1.8+(j-1)*.36,.22);
      }
    }
  }

  // Spectators face the action from the far side of the ropes or floating grandstand.
  function crowd(x,y,z,side,i) {
    const skin=[0xe8b688,0x985941,0xfece9c][i%3], shirt=[0x188e92,0xe88664,0x9e7bc6,0xfac850][i%4];
    const hop = (o,t,r) => { o.position.y += .02*Math.sin(i + t*3) + r*(.14+.14*Math.sin(i+t*18)); };
    ball(shirt,x,y+.56,z,.49,.66,.49,0,hop);
    ball(0x243453,x,y+.28,z,.44,.31,.43,0,hop);
    ball(skin,x,y+.97,z,.47,.51,.47,0,hop);
    ball(0x392936,x,y+1.13,z,.49,.26,.49,0,hop);
    for (const d of sides) {
      ball(0x392936,x+(side ? -.05*side : d*.112),y+.105,z+(side ? d*.112 : .05),.16,.25,.16,0,hop);
      ball(0x322334,x+(side ? -.22*side : d*.081),y+.99,z+(side ? d*.081 : .22),.049,.055,.049,0,hop);
      ball(skin,x+(side ? -.16*side : d*.3),y+.56,z+(side ? d*.3 : .16),.16,.22,.16,0,(o,t,r)=>{
        hop(o,t,r);
        o.position.y += r*(.53+.08*Math.sin(i+t*11));
      });
    }
  }
  if (kind === 'boxing') for (const s of sides) {
    for (let row=0; row<2; row++) {
      box(0x384364,s*(4.1+row*.82),.4+row*.35,0,.85,1+row*.7,9);
      for (let i=0; i<12; i++) crowd(s*(4.1+row*.82),.9+row*.7,i*.72-4,s,i+row*3);
    }
  }
  if (kind === 'longboat') {
    box(0x81442a,0,.24,-13,8,.56,2);
    box(0xe4ae71,0,.5,-13,8.15,.13,2.06);
    for (let i=-3; i<=3; i++) {
      box(0x704527,i*1.16,.32,-11.94,.16,.81,.17);
      box(0xfdf7d6,i*1.16,.73,-11.94,.17,.1,.18);
    }
    for (let i=0;i<10;i++) crowd(i*.74-3.33,.5,-13,0,i);
  }

  if (theme === 'geese' || theme === 'snow') {
    const rain = theme === 'geese', span = rain ? 8 : 20;
    for (let i=0; i<145; i++) {
      const x = Math.sin(i*8.6)*11, y = i*.742%span, z = (kind==='sword' && i%2 ? 1 : -1)*(1+i*.843%16);
      const d = rain ? .016 : .057;
      add('strip',rain ? 0xb9d3df : 0xf8ffff,x,y,z,d,rain ? .33 : d,d,rain ? .13 : .65,(o,t)=>{
        o.position.y = wrap(y-t*(rain ? 10 : .95),span);
        o.position.x += rain ? .15*(y-o.position.y) : Math.sin(i+t*.9)*.69;
      });
    }
  }
  if (theme==='geese' || theme==='sunset') {
    for (let i=0;i<18;i++) {
      ball(i%2 ? 0x9e5530 : 0xc89a38,0,0,-2-i%10,.19,.055,.1,0,(o,t)=>{
        o.position.x = wrap(i*2.31+t*2.4,18)-9;
        o.position.y = .29+wrap(i*.782-.41*t,4)+.23*Math.sin(i+t*4);
        o.rotation.z = t*4+i;
      });
    }
  }
  if (['sunset','longboat','hoops'].includes(theme)) {
    for (let i=0;i<5;i++) for (const s of sides) {
      ball(0x243049,0,0,-18-i,.74,.092,.23,0,(o,t)=>{
        const flap = .25+.42*Math.sin(i+t*6);
        o.position.x = wrap(t*2.3,48)-24-i*1.1+s*Math.cos(flap)*.33;
        o.position.y = (kind==='hoops'?6:2.7)+i*.22+Math.sin(flap)*.34+.18*Math.sin(t+i);
        o.rotation.z = flap*s;
      });
    }
  }

  const movers = [];
  for (const {shape, parts} of groups.values()) {
    const mesh = new THREE.InstancedMesh(shapes[shape], shape==='lamp' || shape==='strip' ? glow : lit, parts.length);
    const update = (t,r) => {
      for (let i=0; i<parts.length; i++) {
        const p = parts[i];
        pose.position.set(p.x,p.y,p.z);
        pose.scale.set(p.w,p.h,p.d);
        pose.rotation.set(0,0,p.twist);
        p.animate?.(pose,t,r);
        pose.updateMatrix();
        mesh.setMatrixAt(i,pose.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    if (parts[0].animate) {
      movers.push(update);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    parts.forEach((p,i)=>mesh.setColorAt(i,new THREE.Color(p.color)));
    update(0,0);
    scene.add(mesh);
  }
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let lastCheer = -10, ready = false;
  return (now, reacting) => {
    if (!ready) {
      ready = true;
      // Bay creates a fresh water material after the scene is decorated.
      const sea = { night:0x132251, sunset:0xb16366, snow:0x7eaac7 }[theme];
      if (sea) for (const o of scene.children) {
        if (o.geometry?.type === 'PlaneGeometry' && o.material?.normalMap) {
          o.material.color.setHex(sea);
          o.material.roughness = .48;
        }
      }
    }
    if (still?.matches) return;
    if (reacting) lastCheer = now;
    for (const move of movers) move(now, Math.max(0,1-(now-lastCheer)/.85));
  };
}
