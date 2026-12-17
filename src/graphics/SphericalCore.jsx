import {useMemo} from 'react';
import * as T from 'three';
import {chamberLight,createNeuralSphere} from './NeuralSphere';
import ThreeViewport from './ThreeViewport';

function sceneBuilder(spec){
  return function build(renderer){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.12,30);
    chamberLight(scene);
    const core=createNeuralSphere(spec);
    scene.add(core.group);
    const ray=new T.Raycaster();
    let yaw=-.28,tilt=.16,distance=3.93;
    return {
      scene,camera,
      resize(width,height){camera.aspect=width/height;camera.updateProjectionMatrix();},
      pick(pointer,{select}){
        ray.setFromCamera(pointer,camera);
        const hit=ray.intersectObject(core.nodes)[0];
        if(hit)select(hit.instanceId);
      },
      draw({frame,selected,layer,rotation,zoom,playing},{dt,now,pointer,reduced,width,height}){
        core.update(frame,selected,layer);
        core.setDensity(renderer.getPixelRatio());
        const target=rotation-.28+(pointer.active&&!reduced?pointer.x*.36:0);
        const targetTilt=.14+(pointer.active&&!reduced?pointer.y*.21:0);
        const fit=Math.max(3.76,3.02*height/width)/zoom;
        const ease=reduced?1:1-Math.exp(-dt*7);
        yaw=T.MathUtils.lerp(yaw,target,ease);
        tilt=T.MathUtils.lerp(tilt,targetTilt,ease);
        distance=T.MathUtils.lerp(distance,fit,ease);
        camera.position.set(Math.sin(yaw)*distance,tilt*distance,Math.cos(yaw)*distance);
        camera.lookAt(0,0,0);
        core.rings[0].rotation.z=.24+(playing&&!reduced?Math.sin(now*.6)*.075:0);
        return playing||Math.abs(yaw-target)+Math.abs(tilt-targetTilt)+Math.abs(distance-fit)>.003;
      },
    };
  };
}

export default function SphericalCore({spec,...inputs}){
  const build=useMemo(()=>sceneBuilder(spec),[spec]);
  return <ThreeViewport className="neural-sphere" label={`${spec.name} spherical neural core`}
    build={build} inputs={inputs} unavailable={<p className="canvas-message">WebGL is unavailable. Inspect the live unit readout below.</p>}/>;
}
