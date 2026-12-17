import {useState} from 'react';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import ThreeViewport from './ThreeViewport';

const side=7, tile=.92;
const cardinal=[[0,-1],[1,0],[0,1],[-1,0]];
const key=([r,c])=>r*side+c;
const point=([r,c],height=0)=>new T.Vector3((c-3)*tile,height,(r-3)*tile);
const position=id=>[Math.floor(id/side),id%side];

function buildWorld(){
 const scene=new T.Scene();
 const camera=new T.OrthographicCamera(-6,6,6,-6,.1,60);
 const daylight=new T.HemisphereLight(0xf4f2df,0x586b73,2.4);
 const sun=new T.DirectionalLight(0xffe0a6,2.5);
 sun.position.set(-6,10,4);
 const blue=new T.DirectionalLight(0x95cde4,1.15);
 blue.position.set(5,5,-6);
 scene.add(daylight,sun,blue);
 const material=(color,metalness=0,roughness=.63)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const soil=material(0x55544b), bevel=material(0x525c51), trim=material(0xa39361,.5,.34);
 const tileMat=material(0xffffff);
 const tileGeometry=new RoundedBoxGeometry(.90,.19,.90,2,.055);
 const tiles=new T.InstancedMesh(tileGeometry,tileMat,side*side);
 const stub=new T.Object3D();
 for(let i=0;i<side*side;i++){
  stub.position.copy(point(position(i),-.065));
  stub.updateMatrix();
  tiles.setMatrixAt(i,stub.matrix);
 }
 scene.add(tiles);

 function box(shape,surface,x,y,z,parent=scene){
  const mesh=new T.Mesh(shape,surface);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
 }
 box(new RoundedBoxGeometry(6.78,.50,6.78,3,.16),soil,0,-.38,0);
 box(new RoundedBoxGeometry(6.49,.15,6.49,2,.06),trim,0,-.36,0);
 box(new RoundedBoxGeometry(6.64,.20,6.64,2,.08),bevel,0,-.16,0);
 const patch=new T.ShaderMaterial({transparent:true,depthWrite:false,
  vertexShader:`varying vec2 coords; void main(){coords=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 coords;
   void main(){float d=length((coords-.5)*2.);gl_FragColor=vec4(.05,.08,.12,exp(-d*d*5.)*(1.-smoothstep(.55,1.,d))*.49);}`});
 const floorShadow=new T.Mesh(new T.PlaneGeometry(12,12),patch);
 floorShadow.rotation.x=-Math.PI/2;
 floorShadow.position.set(.35,-.636,.38);
 scene.add(floorShadow);

 const stone=material(0x718b88,.15,.48), stoneTop=material(0xb1bfab,.12,.5);
 const stepGeometry=new RoundedBoxGeometry(.72,.62,.72,3,.105);
 const topGeometry=new RoundedBoxGeometry(.57,.13,.57,2,.045);
 const barrier=[];
 for(let i=0;i<3;i++){
  const wall=new T.Group();
  box(stepGeometry,stone,0,.32,0,wall);
  box(topGeometry,stoneTop,0,.64,0,wall);
  scene.add(wall);
  barrier.push(wall);
 }
 const resourceMaterial=new T.MeshPhysicalMaterial({
  color:0xffcf62,emissive:0xe59b13,emissiveIntensity:.47,metalness:.22,roughness:.26,
  clearcoat:.6,clearcoatRoughness:.3,
 });
 const mineral=new T.OctahedronGeometry(.25);
 const deposit=new T.CylinderGeometry(.22,.30,.065,8);
 const resources=Array.from({length:6},()=>{
  const group=new T.Group();
  box(deposit,trim,0,.067,0,group);
  const crystal=box(mineral,resourceMaterial,0,.35,0,group);
  crystal.scale.y=1.38;
  scene.add(group);
  return {group,crystal};
 });
 const rover=new T.Group();
 const porcelain=material(0xece9d1,.29,.3), graphite=material(0x263744,.48,.29);
 const eye=new T.MeshStandardMaterial({color:0x94ffe1,emissive:0x58dcbb,emissiveIntensity:1.2,roughness:.21});
 const agentShadow=new T.Mesh(new T.PlaneGeometry(.92,.78),patch);
 agentShadow.rotation.x=-Math.PI/2;
 agentShadow.position.y=.043;
 rover.add(agentShadow);
 box(new RoundedBoxGeometry(.56,.27,.52,3,.12),graphite,0,.24,0,rover);
 box(new RoundedBoxGeometry(.5,.29,.46,3,.131),porcelain,0,.38,0,rover);
 box(new RoundedBoxGeometry(.38,.10,.09,2,.035),graphite,0,.39,-.24,rover);
 box(new RoundedBoxGeometry(.28,.052,.037,2,.026),eye,0,.39,-.297,rover);
 const wheel=new T.CylinderGeometry(.139,.139,.10,14);
 for(const x of [-.27,.27])for(const z of [-.17,.17]){
  const w=box(wheel,graphite,x,.19,z,rover);
  w.rotation.z=Math.PI/2;
 }
 const gauge=new T.Mesh(new T.TorusGeometry(.39,.014,6,48),eye);
 gauge.rotation.x=-Math.PI/2;gauge.position.y=.065;
 rover.add(gauge);scene.add(rover);

 const rays=cardinal.map(()=>{
  const mat=new T.MeshBasicMaterial({color:0x73ffe0,transparent:true,opacity:.28,depthWrite:false});
  const ray=new T.Mesh(new T.BoxGeometry(.11,.012,1),mat);
  scene.add(ray);
  return ray;
 });
 let angle=.73, yaw=0, initialized=false, lastFrame, lastWallKey='', darkTheme;
 const target=new T.Vector3(), location=new T.Vector3();
 let flash=0;

 return {scene,camera,
  resize(width,height){
   const aspect=width/height;
   const vertical=Math.max(4.18,4.37/aspect);
   camera.left=-vertical*aspect;camera.right=vertical*aspect;
   camera.top=vertical;camera.bottom=-vertical;
   camera.updateProjectionMatrix();
  },
  draw({frame,walls,rotation,sensors,speed},{dt,now,dark,reduced,pointer}){
   if(dark!==darkTheme){
    darkTheme=dark;
    soil.color.set(dark?0x253d40:0x55544b);
    bevel.color.set(dark?0x47534b:0x62725e);
    stone.color.set(dark?0x52676b:0x718b88);
    sun.intensity=dark?1.85:2.55;
    const greens=dark?[0x375954,0x3a6157,0x4d6757]:[0x71845a,0x7b8c63,0x87956e];
    for(let i=0;i<side*side;i++)tiles.setColorAt(i,new T.Color(greens[(i*13+Math.floor(i/7))%3]));
    tiles.instanceColor.needsUpdate=true;
   }
   const wallKey=walls.map(key).join(',');
   if(wallKey!==lastWallKey){
    lastWallKey=wallKey;
    barrier.forEach((wall,i)=>{wall.visible=Boolean(walls[i]);if(walls[i])wall.position.copy(point(walls[i]));});
    initialized=false;
   }
   if(frame!==lastFrame){
    if(lastFrame&&frame.age>lastFrame.age&&(frame.ate||frame.collisions>lastFrame.collisions))flash=1;
    if(lastFrame&&(frame.age<=lastFrame.age||frame.age-lastFrame.age>1))initialized=false;
    lastFrame=frame;
    target.copy(point(frame.position));
    if(frame.action!==undefined) yaw=-frame.action*Math.PI/2;
    resources.forEach(({group},i)=>{
     group.visible=Boolean(frame.food[i]);
     if(frame.food[i])group.position.copy(point(frame.food[i]));
    });
   }
   const smoothing=reduced||!initialized?1:1-Math.exp(-dt*Math.max(8,speed*2.6));
   location.lerp(target,smoothing);
   rover.position.copy(location);
   rover.rotation.y+=Math.atan2(Math.sin(yaw-rover.rotation.y),Math.cos(yaw-rover.rotation.y))*smoothing;
   initialized=true;
   const azimuth=.73+rotation*Math.PI/4+(!reduced&&pointer.active?pointer.x*.082:0);
   const angleDelta=Math.abs(angle-azimuth);
   angle=T.MathUtils.lerp(angle,azimuth,reduced?1:1-Math.exp(-dt*7));
   camera.position.set(9.4*Math.sin(angle),8.4,9.4*Math.cos(angle));
   camera.lookAt(0,-.10,0);
   const energy=frame.energy/100;
   eye.color.setHSL(.02+.43*energy,.8,.65);
   eye.emissive.copy(eye.color);
   eye.emissiveIntensity=.6+.75*energy+flash*.9;
   flash=Math.max(0,flash-dt*4.2);
   resources.forEach(({crystal},i)=>{
    crystal.position.y=.36+(reduced?0:Math.sin(now*2.2+i)*.045);
    crystal.rotation.y=reduced?.3:now*.56+i*.43;
   });
   const occupied=new Set(walls.map(key)), foodSet=new Set(frame.food.map(key));
   rays.forEach((ray,i)=>{
    ray.visible=sensors;
    if(!sensors)return;
    const [dx,dz]=cardinal[i], [r,c]=frame.position;
    let seen=0;
    for(const distance of [1,2]){
     const check=[r+dz*distance,c+dx*distance];
     if(check.some(value=>value<0||value>=side)||occupied.has(key(check)))break;
     seen=distance;
     if(foodSet.has(key(check)))break;
    }
    const extent=seen?seen*tile-.14:.29;
    ray.scale.z=extent;
    ray.rotation.y=Math.atan2(dx,dz);
    ray.position.set(location.x+dx*(extent*.5+.13),.052,location.z+dz*(extent*.5+.13));
    ray.material.color.set(frame.observation[4+i]?0xffa45f:frame.observation[i]?0x82ffd4:0xa9e3d4);
    ray.material.opacity=frame.observation[i]||frame.observation[4+i]?.78:.32;
   });
   return angleDelta>.001||location.distanceToSquared(target)>.00001||
    Math.abs(Math.sin(yaw-rover.rotation.y))>.001||flash>0;
  }};
}

export default function EdenWorld({frame,walls,speed,fallback}){
 const [rotation,setRotation]=useState(0);
 const [sensors,setSensors]=useState(true);
 return <div className="eden-spatial">
  <ThreeViewport build={buildWorld} inputs={{frame,walls,speed,rotation,sensors}} className="exhibit-canvas eden-canvas"
   fallback={fallback} label={`EDEN world, agent at row ${frame.position[0]+1}, column ${frame.position[1]+1}`}/>
  <div className="exhibit-canvas-controls">
   <button type="button" className="small secondary" aria-label="Rotate world left" onClick={()=>setRotation(n=>(n+7)%8)}>↶</button>
   <button type="button" className="small secondary" aria-label="Rotate world right" onClick={()=>setRotation(n=>(n+1)%8)}>↷</button>
   <button type="button" className="small secondary" onClick={()=>setRotation(0)}>Reset view</button>
   <button type="button" className="small secondary" aria-pressed={sensors} onClick={()=>setSensors(value=>!value)}>Perception</button>
  </div>
  <p className="exhibit-canvas-note">Teal rays mark detected food. Amber marks a blocked direction. The rover light follows its energy.</p>
 </div>;
}
