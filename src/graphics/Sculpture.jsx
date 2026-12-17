import * as T from 'three';
import ThreeViewport from './ThreeViewport';
import SpatialFallback from '../app/Spatial';

const tau=2*Math.PI;
const clamp=T.MathUtils.clamp;
const mix=T.MathUtils.lerp;

function glow(color){
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{tint:{value:new T.Color(color)},strength:{value:1}},
  vertexShader:`varying vec2 vUv;
   void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 vUv; uniform vec3 tint; uniform float strength;
   void main(){float r=length(vUv-.5)*2.;float a=exp(-r*r*9.)*(1.-smoothstep(.45,1.,r));
   gl_FragColor=vec4(tint,a*strength);}`,
 });
}

function buildSculpture(){
 const scene=new T.Scene();
 const camera=new T.PerspectiveCamera(35,1,.1,65);
 const rig=new T.Group(), fan=new T.Group(), optical=new T.Group();
 rig.add(optical,fan);
 scene.add(rig);
 scene.add(new T.HemisphereLight(0xe5f7ff,0x332a42,2.1));
 const key=new T.DirectionalLight(0xffddbb,3);
 key.position.set(-3,4,7);
 const rim=new T.DirectionalLight(0x91b8ff,2.4);
 rim.position.set(3,-2,-4);
 scene.add(key,rim);

 const amber=new T.MeshPhysicalMaterial({color:0xffc185,roughness:.31,metalness:.27,clearcoat:.64,emissive:0xff8754,emissiveIntensity:.42});
 const pearl=new T.MeshPhysicalMaterial({color:0xb6c8c1,roughness:.44,metalness:.23,clearcoat:.5,emissive:0x4d8494,emissiveIntensity:.28});
 const core=new T.Mesh(new T.IcosahedronGeometry(.135,2),amber);
 const flare=new T.Mesh(new T.PlaneGeometry(1.52,1.52),glow(0xff9354));
 rig.add(core,flare);

 const filament=new T.MeshStandardMaterial({color:0x639696,roughness:.34,metalness:.48,emissive:0x214951});
 const backbone=new T.MeshStandardMaterial({color:0xd6a36f,roughness:.39,metalness:.42,emissive:0x834c2b,emissiveIntensity:.22});
 const beadGeometry=new T.SphereGeometry(1,14,10);
 const nodes=[],connections=[],runners=[];
 const coils=Array.from({length:6},(_,arm)=>{
  const curve=new T.CatmullRomCurve3(Array.from({length:9},(_,i)=>{
   const t=i/8, a=arm*tau/6+t*2.9;
   return new T.Vector3(Math.cos(a)*t*2.26,Math.sin(a)*t*2.15,Math.sin(t*Math.PI)*1.85+Math.cos(arm*1.6)*t*1.16-.48*t);
  }));
  const strand=new T.Mesh(new T.TubeGeometry(curve,36,.017,6,false),backbone);
  fan.add(strand);
  const filaments=[-1,1].map(side=>{
   const fiber=new T.CatmullRomCurve3(Array.from({length:19},(_,i)=>{
    const t=i/18, knot=curve.getPoint(t), twist=t*tau*2+arm;
    knot.x+=Math.cos(twist)*t*.10*side;
    knot.z+=Math.sin(twist)*t*.16*side;
    return knot;
   }));
   const mesh=new T.Mesh(new T.TubeGeometry(fiber,36,.006,5,false),filament);
   fan.add(mesh);
   return mesh;
  });
  const points=Array.from({length:9},(_,i)=>{
   const t=(i+1)/9, position=curve.getPoint(t);
   const bead=new T.Mesh(beadGeometry,i%3===1?amber:pearl);
   bead.position.copy(position);
   fan.add(bead);
   nodes.push({bead,t,radius:i%3===1?.075:.041});
   return position;
  });
  const pulse=new T.Mesh(beadGeometry,amber);
  pulse.scale.setScalar(.049);
  fan.add(pulse);
  runners.push({pulse,curve});
  return {strand,points,filaments};
 });
 for(let i=0;i<coils.length;i++){
  for(let j=2;j<9;j+=2){
   const from=coils[i].points[j],to=coils[(i+1)%coils.length].points[j-1];
   const mid=from.clone().lerp(to,.5);
   mid.z-=.34;
   const line=new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(from,mid,to),12,.009,5,false),filament);
   fan.add(line);
   connections.push({line,threshold:.9+j*.095});
  }
 }
 const orbitMaterial=new T.MeshBasicMaterial({color:0x82949c,transparent:true,opacity:.36,depthWrite:false});
 const rings=[];
 for(const [radius,angle] of [[1.2,.1],[2.05,.44],[2.8,.70],[3.01,-.28]]){
  const ring=new T.Mesh(new T.TorusGeometry(radius,.006,5,128),orbitMaterial);
  ring.rotation.set(angle,-.2,angle*.8);
  optical.add(ring);
  rings.push(ring);
 }
 const grit=new T.BufferGeometry();
 const positions=[];
 for(let i=0;i<340;i++){
  const a=i*2.399963;
  const f=((i*37)%337)/337;
  const h=Math.sin(i*8.24);
  positions.push(Math.cos(a)*f*4.8,Math.sin(a)*f*3.45,h*2.5-1.6);
 }
 grit.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 scene.add(new T.Points(grit,new T.PointsMaterial({color:0x849f9a,size:.018,transparent:true,opacity:.47,depthWrite:false})));

 let revealed=0, sweep=.32;
 return {scene,camera,resize(width,height){camera.aspect=width/height;camera.updateProjectionMatrix();},
  draw({stage},{dt,now,width,height,pointer,dark,reduced}){
   const amount=reduced?1:1-Math.exp(-dt*4);
   revealed=mix(revealed,stage,amount);
   if(Math.abs(revealed-stage)<.002)revealed=stage;
   if(!reduced&&stage>0)sweep+=dt*.21;
   const narrow=width<=700;
   const distance=(narrow?17.1:11.9)-revealed*(narrow?.52:.78);
   camera.position.z=mix(camera.position.z||distance,distance,amount);
   camera.position.x=mix(camera.position.x,(reduced||!pointer.active?0:pointer.x)*.4,amount);
   camera.position.y=mix(camera.position.y,(reduced||!pointer.active?0:pointer.y)*.25,amount);
   camera.lookAt(0,0,0);
   camera.clearViewOffset();
   camera.setViewOffset(width,height,-width*(narrow?.025:.218),height*(narrow?-.187:.007),width,height);
   fan.rotation.y=sweep;
   fan.rotation.z=-.21;
   fan.scale.setScalar(Math.min(1,.29+.49*revealed));
   optical.rotation.y=-.34;
   optical.rotation.z=.31;
   orbitMaterial.color.set(dark?0x8cabcb:0x69658e);
   orbitMaterial.opacity=dark?.39:.34;
   filament.color.set(dark?0x85bccc:0x3b718b);
   pearl.color.set(dark?0xb9ebe6:0x529995);
   flare.material.uniforms.strength.value=dark?.82:.49;
   flare.quaternion.copy(camera.quaternion);
   rings.forEach((ring,i)=>{ring.visible=i<2||revealed>.45;});
   for(const {bead,t,radius} of nodes){
    const size=radius*clamp((revealed-t*.87)*3.3,0,1);
    bead.visible=size>.001;
    bead.scale.setScalar(size);
   }
   for(const {strand,filaments} of coils){
    strand.visible=revealed>.02;
    strand.geometry.setDrawRange(0,Math.floor(clamp(revealed,0,1)*36)*36);
    filaments.forEach(mesh=>{mesh.visible=revealed>1.05;});
   }
   for(const {line,threshold} of connections)line.visible=revealed>threshold;
   runners.forEach(({pulse,curve},i)=>{
    pulse.visible=revealed>.96;
    pulse.position.copy(curve.getPoint((reduced?.64:(now*.32+i*.17)%1)));
   });
   return stage>0||revealed!==stage||pointer.active;
  }};
}

export default function Sculpture({stage,onPresented}){
 return <ThreeViewport className="origin-webgl" label="Conceptual neural sculpture" build={buildSculpture}
  inputs={{stage}} onPresented={onPresented} unavailable={<SpatialFallback stage={stage}/>}/>;
}
