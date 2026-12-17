import {useMemo} from 'react';
import * as T from 'three';
import ThreeViewport from './ThreeViewport';

const maxTrail=13;
const timeColors=[0xeab27d,0x8fcdb6,0x90b9e6,0xb3a8e2];
const lightSurface=(color)=>new T.MeshStandardMaterial({color,roughness:.34,metalness:.26,emissive:color,emissiveIntensity:.25});

function phaseBuilder(temporal){
 return function build(){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.1,60);
  const lamps=new T.HemisphereLight(0xe2efff,0x2b3546,2.8);
  scene.add(lamps);
  const key=new T.DirectionalLight(0xffdeaf,2.2);
  key.position.set(3,7,2);scene.add(key);
  const count=temporal?4:12;
  const centers=Array.from({length:temporal?4:1},(_,i)=>new T.Vector3(temporal?(i-1.5)*2.35:0,0,0));
  const radius=temporal?1.0:2.6;
  const rim=new T.TorusGeometry(radius,.018,7,70);
  const inner=new T.TorusGeometry(radius*.52,.012,6,64);
  const marker=new T.SphereGeometry(temporal?.088:.067,14,12);
  const outline=new T.TorusGeometry(.083,.012,6,20);
  const disk=new T.CylinderGeometry(radius,radius,.072,70);
  const structure=lightSurface(0x33505c);
  const rules=new T.MeshBasicMaterial({color:0x6f9caa,transparent:true,opacity:.63});
  const axes=new T.LineBasicMaterial({color:0x8cb6ba,transparent:true,opacity:.60});
  for(const center of centers){
   const base=new T.Mesh(disk,structure);
   base.position.copy(center);base.position.y-=.06;scene.add(base);
   for(const geo of [rim,inner]){
    const ring=new T.Mesh(geo,rules);
    ring.rotation.x=-Math.PI/2;ring.position.copy(center);scene.add(ring);
   }
   const points=[new T.Vector3(-radius,.001,0),new T.Vector3(radius,.001,0),
    new T.Vector3(0,.001,-radius),new T.Vector3(0,.001,radius)];
   const plane=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),axes);
   plane.position.copy(center);scene.add(plane);
  }
  const state=Array.from({length:count},(_,i)=>{
   const color=timeColors[temporal?i:(i===0?0:1+i%3)];
   const bead=new T.Mesh(marker,lightSurface(color));
   const data=new Float32Array(maxTrail*3);
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.BufferAttribute(data,3));
   geometry.setDrawRange(0,0);
   const trace=new T.Line(geometry,new T.LineBasicMaterial({color,transparent:true,opacity:.54}));
   trace.frustumCulled=false;
   const ray=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),
    new T.LineBasicMaterial({color,transparent:true,opacity:.56}));
   ray.frustumCulled=false;
   const comparison=new T.Mesh(outline,new T.MeshBasicMaterial({color:0xf7d4a6}));
   comparison.rotation.x=-Math.PI/2;
   scene.add(bead,ray,trace,comparison);
   return {bead,ray,trace,comparison,samples:[]};
  });
  let lastTick=-1, lastView=1, visibleRadius=1;
  return {scene,camera,resize(width,height){camera.aspect=width/height;camera.updateProjectionMatrix();},
   draw({values,uncoupled,tick},{width,height,pointer,reduced,dt}){
    const aspect=width/height;
    const amplitudes=[...values,...(uncoupled??[])].map(({x,y})=>Math.hypot(x,y));
    const scaleFloor=temporal?.7:.45;
    const range=Math.max(scaleFloor,...amplitudes);
    if(tick<lastTick)state.forEach(entry=>entry.samples.length=0);
    visibleRadius=T.MathUtils.lerp(visibleRadius,range/scaleFloor,reduced?1:Math.min(1,dt*5));
    for(let i=0;i<count;i++){
     const {bead,ray,trace,comparison,samples}=state[i];
     const center=centers[temporal?i:0];
     const factor=(radius*.87/scaleFloor)/visibleRadius;
     const sample=values[i];
     if(!sample)continue;
     bead.position.set(center.x+sample.x*factor,.105,-sample.y*factor);
     const rayPosition=ray.geometry.attributes.position;
     rayPosition.setXYZ(0,center.x,.048,0);
     rayPosition.setXYZ(1,bead.position.x,.105,bead.position.z);
     rayPosition.needsUpdate=true;
     if(tick!==lastTick){
      if(samples.length>=maxTrail)samples.shift();
      samples.push(sample);
     }
     const attr=trace.geometry.attributes.position;
     samples.forEach(({x,y},j)=>attr.setXYZ(j,center.x+x*factor,.105+(samples.length-1-j)*.023,-y*factor));
     attr.needsUpdate=true;trace.geometry.setDrawRange(0,samples.length);
     comparison.visible=Boolean(uncoupled?.[i]);
     if(uncoupled?.[i]) comparison.position.set(center.x+uncoupled[i].x*factor,.112,-uncoupled[i].y*factor);
    }
    lastTick=tick;
    const spread=temporal?4.6:2.8;
    const distance=Math.max(7.2,spread/(Math.tan(T.MathUtils.degToRad(17))*aspect));
    const targetX=pointer.active&&!reduced?pointer.x*.75:0;
    lastView=T.MathUtils.lerp(lastView,targetX,reduced?1:T.MathUtils.clamp(dt*7,0,1));
    camera.position.set(lastView,distance*.72,distance*.75);camera.lookAt(0,0,0);
    return Math.abs(lastView-targetX)>.012||Math.abs(visibleRadius-range/scaleFloor)>.015;
   }};
 };
}

