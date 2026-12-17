import {useMemo,useState} from 'react';
import * as T from 'three';
import {Select} from '../components/ui';
import {percent} from '../data/catalog';
import ThreeViewport from './ThreeViewport';

const branchId=branch=>branch.actions.join('');
const pathName=branch=>branch.actions.map(action=>action?'B':'A').join(' → ');
const maxVisible=34;

function pathPoints(branch,source,offset,observed=branch.symbols) {
 let depth=0;
 return [new T.Vector3(offset,(source-5.5)*.32,.0),...observed.map((value,i)=>{
  depth+=(branch.actions[i]?1:-1)*1.36/(i+1);
  return new T.Vector3(offset+(i+1)*1.25,(value-5.5)*.32,depth);
 })];
}

function buildPaths(visible,source,horizon){
 return function build(){
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(40,1,.1,100);
  const offset=-horizon*1.25/2;
  scene.add(new T.HemisphereLight(0xe4f5ff,0x4a4558,2.25));
  const keyLight=new T.DirectionalLight(0xffdeb0,2.1);
  keyLight.position.set(-2,6,7);scene.add(keyLight);
  const grid=new T.GridHelper(Math.max(6,horizon*1.25+1.9),24,0x83a497,0x708e99);
  grid.position.y=-2;grid.material.opacity=.18;grid.material.transparent=true;scene.add(grid);
  const bead=new T.SphereGeometry(.085,12,10);
  const cap=new T.SphereGeometry(.14,14,12);
  const highlight=new T.MeshStandardMaterial({color:0x82e3c7,emissive:0x307966,emissiveIntensity:.9,roughness:.37});
  const finish=new T.MeshStandardMaterial({color:0xf3cf9f,emissive:0xba8a4e,emissiveIntensity:.58});
  const start=new T.Mesh(cap,finish);
  start.position.copy(pathPoints({actions:[],symbols:[]},source,offset)[0]);
  scene.add(start);
  const paths=visible.map(branch=>{
   const points=pathPoints(branch,source,offset);
   const curve=new T.CatmullRomCurve3(points,false,'centripetal');
   const material=new T.MeshStandardMaterial({color:0x7b97b3,emissive:0x313f59,emissiveIntensity:.4,roughness:.52,
    transparent:true,opacity:.6});
   const path=new T.Mesh(new T.TubeGeometry(curve,Math.max(10,branch.actions.length*10),.024,5,false),material);
   const activePath=new T.Mesh(new T.TubeGeometry(curve,Math.max(10,branch.actions.length*12),.056,7,false),highlight);
   const terminal=new T.Mesh(cap,material);
   terminal.userData.id=branchId(branch);
   terminal.position.copy(points.at(-1));
   const dots=points.slice(1,-1).map(point=>{
    const dot=new T.Mesh(bead,highlight);dot.position.copy(point);scene.add(dot);return dot;
   });
   scene.add(path,activePath,terminal);
   return {branch,path,activePath,terminal,dots,curve,material};
  });
  const runner=new T.Mesh(cap,highlight);
  scene.add(runner);
  const observedGroup=new T.Group();
  const observedMaterial=new T.LineBasicMaterial({color:0xec9c59,transparent:true,opacity:.94});
  const observedLine=new T.Line(new T.BufferGeometry(),observedMaterial);
  observedGroup.add(observedLine);
  const observedTips=Array.from({length:horizon},()=>{
   const mesh=new T.Mesh(bead,finish); observedGroup.add(mesh);return mesh;
  });
  scene.add(observedGroup);

  const ray=new T.Raycaster();
  const ndc=new T.Vector2();
  let previousId, previousActual, previousFollow=-1, started=0, selected;
  return {scene,camera,
   resize(width,height){
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
   },
   pick(pointer,{choose}){
    ndc.set(pointer.x,pointer.y);
    ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObjects(paths.map(entry=>entry.terminal),false)[0];
    if(hit)choose(hit.object.userData.id);
   },
   draw({branch,actual,follow},{dt,now,width,height,pointer,dark,reduced}){
    const id=branchId(branch);
    if(previousId!==id){
     previousId=id;
     selected=paths.find(entry=>branchId(entry.branch)===id);
     for(const entry of paths){
      const active=entry===selected;
      entry.activePath.visible=active;entry.path.visible=!active;
      entry.dots.forEach(dot=>{dot.visible=active;});
      entry.terminal.material=active?highlight:entry.material;
      entry.terminal.scale.setScalar(active?1.25:.58);
     }
    }
    if(previousActual!==actual){
     previousActual=actual;
     observedGroup.visible=Boolean(actual);
     if(actual){
      const points=pathPoints(branch,source,offset,actual).map(p=>p.add(new T.Vector3(0,.06,.10)));
      observedLine.geometry.dispose();
      observedLine.geometry=new T.BufferGeometry().setFromPoints(points);
      observedTips.forEach((tip,i)=>{tip.visible=i<actual.length;if(tip.visible)tip.position.copy(points[i+1]);});
     }
    }
    if(previousFollow!==follow){previousFollow=follow;started=now;}
    const duration=Math.max(1,branch.actions.length)*.63;
    const position=reduced?1:T.MathUtils.clamp((now-started)/duration,0,1);
    runner.visible=Boolean(selected&&follow>0);
    if(runner.visible)runner.position.copy(selected.curve.getPointAt(position));
    const mix=reduced?1:1-Math.exp(-dt*5);
    const fit=Math.max(8,horizon*1.45+4, height/width*10.4);
    const targetX=-.65+(pointer.active&&!reduced?pointer.x*.9:0);
    const movingCamera=Math.abs(camera.position.x-targetX)>.002;
    camera.position.x=T.MathUtils.lerp(camera.position.x,targetX,mix);
    camera.position.set(camera.position.x,5.3,fit);
    camera.lookAt(0,0,0);
    highlight.color.set(dark?0x82e3c7:0x277b67);
    highlight.emissiveIntensity=dark?.8:.24;
    return runner.visible&&position<1||movingCamera;
   }};
 };
}

