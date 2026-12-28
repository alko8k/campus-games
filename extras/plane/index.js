import { THREE } from '../../world.js';
import { stage, group, prop } from '../stage.js';
import { rules, gate } from './rules.js';
export const TITLE = 'Paper Plane';
export const HOW = 'Flick to launch and tilt to steer through campus hoops. Aim for the centre.';
export const create = table => stage(table,rules,build,{deck:false,from:[0,2.2,5.55],to:[0,2.2,0],top:'#469ae7',low:'#ffdcab'});

// Two swept wings and a valley fold, tapering to the same nose.
const sheet=new THREE.BufferGeometry();
sheet.setAttribute('position',new THREE.Float32BufferAttribute([
  0,0,-0.55, -0.52,0.14,0.3, -0.045,0,0.2,
  0,0,-0.55, -0.045,0,0.2, 0,-0.18,0.28,
  0,0,-0.55, 0,-0.18,0.28, 0.045,0,0.2,
  0,0,-0.55, 0.045,0,0.2, 0.52,0.14,0.3,
],3));
sheet.computeVertexNormals();
const paper=new THREE.MeshStandardMaterial({color:'#fff9ea',side:THREE.DoubleSide});
function build(root,color) {
  const plane=group(root);
  plane.add(new THREE.Mesh(sheet,paper));
  prop(plane,'box',color,[0,-0.06,0.05],[0.034,0.052,0.55]);
  const hoops=[0,1,2].map(()=>prop(root,'ring',color,[0,0,0],[0.52,0.52,0.52]));
  const buildings=Array.from({length:12},(_,i)=>{
    const g=group(root,(i%2?1:-1)*3.4,0,0);
    const h=1.5+0.68*(i%4);
    prop(g,'box',i%3?'#b67158':'#b9d4e2',[0,h/2-1,0],[2.4,h,3.6]);
    prop(g,'box','#fff3da',[0,h-1,0],[2.52,0.18,3.7]);
    for(const y of [0.62,1.32]) prop(g,'box','#23425e',[i%2?-1.21:1.21,h-1-y,0],[0.04,0.33,2.8]);
    return g;
  });
  return (p,t,[x,y])=>{
    const run=p.launch===null?0:t-p.launch;
    const left=p.launch===null?2.25:p.next-t;
    buildings.forEach((g,i)=>g.position.z=(Math.floor(i/2)*5+run*5)%30-26);
    hoops.forEach((ring,i)=>{
      const [a,b]=gate(p.n+i);
      ring.position.set(a*1.32,2.2+b*1.32,-5*(left+i*Math.max(1.05,2-0.045*p.n)));
    });
    plane.position.set(p.x*1.32,2.2+p.y*1.32,0);
    plane.rotation.set(-0.52+0.28*y,0,-0.54*x);
    return p.launch===null?'Flick to launch':'Fly through • streak '+p.streak;
  };
}
