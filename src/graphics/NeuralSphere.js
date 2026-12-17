import * as T from 'three';

export const pigments={
  spikes:0xffbf76, time:0x60e4de, complex:0xa1aafd, 'complex-memory':0xcfa2ff,
  rate:0x7fe4b1, memory:0x7fe4b1,
};
const negative=new T.Color(0xf982ad);
const pale=new T.Color(0xfff2ce);
const TAU=Math.PI*2;

export function chamberLight(scene){
  scene.add(new T.HemisphereLight(0xc5e7ff,0x22233e,2.2));
  for(const [position,color,power] of [[[-3,4,6],0xbbddff,3],[[4,-2,-3],0xb194fe,2.6]]){
    const source=new T.DirectionalLight(color,power);
    source.position.set(...position);
    scene.add(source);
  }
}

function membrane(geometry,tint){
  return new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tint:{value:tint}},
    vertexShader:`
      varying vec3 n; varying vec3 v;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalize(normalMatrix*normal); v=normalize(-p.xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 tint; varying vec3 n; varying vec3 v;
      void main(){
        float rim=pow(1.-max(0.,dot(normalize(n),normalize(v))),3.4);
        gl_FragColor=vec4(tint,.022+.35*rim);
      }`,
  }));
}

function embed(count,index){
  const y=1-2*(index+.5)/count;
  const turn=index*Math.PI*(3-Math.sqrt(5));
  const radius=.53+.38*((index*17)%count)/(count-1);
  const xz=Math.sqrt(1-y*y);
  return new T.Vector3(xz*Math.cos(turn)*radius,y*radius,xz*Math.sin(turn)*radius);
}

