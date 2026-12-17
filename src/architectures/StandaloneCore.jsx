import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {ResourceState,Select,useResource} from '../components/ui';
import {coreDescriptors,coreModelPath,inputs,observeSpark} from './coreTelemetry';

const SphericalCore=lazy(()=>import('../graphics/SphericalCore'));
const overview={
  ADAM:['adam','Warm flashes mark units that fired during this sample. Pink links carry negative synaptic weights.'],
  CHRONOS:['chronos','Each unit has two decaying state components. Teal and violet marks show their signed values.'],
  EQUINOX:['equinox','Phase marks rotate with the complex state. Brighter points have larger amplitudes.'],
  'EQUINOX-S':['equinox','Switch between oscillator coupling and associative feedback. The readout samples the projected response at the end of the window.'],
  'RATE-S':['memory','Continuous rates respond first. The associative readout then iterates on the encoded cue.'],
};
const measure=(value,digits=4)=>Number(value).toFixed(digits);

function CoreLab({name,model}){
  const [key,description]=overview[name];
  const spec=useMemo(()=>coreDescriptors(model)[key],[key,model]);
  const [input,setInput]=useState(Object.keys(inputs)[0]);
  const [trace,setTrace]=useState([]);
  const sequence=useRef(null);
  const [index,setIndex]=useState(-1),[selected,setSelected]=useState(-1),[layer,setLayer]=useState(0);
  const [rotation,setRotation]=useState(0),[zoom,setZoom]=useState(1);
  const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1);
  const host=useRef(null),onscreen=useRef(false);
  const frame=trace[index]??spec.initial;
  const weightLayer=spec.layers[layer];

  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>{onscreen.current=entry.isIntersecting;});
    observer.observe(host.current);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!playing||!trace.length)return;
    if(index>=trace.length-1){setPlaying(false);return;}
    const timer=setInterval(()=>{
      if(onscreen.current&&!document.hidden)setIndex(value=>Math.min(trace.length-1,value+1));
    },95/speed);
    return ()=>clearInterval(timer);
  },[playing,trace,index,speed]);

  function generate(jump=false){
    sequence.current??=structuredClone(model);
    const {traces}=observeSpark(sequence.current,input);
    const samples=traces[key];
    setTrace(samples);
    const firstSpike=key==='adam'?samples.findIndex(sample=>sample.spikes.length>0):-1;
    setIndex(jump?(firstSpike>=0?firstSpike:samples.length-1):0);
  }
  function send(){
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    generate(reduced);
    setPlaying(!reduced);
  }
  function step(){
    setPlaying(false);
    if(index>=trace.length-1)generate();
    else setIndex(value=>value+1);
  }
  function reset(){
    sequence.current=null;
    setTrace([]);setIndex(-1);setPlaying(false);
  }
  const shownUnit=selected<0?0:selected;
  const value=frame.values[shownUnit],other=frame.imaginary?.[shownUnit];
  const highlightedWeights=weightLayer?.matrix[shownUnit].flatMap((weight,i)=>weight?[[i,weight]]:[]);
  return <section className="sphere-exhibit" aria-label={`${name} neural core exhibit`}>
    <div className="sphere-console">
      <div className="sphere-stage" ref={host}>
        <div className="sphere-id"><span className="mode">{model.checkpoint.kind==='Post-v0.1 experimental readout'?'Validated browser export · post-v0.1':'Frozen checkpoint · browser computation'}</span>
          <h2>{name} neural core</h2><p>{spec.count} units · {spec.layers.map(item=>item.matrix.flat().filter(Boolean).length).join(' / ')} weighted links</p>
        </div>
        <Suspense fallback={<div className="neural-sphere"/>}>
          <SphericalCore spec={spec} frame={frame} selected={selected} select={setSelected} layer={layer}
            playing={playing} rotation={rotation} zoom={zoom}/>
        </Suspense>
        <div className="sphere-orbit">
          <button className="small secondary" onClick={()=>setRotation(v=>v-.38)} aria-label="Rotate core left">↶</button>
          <button className="small secondary" onClick={()=>setRotation(v=>v+.38)} aria-label="Rotate core right">↷</button>
          <button className="small secondary" disabled={zoom<=.8} onClick={()=>setZoom(v=>Math.max(.8,v-.15))} aria-label="Zoom core out">−</button>
          <button className="small secondary" disabled={zoom>=1.7} onClick={()=>setZoom(v=>Math.min(1.7,v+.15))} aria-label="Zoom core in">+</button>
        </div>
      </div>
      <div className="sphere-controls">
        <p>{description}</p>
        <Select label="Spark input" value={input} onChange={setInput}>{Object.keys(inputs).map(value=><option key={value}>{value}</option>)}</Select>
        <button className="primary" onClick={send}>Send Spark</button>
        <div className="actions">
          <button className="secondary small" disabled={index<0||index===trace.length-1} onClick={()=>setPlaying(value=>!value)}>{playing?'Pause core':'Resume core'}</button>
          <button className="secondary small" onClick={step}>Step core</button>
          <button className="secondary small" onClick={reset}>Reset core</button>
        </div>
        <Select label="Core playback speed" value={speed} onChange={value=>setSpeed(Number(value))}>
          {[.5,1,2].map(n=><option key={n} value={n}>{n}×</option>)}
        </Select>
        <output className="sphere-sample" data-testid="spark-sample">{index<0?'Ready for input':`Sample ${index+1} / ${trace.length}`}
          {frame.mode&&<> · {frame.mode}</>}{frame.spikeCount!==undefined&&<> · {frame.spikeCount} spikes</>}
        </output>
        {spec.layers.length>1&&<Select label="Core connections" value={layer} onChange={value=>setLayer(Number(value))}>
          {spec.layers.map((item,i)=><option key={item.name} value={i}>{item.name}</option>)}</Select>}
      </div>
    </div>
    <details className="sphere-inspection"><summary>Inspect units, weights and source</summary>
      <p>Node placement is a deterministic spherical embedding of unit indices. Connections use the actual nonzero weights. Warm or architecture-colored paths are positive, pink paths are negative.</p>
      <p>Source <code>{model.checkpoint.path}</code> · seed {model.checkpoint.brainSeed} · {model.checkpoint.kind??'frozen checkpoint'}</p>
      <Select label="Inspect neural unit" value={selected} onChange={value=>setSelected(Number(value))}>
        <option value={-1}>Overview</option>{Array.from({length:spec.count},(_,i)=><option key={i} value={i}>Unit {i+1}</option>)}
      </Select>
      <p>Unit {shownUnit+1} · {spec.kind==='spikes'?`${measure(value,2)} mV`:other===undefined?`state ${measure(value)}`:
        `real ${measure(value)} · imaginary ${measure(other)} · amplitude ${measure(Math.hypot(value,other))} · phase ${measure(Math.atan2(other,value))} rad`}
        {spec.times&&<> · decay times {spec.times[shownUnit].map(value=>`${measure(value,1)} ms`).join(' / ')}</>}
        {frame.association&&<> · projected association {measure(frame.association[shownUnit])}</>}
      </p>
      {highlightedWeights&&<p>{weightLayer.name}, incoming weights · {highlightedWeights.map(([i,w])=>`${i+1}: ${measure(w)}`).join(' · ')||'none'}</p>}
    </details>
  </section>;
}

export default function StandaloneCore({name}){
  const resource=useResource(coreModelPath(name));
  return resource.data?<CoreLab name={name} model={resource.data}/>:<ResourceState resource={resource}/>;
}