export default function BranchSpace({branches,branch,source,actual,onSelect,showSelect=true,format=String}){
 const [follow,setFollow]=useState(0);
 const selected=branchId(branch);
 const candidates=useMemo(()=>[...branches].sort((a,b)=>b.score-a.score),[branches]);
 const bounded=useMemo(()=>candidates.slice(0,maxVisible),[candidates]);
 const visible=useMemo(()=>{
  return bounded.includes(branch)?bounded:[...bounded.slice(0,-1),branch];
 },[bounded,branch]);
 const horizon=Math.max(...branches.map(candidate=>candidate.actions.length),1);
 const build=useMemo(()=>buildPaths(visible,source,horizon),[visible,source,horizon]);
 const controls=<div className="exhibit-canvas-controls branch-legend">
  <button className="secondary small" onClick={()=>setFollow(v=>v+1)}>Follow this prediction</button>
  <span><i/> Selected prediction</span>{actual&&<span><i/> Observed outcome</span>}
 </div>;
 return <section className="branch-exhibit">
  {showSelect&&onSelect&&<Select label="Inspect a predicted path" value={selected} onChange={id=>{setFollow(0);onSelect(id);}}>
   {candidates.map(item=><option key={branchId(item)} value={branchId(item)}>{pathName(item)} · {percent(item.score)} goal probability</option>)}
  </Select>}
  <ThreeViewport className="exhibit-canvas branch-canvas" build={build}
   inputs={{branch,actual,follow,choose:id=>{if(onSelect){setFollow(0);onSelect(id);}}}}
   label="Spatial branching predictions" unavailable={<p className="canvas-message">The written trajectory below records these outcomes.</p>}/>
  {controls}
  <p className="exhibit-canvas-note">Height shows the predicted object ID. Depth separates action prefixes. {branches.length>maxVisible?`Showing ${visible.length} of ${branches.length} predictions.`:`${visible.length} predicted paths.`}</p>
  <p className="exhibit-canvas-note">Selected outcome {branch.symbols.map(format).join(' → ')} · {percent(branch.score)} goal probability</p>
 </section>;
}
