import {useMemo} from 'react';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import ThreeViewport from './ThreeViewport';

const tones={base:0x91a5ac,rate:0x9baadf,memory:0xd89674,time:0x61c9bd,osc:0xaaaaee,fusion:0x92c384,output:0xffbd6d};
const vessels=new Set(['adam','chronos','equinox','rate','memory']);
const stageDuration=780;
const at=(x,z,y=0)=>new T.Vector3((x-600)*.0104,y,(z-317)*.0104);

function makeLabel(text){
 const canvas=document.createElement('canvas');
 canvas.width=420;canvas.height=96;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#0c202b';
 ctx.beginPath();ctx.roundRect(10,10,400,76,16);ctx.fill();
 ctx.fillStyle='#edf4e9';
 ctx.font='600 32px system-ui';
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(text,210,48,367);
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;
 const label=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false}));
 label.scale.set(1.35,.309,1);
 label.renderOrder=2;
 return label;
}

function modelBuilder(core){
 return function build(){
  const scene=new T.Scene(), assembly=new T.Group();
  const camera=new T.OrthographicCamera(-7,7,4,-4,.1,70);
  scene.add(assembly,new T.HemisphereLight(0xdfeffb,0x354a51,2.2));
  const light=new T.DirectionalLight(0xffdfbf,2.6);
  light.position.set(-2,8,2);scene.add(light);
  const board=new T.MeshStandardMaterial({color:0x243941,metalness:.23,roughness:.72});
  const deck=new T.Mesh(new RoundedBoxGeometry(12.75,.16,6.57,3,.07),board);
  deck.position.y=-.11; scene.add(deck);
  const grid=new T.GridHelper(12.45,49,0xaab9ac,0x74928a);
  grid.scale.z=.515;grid.position.y=-.025;grid.material.transparent=true;grid.material.opacity=.17;
  scene.add(grid);

  const cylinders=new T.CylinderGeometry(.40,.44,.21,32);
  const cartridge=new RoundedBoxGeometry(.92,.24,.55,3,.082);
  const glass=new T.SphereGeometry(.32,22,14);
  const traces=new T.TorusGeometry(.33,.014,6,38);
  const coreMetal=new T.MeshStandardMaterial({color:0x34434c,metalness:.49,roughness:.27});
  const nodes=new Map();
  const selection=new T.Mesh(new T.TorusGeometry(.52,.02,6,50),
    new T.MeshBasicMaterial({color:0xffc582}));
  selection.rotation.x=-Math.PI/2;
  assembly.add(selection);
  for(const node of core.nodes){
   const module=new T.Group();
   module.position.copy(at(node.x,node.y,.19+node.stage*.045));
   const vessel=vessels.has(node.id);
   const body=new T.Mesh(vessel?cylinders:cartridge,coreMetal);
   body.userData.id=node.id;
   module.add(body);
   const tint=tones[node.tone];
   const cap=new T.Mesh(vessel?glass:cartridge,new T.MeshPhysicalMaterial({
    color:tint,clearcoat:.8,metalness:.24,roughness:.3,emissive:tint,emissiveIntensity:.17,
   }));
   cap.scale.set(vessel?1:.86,vessel?.43:.33,vessel?1:.78);
   cap.position.y=.145;cap.userData.id=node.id;
   module.add(cap);
   if(vessel){
    const ring=new T.Mesh(traces,new T.MeshBasicMaterial({color:tint}));
    ring.rotation.x=-Math.PI/2;ring.position.y=.182;module.add(ring);
   }
   const label=makeLabel(node.label);
   label.position.set(0,.41,.33);
   module.add(label);assembly.add(module);
   nodes.set(node.id,{node,module,cap,label,targets:[body,cap]});
  }
  const pulseGeometry=new T.SphereGeometry(.079,12,8);
  const edges=core.links.map(edge=>{
   const from=nodes.get(edge.from),to=nodes.get(edge.to);
   const start=from.module.position.clone(),finish=to.module.position.clone();
   start.y+=.06;finish.y+=.06;
   const vias=edge.via.map(([x,z],i)=>at(x,z,T.MathUtils.lerp(start.y,finish.y,(i+1)/(edge.via.length+1))+.10));
   const curve=new T.CatmullRomCurve3([start,...vias,finish],false,'centripetal');
   const color=tones[from.node.tone];
   let path;
   if(edge.feedback){
    path=new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(70)),
     new T.LineDashedMaterial({color,dashSize:.12,gapSize:.08,transparent:true,opacity:.45}));
    path.computeLineDistances();
   }else{
    path=new T.Mesh(new T.TubeGeometry(curve,Math.max(16,12*(vias.length+1)),.026,6,false),
     new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.05,roughness:.38,metalness:.24}));
   }
   assembly.add(path);
   const pulse=new T.Mesh(pulseGeometry,new T.MeshBasicMaterial({color}));
   pulse.visible=false;
   assembly.add(pulse);
   return {curve,path,pulse,from:from.node.stage,to:to.node.stage,feedback:edge.feedback};
  });
  const ray=new T.Raycaster(), normalizedPointer=new T.Vector2();
  const targets=[...nodes.values()].flatMap(node=>node.targets);
  const focus=new T.Vector3();
  let zoom=1, tilt=1;
  return {scene,camera,
   resize(width,height){
    const a=width/height,h=Math.max(3.83,6.5/a);
    camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;
    camera.updateProjectionMatrix();
   },
   pick(pointer,{choose}){
    normalizedPointer.set(pointer.x,pointer.y);
    ray.setFromCamera(normalizedPointer,camera);
    const hit=ray.intersectObjects(targets,false)[0];
    if(hit)choose(hit.object.userData.id);
   },
   draw({selected,stage,exploded,playing,progress,focusSelected},{dt,width,dark,reduced,pointer}){
    const selectedNode=nodes.get(selected);
    const smoothing=reduced?1:1-Math.exp(-dt*5);
    const goal=focusSelected?selectedNode.module.position:new T.Vector3();
    const desiredZoom=focusSelected?1.66:1;
    const desiredTilt=exploded?2.8:1;
    const pending=focus.distanceToSquared(goal)>.0001||Math.abs(zoom-desiredZoom)>.005||Math.abs(tilt-desiredTilt)>.005;
    focus.lerp(goal,smoothing);
    zoom=T.MathUtils.lerp(zoom,desiredZoom,smoothing);
    tilt=T.MathUtils.lerp(tilt,desiredTilt,smoothing);
    assembly.scale.y=tilt;
    camera.zoom=zoom;
    camera.position.set(focus.x-.42+(pointer.active&&!reduced?pointer.x*.55:0),focus.y+9.6,focus.z+8.4);
    camera.lookAt(focus.x,focus.y*.5,focus.z);
    camera.updateProjectionMatrix();
    board.color.set(dark?0x243941:0x718682);
    coreMetal.color.set(dark?0x34434c:0x515c66);
    selection.position.copy(selectedNode.module.position);selection.position.y+=.31;
    for(const {node,cap,label} of nodes.values()){
     label.visible=width>700||node.id===selected;
     cap.material.emissiveIntensity=stage>=node.stage?.51:.12;
    }
    const time=progress.current/stageDuration;
    for(const edge of edges){
     if(!edge.feedback)edge.path.material.emissiveIntensity=stage>=edge.to?.46:.06;
     const fraction=(time-edge.from)/Math.max(1,edge.to-edge.from);
     edge.pulse.visible=playing&&!reduced&&!edge.feedback&&edge.to>edge.from&&fraction>=0&&fraction<1;
     if(edge.pulse.visible)edge.curve.getPointAt(fraction,edge.pulse.position);
    }
    return playing||pending;
   }};
 };
}

export default function CoreSpatial({core,...inputs}){
 const build=useMemo(()=>modelBuilder(core),[core]);
 const placeholder=<p className="exhibit-canvas-note canvas-message">Preparing spatial architecture…</p>;
 return <ThreeViewport className="exhibit-canvas architecture-canvas" label="Spatial architecture diagram"
  build={build} inputs={inputs} fallback={placeholder}
  unavailable={<p className="exhibit-canvas-note canvas-message">WebGL is unavailable. Choose the 2D diagram to follow the pathways.</p>}/>;
}
