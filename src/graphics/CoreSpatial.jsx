import {useMemo} from 'react';
import * as T from 'three';
import ThreeViewport from './ThreeViewport';
import {chamberLight,createNeuralSphere} from './NeuralSphere';

const tones={base:0x9abfd1,rate:0x80d5ad,memory:0xe1aa90,time:0x65dfd7,osc:0xb5b5f9,fusion:0xa8cda9,output:0xffbf76};
const stageDuration=780;
const chamberDepth={adam:2.1,body:1.65,baseValue:1.3,chronos:-1.6,pcaC:-1.4,equinox:1.65,pcaE:1.5,
  rate:-1.1,memory:-.78,gate:.52,world:-.98,fusion:.38,residual:.6,combine:1.1};
const at=(x,y)=>new T.Vector3((x-600)*.0105,(318-y)*.0089,Math.cos(x*.005)*.55);

function makeLabel(text,color){
  const canvas=document.createElement('canvas');
  canvas.width=420;canvas.height=82;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#111821eb';
  ctx.beginPath();ctx.roundRect(4,4,412,74,16);ctx.fill();
  ctx.fillStyle=color;
  ctx.font='600 31px system-ui';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,210,43,389);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false}));
}

function modelBuilder(core,specs){
  return function build(renderer){
    const scene=new T.Scene(),assembly=new T.Group();
    const camera=new T.PerspectiveCamera(39,1,.15,85);
    scene.add(assembly);
    chamberLight(scene);
    const nodes=new Map();
    const anchors=new T.IcosahedronGeometry(.145,1);
    const shells=new Map();
    for(const node of core.nodes){
      const module=new T.Group(), sphere=specs[node.id]?createNeuralSphere(specs[node.id]):null;
      const color=tones[node.tone];
      const position=at(node.x,node.y);
      position.z+=chamberDepth[node.id]??0;
      let pick;
      if(sphere){
        const size=node.id==='adam'?1.03:.89;
        sphere.group.scale.setScalar(size);
        module.add(sphere.group);
        pick=new T.Mesh(new T.SphereGeometry(size,12,8),new T.MeshBasicMaterial({visible:false}));
        shells.set(node.id,sphere);
      }else{
        pick=new T.Mesh(anchors,new T.MeshStandardMaterial({color,metalness:.22,roughness:.36,emissive:color,emissiveIntensity:.22}));
      }
      pick.userData.id=node.id;
      module.add(pick);
      const label=makeLabel(node.label,`#${color.toString(16).padStart(6,'0')}`);
      label.position.set(0,sphere?-.88:-.33,.09);
      label.scale.set(sphere?1.53:1.08,sphere?.30:.22,1);
      label.renderOrder=8;
      module.add(label);
      module.position.copy(position);
      assembly.add(module);
      nodes.set(node.id,{node,module,pick,label});
    }
    const pulses=new T.SphereGeometry(.088,14,10);
    const edges=core.links.map(edge=>{
      const from=nodes.get(edge.from),to=nodes.get(edge.to);
      const color=tones[to.node.tone];
      const start=from.module.position,end=to.module.position;
      const controls=[start,end].map((point,i)=>{
        const control=point.clone().lerp(i===0?end:start,.28);
        control.y+=.15;
        control.z+=(i===0?-.15:.36);
        return control;
      });
      const curve=edge.feedback
        ?new T.CatmullRomCurve3([start,...edge.via.map(([x,y])=>at(x,y).add(new T.Vector3(0,-.2,-.55))),end],false,'centripetal')
        :new T.CubicBezierCurve3(start,...controls,end);
      const cable=edge.feedback
        ?new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(48)),
          new T.LineDashedMaterial({color,dashSize:.12,gapSize:.1,transparent:true,opacity:.34}))
        :new T.Mesh(new T.TubeGeometry(curve,36,.02,6,false),new T.MeshStandardMaterial({
          color,emissive:color,emissiveIntensity:.22,transparent:true,opacity:.57,roughness:.5,
        }));
      if(edge.feedback)cable.computeLineDistances();
      const pulse=new T.Mesh(pulses,new T.MeshBasicMaterial({color}));
      pulse.visible=false;
      assembly.add(cable,pulse);
      return {curve,cable,pulse,from:from.node.stage,to:to.node.stage,feedback:edge.feedback};
    });
    const ray=new T.Raycaster(),targets=[...nodes.values()].map(node=>node.pick);
    const focus=new T.Vector3(),look=new T.Vector3();
    let distance=14,layer=1;
    return {
      scene,camera,
      resize(width,height){camera.aspect=width/height;camera.updateProjectionMatrix();},
      pick(pointer,{choose}){
        ray.setFromCamera(pointer,camera);
        const hit=ray.intersectObjects(targets)[0];
        if(hit)choose(hit.object.userData.id);
      },
      draw({selected,stage,exploded,playing,progress,focusSelected,traces},{dt,width,height,reduced,pointer}){
        const time=progress.current/stageDuration;
        const easing=reduced?1:1-Math.exp(-dt*6);
        const targetLayer=exploded?1.64:1;
        const fit=Math.max(11.4,6.85*height/width/Math.tan(T.MathUtils.degToRad(19.5)));
        const targetDistance=focusSelected?4.25:fit;
        layer=T.MathUtils.lerp(layer,targetLayer,easing);
        assembly.scale.z=layer;
        look.set(0,0,0);
        if(focusSelected){look.copy(nodes.get(selected).module.position);look.z*=layer;}
        focus.lerp(look,easing);
        distance=T.MathUtils.lerp(distance,targetDistance,easing);
        camera.position.copy(focus).add(new T.Vector3((focusSelected?.8:3.4)+(pointer.active&&!reduced?pointer.x*.9:0),focusSelected?1.1:5.45,distance));
        camera.lookAt(focus);
        for(const [id,{node,label,pick}] of nodes){
          label.visible=focusSelected?id===selected:(width>690||id===selected||shells.has(id));
          const sphere=shells.get(id);
          if(sphere){
            const trace=traces?.[id];
            const fraction=T.MathUtils.clamp(Math.max(time,stage)-node.stage,0,1);
            const index=reduced||!playing?Math.round(fraction*((trace?.length??1)-1)):Math.floor(fraction*((trace?.length??1)-1));
            const frame=stage>=node.stage?trace?.[index]:undefined;
            sphere.setDensity(renderer.getPixelRatio()*.82);
            sphere.update(frame,-1,0,!focusSelected);
          }else pick.material.emissiveIntensity=stage>=node.stage?.74:.18;
        }
        for(const edge of edges){
          if(!edge.feedback){
            edge.cable.material.emissiveIntensity=stage>=edge.to?.66:.14;
            edge.cable.material.opacity=stage>=edge.to?.88:.57;
          }
          const fraction=(time-edge.from)/Math.max(1,edge.to-edge.from);
          edge.pulse.visible=playing&&!reduced&&!edge.feedback&&edge.to>edge.from&&fraction>=0&&fraction<1;
          if(edge.pulse.visible)edge.curve.getPointAt(fraction,edge.pulse.position);
        }
        return playing||focus.distanceToSquared(look)>.0001||Math.abs(distance-targetDistance)+Math.abs(layer-targetLayer)>.008;
      },
    };
  };
}

export default function CoreSpatial({core,specs,...inputs}){
  const build=useMemo(()=>modelBuilder(core,specs),[core,specs]);
  const placeholder=<p className="exhibit-canvas-note canvas-message">Preparing checkpoint topology…</p>;
  return <ThreeViewport className="exhibit-canvas architecture-canvas" label="Spatial architecture diagram"
    build={build} inputs={inputs} fallback={placeholder}
    unavailable={<p className="exhibit-canvas-note canvas-message">WebGL is unavailable. Choose the 2D diagram to follow the pathways.</p>}/>;
}