function adamBuilder(model){
 return function build(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,60);
  scene.add(new T.HemisphereLight(0xd7effb,0x39374d,2.45));
  const sun=new T.DirectionalLight(0xffe2c0,2.7);sun.position.set(-3,5,4);scene.add(sun);
  const centers=model.nodes.map(([x,y])=>new T.Vector3((x-.5)*7.4,0,(y-.5)*4.9));
  const markers=centers.map(center=>{
   const body=new T.Mesh(new T.CylinderGeometry(.48,.55,.105,25),lightSurface(0x416472));
   body.position.copy(center);scene.add(body);
   const electrode=new T.Mesh(new T.CylinderGeometry(.075,.075,1,12),lightSurface(0x527f89));
   electrode.position.copy(center);scene.add(electrode);
   const bead=new T.Mesh(new T.SphereGeometry(.25,20,14),lightSurface(0x8ce2cb));
   bead.position.copy(center);scene.add(bead);
   const socket=new T.Mesh(new T.TorusGeometry(.58,.018,6,38),new T.MeshBasicMaterial({color:0xffc997}));
   socket.rotation.x=-Math.PI/2;socket.position.copy(center);socket.position.y=.025;scene.add(socket);
   return {body,bead,electrode,socket};
  });
  const points=new T.SphereGeometry(.065,10,8);
  const paths=[];
  model.weights.forEach((row,to)=>row.forEach((weight,from)=>{
   if(!weight)return;
   const middle=centers[from].clone().lerp(centers[to],.5);middle.y=.47;
   const curve=new T.QuadraticBezierCurve3(centers[from],middle,centers[to]);
   const cable=new T.Mesh(new T.TubeGeometry(curve,23,.024,6,false),lightSurface(weight>0?0x71bfbb:0xe89983));
   const pulse=new T.Mesh(points,new T.MeshBasicMaterial({color:weight>0?0x9cf7da:0xffa07c}));
   scene.add(cable,pulse);
   paths.push({curve,pulse,from});
  }));
  const ray=new T.Raycaster();
  let cameraX=0;
  return {scene,camera,resize(width,height){camera.aspect=width/height;camera.updateProjectionMatrix();},
   pick(pointer,{setTarget}){
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects(markers.flatMap(({bead,body})=>[bead,body]),false)[0];
    if(hit)setTarget(markers.findIndex(({bead,body})=>bead===hit.object||body===hit.object));
   },
   draw({state,target},{dt,pointer,reduced,width,height}){
    const recent=new Map(state.pulses.map(event=>[event.i,event.time]));
    markers.forEach(({bead,electrode,socket},i)=>{
     const height=.31+T.MathUtils.clamp((state.voltage[i]+80)/25,0,1)*1.66;
     electrode.scale.y=height;electrode.position.y=height/2;
     bead.position.y=height;
     socket.visible=i===target;
     bead.material.emissiveIntensity=recent.has(i)?1.35:.24;
    });
    for(const {curve,pulse,from} of paths){
     const progress=(state.time-(recent.get(from)??-100))/14;
     pulse.visible=!reduced&&progress>=0&&progress<1;
     if(pulse.visible)curve.getPointAt(progress,pulse.position);
    }
    const fit=Math.max(7.8,6.7*height/width);
    const direction=pointer.active&&!reduced?pointer.x*.9:0;
    cameraX=T.MathUtils.lerp(cameraX,direction,reduced?1:T.MathUtils.clamp(dt*7,0,1));
    camera.position.set(cameraX,fit*.6,fit);
    camera.lookAt(0,.64,0);
    return Math.abs(cameraX-direction)>.012;
   }};
 };
}

export function PhaseSpace({temporal=false,values,uncoupled,tick,fallback}){
 const build=useMemo(()=>phaseBuilder(temporal),[temporal]);
 return <ThreeViewport className="exhibit-canvas phase-canvas"
  label={temporal?'Four rotating temporal states':'Live complex states in a numerical oscillator simulation'}
  build={build} inputs={{values,uncoupled,tick}} fallback={fallback}/>;
}

export function AdamSpace({model,state,target,setTarget,fallback}){
 const build=useMemo(()=>adamBuilder(model),[model]);
 return <ThreeViewport className="exhibit-canvas phase-canvas" label="ADAM membrane potentials and spike paths"
  build={build} inputs={{state,target,setTarget}} fallback={fallback}/>;
}