function makeEdges(points,layer,tint){
  const maxWeight=Math.max(...layer.matrix.flat().map(Math.abs),1e-6);
  const position=[],color=[],edges=[];
  let offset=0;
  for(const [to,row] of layer.matrix.entries()){
    for(const [from,weight] of row.entries()){
      if(!weight)continue;
      const start=points[from],end=points[to];
      const mid=start.clone().add(end).multiplyScalar(.36);
      mid.y+=.105*Math.sign(weight);
      const curve=new T.QuadraticBezierCurve3(start,mid,end);
      const vertices=curve.getPoints(5);
      for(let i=1;i<vertices.length;i++){
        position.push(...vertices[i-1].toArray(),...vertices[i].toArray());
        color.push(0,0,0,0,0,0);
      }
      edges.push({from,to,strength:Math.abs(weight)/maxWeight,ink:weight<0?negative:tint,offset});
      offset+=10;
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
  const light=new T.Float32BufferAttribute(color,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('color',light);
  const dense=edges.length>900;
  const mesh=new T.LineSegments(geometry,new T.LineBasicMaterial({
    vertexColors:true,blending:T.AdditiveBlending,transparent:true,opacity:dense?.45:.72,depthWrite:false,
  }));
  function paint(activity,selected){
    for(const {from,to,ink,strength,offset} of edges){
      const incident=selected===from||selected===to;
      const gain=(dense?.025:.071)+strength*(dense?.045:.17);
      const amount=incident?.78:Math.min(.8,gain+(activity?.[from]??0)*strength*(dense?.12:.44));
      for(let i=offset;i<offset+10;i++)light.setXYZ(i,ink.r*amount,ink.g*amount,ink.b*amount);
    }
    light.needsUpdate=true;
  }
  return {mesh,paint,opacity:mesh.material.opacity};
}

/** Every point and connection represents a unit or a nonzero source weight. The shell is a visual guide. */
export function createNeuralSphere(spec){
  const {count,kind,layers,initial}=spec;
  const tint=new T.Color(pigments[kind]);
  const complex=Boolean(initial.imaginary);
  const group=new T.Group();
  const shell=membrane(new T.SphereGeometry(1,48,28),tint);
  shell.renderOrder=3;
  group.add(shell);

  const ringGeometry=new T.TorusGeometry(1.045,.0035,5,106);
  const ringMaterial=new T.MeshBasicMaterial({color:tint,transparent:true,opacity:.39,depthWrite:false});
  const rings=[];
  for(const [x,y,z] of [[1.3,.12,.24],[.56,1.10,1.16]]){
    const ring=new T.Mesh(ringGeometry,ringMaterial);
    ring.rotation.set(x,y,z);
    group.add(ring);rings.push(ring);
  }

  const points=Array.from({length:count},(_,i)=>embed(count,i));
  const radius=count===24?.052:.036;
  const nodes=new T.InstancedMesh(new T.SphereGeometry(radius,12,8),new T.MeshStandardMaterial({
    color:0xffffff,roughness:.27,metalness:.23,emissive:tint,emissiveIntensity:.2,
  }),count);
  nodes.instanceMatrix.setUsage(T.DynamicDrawUsage);
  nodes.frustumCulled=false;
  group.add(nodes);

  const haloGeometry=new T.BufferGeometry().setFromPoints(points);
  const brightness=new T.BufferAttribute(new Float32Array(count),1);
  haloGeometry.setAttribute('brightness',brightness);
  const haloMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tint:{value:tint},density:{value:1}},
    vertexShader:`
      uniform float density; attribute float brightness; varying float energy;
      void main(){
        vec4 positionView=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*positionView;
        gl_PointSize=clamp(density*(10.+brightness*24.)*3.8/-positionView.z,2.,57.);
        energy=brightness;
      }`,
    fragmentShader:`
      uniform vec3 tint; varying float energy;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float glow=exp(-d*d*5.)*(1.-smoothstep(.62,1.,d));
        gl_FragColor=vec4(tint,glow*(.11+.64*energy));
      }`,
  });
  group.add(new T.Points(haloGeometry,haloMaterial));

  const edgeLayers=layers.map(layer=>makeEdges(points,layer,tint));
  edgeLayers.forEach(({mesh})=>group.add(mesh));
  const phaseGeometry=new T.BufferGeometry();
  const phasePoints=new T.BufferAttribute(new Float32Array(count*6),3);
  const temporalPoints=kind==='time'?new T.BufferAttribute(new Float32Array(count*6),3):null;
  if(complex){
    phaseGeometry.setAttribute('position',phasePoints);
    const phases=new T.LineSegments(phaseGeometry,new T.LineBasicMaterial({
      color:tint,transparent:true,opacity:.88,depthWrite:false,blending:T.AdditiveBlending,
    }));
    phases.frustumCulled=false;
    group.add(phases);
    if(temporalPoints){
      const geometry=new T.BufferGeometry().setAttribute('position',temporalPoints);
      const channel=new T.LineSegments(geometry,new T.LineBasicMaterial({
        color:0xb7abfd,transparent:true,opacity:.86,depthWrite:false,blending:T.AdditiveBlending,
      }));
      channel.frustumCulled=false;
      group.add(channel);
    }
  }
  const dot=new T.Object3D(), shade=new T.Color();
  const activity=new Float32Array(count), association=new Float32Array(count);
  let previous,previousPick,previousLayer,previousCompact;
  function update(frame=initial,pick=-1,layer=0,compact=false){
    if(frame===previous&&pick===previousPick&&layer===previousLayer&&compact===previousCompact)return;
    previous=frame;previousPick=pick;previousLayer=layer;previousCompact=compact;
    for(const [i,p] of points.entries()){
      const value=frame.values[i], imaginary=frame.imaginary?.[i]??0;
      const intensity=kind==='spikes'?Number(frame.spikes?.includes(i)??false):
        Math.min(1,complex?Math.hypot(value,imaginary)*3.6:Math.abs(value));
      activity[i]=frame.mode==='Continuous sensory response'?0:intensity;
      association[i]=Math.abs(frame.memoryInput?.[i]??0);
      dot.position.copy(p);
      dot.scale.setScalar(i===pick?1.65:compact?.68+intensity*.38:1+intensity*.58);
      dot.updateMatrix();
      nodes.setMatrixAt(i,dot.matrix);
      shade.copy(!complex&&kind!=='spikes'&&value<0?negative:tint);
      shade.lerp(pale,i===pick?.73:intensity*(kind==='spikes'?.9:.45));
      nodes.setColorAt(i,shade);
      brightness.setX(i,i===pick?.94:intensity);
      if(complex){
        const angle=Math.atan2(imaginary,value);
        const extent=Math.min(.18,Math.hypot(value,imaginary)*.63);
        phasePoints.setXYZ(2*i,p.x,p.y,p.z);
        if(temporalPoints){
          phasePoints.setXYZ(2*i+1,p.x+T.MathUtils.clamp(value,-.45,.45)*.45,p.y,p.z);
          temporalPoints.setXYZ(2*i,p.x,p.y,p.z);
          temporalPoints.setXYZ(2*i+1,p.x,p.y+T.MathUtils.clamp(imaginary,-.45,.45)*.62,p.z);
        }else phasePoints.setXYZ(2*i+1,p.x+Math.cos(angle)*extent,p.y+Math.sin(angle)*extent,p.z);
      }
    }
    nodes.instanceMatrix.needsUpdate=true;
    nodes.instanceColor.needsUpdate=true;
    brightness.needsUpdate=true;
    phasePoints.needsUpdate=true;
    if(temporalPoints)temporalPoints.needsUpdate=true;
    edgeLayers.forEach(({mesh,paint},i)=>{
      mesh.visible=i===layer;
      mesh.material.opacity=compact?.27:edgeLayers[i].opacity;
      if(mesh.visible)paint(i>0?association:activity,pick);
    });
  }
  return {group,nodes,update,rings,setDensity:value=>{haloMaterial.uniforms.density.value=value;}};
}
