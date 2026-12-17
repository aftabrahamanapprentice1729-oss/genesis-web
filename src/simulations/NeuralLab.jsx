import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {ResourceState,Select,Slider,useResource} from '../components/ui';
import {mechanisms} from '../data/architectures';
import Equation from '../components/Equation';
import {DatasetView} from '../laboratories/Recorded';
import {adam,archivedNetwork,associativeModel,chronos,isHidden,pattern,storePattern} from './neuralModels';
import {labContent} from './neuralContent';
import './simulation.css';

const PhaseSpace=lazy(()=>import('../graphics/MathSpace').then(module=>({default:module.PhaseSpace})));
const AdamSpace=lazy(()=>import('../graphics/MathSpace').then(module=>({default:module.AdamSpace})));

const networks = new Set(['NEXUS','FRACTA']);
const memories = new Set(['RATE-S','EQUINOX-S']);

function SpikeScene({model,state,target,setTarget}) {
  const points=model.nodes.map(([x,y])=>[25+x*750,24+y*400]);
  const recent=new Map(state.pulses.map(event=>[event.i,event.time]));
  return <svg viewBox="0 0 800 450" className="live-graphics" aria-label="Interactive spiking network">
    {model.weights.flatMap((row,to)=>row.map((weight,from)=>{
      if(!weight)return null;
      const [x,y]=points[from], [endX,endY]=points[to];
      const hot=recent.has(from);
      return <line key={from+':'+to} x1={x} y1={y} x2={endX} y2={endY}
        stroke={weight>0?'#83dfce':'#f3ab99'} opacity={hot?.7:.16} strokeWidth={hot?2.2:1}/>;
    }))}
    {points.map(([x,y],i)=>{
      const size=points.length===3?36:9;
      const level=Math.max(0,Math.min(1,(state.voltage[i]+80)/25));
      return <g key={i} transform={`translate(${x},${y})`} onClick={()=>setTarget(i)}
         className="live-node" aria-label={`Cell ${i+1}`} role="button" tabIndex={i===target?0:-1}
         onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setTarget(i);}}}>
        <circle r={size+5} fill="#152c36" stroke={i===target?'#ffd1a6':'#678e96'}/>
        <circle r={size*level} fill={recent.has(i)?'#ffcf9a':'#86dfcd'}/>
        {points.length===3&&<text y={size+26} textAnchor="middle" fill="#e0efea" fontSize="16">Cell {i+1}</text>}
      </g>;
    })}
  </svg>;
}

function TemporalScene({model,state}) {
  return <svg viewBox="0 0 800 450" className="live-graphics" role="img" aria-label="Four rotating temporal states">
    {state.values.map(({x,y},i)=>{
      const cx=130+i*178, cy=243-i*17;
      return <g key={i} transform={`translate(${cx},${cy})`}>
        <ellipse cy="17" rx="64" ry="70" fill="#142b36"/>
        <circle r="66" fill="#1e3d47" stroke="#6ea6ac"/>
        <circle r="44" fill="none" stroke="#587f88" strokeDasharray="2 5"/>
        <path d="M-62 0H62M0 -62V62" stroke="#608c94" opacity=".45"/>
        <line x2={x*56} y2={-y*56} stroke="#f3c4a2" strokeWidth="2"/>
        <circle cx={x*56} cy={-y*56} r="6" fill="#f8d3ad"/>
        <text y="104" textAnchor="middle" fill="#deeee8" fontSize="17">{model.scales[i]} ms</text>
      </g>;
    })}
  </svg>;
}

function MemoryScene({state,settings,complex}) {
  const code=pattern(settings.cue);
  return <div className="live-memory">
    <div><h3>Input cue</h3><div className="live-tiles">{code.map((value,i)=><span key={i} className={isHidden(i,settings.occlusion)?'unknown':value>0?'positive':'negative'}/>)}</div></div>
    <div><h3>{complex?'Oscillator readout':'Continuous activation'}</h3><div className="live-tiles">{state.rates.map((value,i)=>
      <span key={i} className={value>=0?'positive':'negative'} style={{opacity:.18+Math.min(1,Math.abs(value))*.82}}>
        {complex&&<i style={{transform:`rotate(${Math.atan2(state.values[i].y,state.values[i].x)}rad)`}}/>}
      </span>)}</div></div>
  </div>;
}

function Simulation({name,model}) {
  const content=labContent[name];
  const memory=memories.has(name);
  const controls=content.controls??[
    ['occlusion','Hidden cells',0,48,1,24,'cells','Removes direct input from this many cells.'],
    ['feedback','Recall feedback',0,1,.05,.85,'','Scales the learned field driving the hidden cells. Set it to zero to compare.'],
    ...(name==='EQUINOX-S'?[['frequency','Rotation frequency',4,24,1,12,'Hz','Changes the rotation of every complex state.']]:[]),
  ];
  const [settings,setSettings]=useState(()=>({
    cue:'cross',
    ...Object.fromEntries(controls.map(([key,,,,,initial])=>[key,initial])),
  }));
  const [state,setState]=useState(model.reset);
  const [running,setRunning]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [target,setTarget]=useState(0);
  const [evidence,setEvidence]=useState(false);
  const [spatial,setSpatial]=useState(true);
  const splitControls=networks.has(name)?0:memory?1:controls.length;
  const renderControl=([key,label,min,max,step,,unit,explanation])=><div key={key}>
    <Slider label={label} min={min} max={max} step={step} value={settings[key]} onChange={value=>setSettings(v=>({...v,[key]:value}))}>{settings[key]} {unit}</Slider>
    <p>{explanation}</p>
  </div>;
  const scene=useRef(null);
  const visible=useRef(true);
  const remaining=useRef(0);
  const inputs=useRef(null);
  inputs.current={settings,target};
  const burstLength=model.kind==='spikes'?Math.round(12/model.dt):25;

  function advance(previous,steps,burst) {
    const {settings,target}=inputs.current;
    let next=previous;
    for(let i=0;i<steps;i++)next=model.step(next,settings,target,i<burst);
    return next;
  }
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting;});
    observer.observe(scene.current);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!running)return;
    const timer=setInterval(()=>{
      if(document.hidden||!visible.current)return;
      const steps=model.dt===.1?10:3;
      const burst=remaining.current;
      remaining.current=Math.max(0,burst-steps);
      setState(previous=>advance(previous,steps,burst));
    },40);
    return ()=>clearInterval(timer);
  },[model,running]);
  const code=memory?pattern(settings.cue):null;
  const retained=state.values&&model.kind==='temporal'?state.values.map(({x,y})=>Math.hypot(x,y)):null;
  const hidden=memory?code.filter((_,i)=>isHidden(i,settings.occlusion)).length:0;
  const restored=memory?state.rates.filter((value,i)=>isHidden(i,settings.occlusion)&&Math.abs(value)>.01&&Math.sign(value)===code[i]).length:0;
  const reading=memory?`${restored} / ${hidden}`:retained?retained[3].toFixed(3):`${state.count}`;
  const label=memory?'Hidden bits matching the selected pattern':retained?'320 ms state amplitude':'Total spikes';
  let observation;
  if(memory)observation=`${state.stored} writes to memory. ${restored} of ${hidden} hidden cells currently match the selected pattern. A dim cell has weak activation.`;
  else if(retained)observation=`Amplitude from shortest to longest timescale is ${retained.map(v=>v.toFixed(3)).join(', ')}. The 320 ms state generally changes more slowly than the 10 ms state.`;
  else observation=`Cell ${target+1} is at ${state.voltage[target].toFixed(1)} mV with ${state.current[target].toFixed(3)} nA of recurrent current. A spike occurs at −55 mV, then the cell resets to −70 mV.`;
  const diagram=retained?<TemporalScene state={state} model={model}/>:
    <SpikeScene state={state} model={model} target={target} setTarget={setTarget}/>;
  const spatialAvailable=name==='ADAM'||name==='CHRONOS';
  const spatialScene=retained?<PhaseSpace temporal values={state.values} tick={state.time} fallback={diagram}/>:
    <AdamSpace model={model} state={state} target={target} setTarget={setTarget} fallback={diagram}/>;
  return <section id="live-neural-lab" tabIndex={-1} className="osc-lab neural-live">
    <header className="osc-intro"><span className="mode">{content.scope}</span><h2>{content.question}</h2><p>{content.intro}</p></header>
    <div className="osc-layout">
      <div className="osc-scene live-scene" ref={scene}>
        <div className="live-hud"><span>{name}</span><span>{running?'Running':'Paused'} · {state.time.toFixed(1)} ms</span></div>
        {memory?<MemoryScene state={state} settings={settings} complex={name==='EQUINOX-S'}/>:
          spatial&&spatialAvailable?<Suspense fallback={diagram}>{spatialScene}</Suspense>:diagram}
        <div className="live-reading"><strong>{reading}</strong><span>{label}</span></div>
      </div>
      <div className="osc-controls">
        {spatialAvailable&&<>
          <button className="secondary" onClick={()=>setSpatial(value=>!value)}>{spatial?'Show 2D diagram':'Show spatial diagram'}</button>
          {spatial&&<p>{retained
            ?`The discs show ${model.scales.slice(0,-1).join(', ')} and ${model.scales.at(-1)} ms states from left to right. Trails show recent positions.`
            :'Electrode height follows membrane voltage. A travelling bead marks a recent simulated spike.'}</p>}
        </>}
        {memory&&<Select label="Cue pattern" value={settings.cue} onChange={cue=>setSettings(v=>({...v,cue}))}>
          <option value="cross">Cross</option><option value="frame">Frame</option></Select>}
        {model.kind==='spikes'&&<Select label="Stimulated cell" value={target} onChange={value=>setTarget(Number(value))}>
          {model.nodes.map((_,i)=><option key={i} value={i}>Cell {i+1}</option>)}</Select>}
        {controls.slice(0,splitControls).map(renderControl)}
        <button className="primary" onClick={()=>{
          if(memory)setState(s=>({...s,matrix:storePattern(s.matrix,code),stored:s.stored+1}));
          else {remaining.current=burstLength;setState(s=>advance(s,1,1));remaining.current-=1;}
        }}>{memory?'Store pattern':'Send pulse'}</button>
        <div className="actions live-transport">
          <button className="secondary" onClick={()=>setRunning(v=>!v)}>{running?'Pause':'Resume'}</button>
          <button className="secondary" onClick={()=>{setRunning(false);const burst=remaining.current;remaining.current=Math.max(0,burst-1);setState(s=>advance(s,1,burst));}}>Step</button>
          <button className="secondary" onClick={()=>{setRunning(false);remaining.current=0;setState(model.reset());}}>Reset</button>
        </div>
        <p data-testid="neural-observation" className="live-observation">{observation}</p>
        {splitControls<controls.length&&<details className="exhibit-settings">
          <summary>{memory?'Recall settings':'Stimulus settings'}</summary>
          {controls.slice(splitControls).map(renderControl)}
        </details>}
      </div>
    </div>
    <details><summary>Explore the mathematics</summary><Equation>{mechanisms[content.mechanism][1]}</Equation><p>{mechanisms[content.mechanism][2]}</p>
      {memory&&<p>A separate 64 by 64 matrix learns the selected bipolar pattern using the Storkey local-field update. Visible bits keep their external drive, and missing bits receive tanh of the learned field. {name==='EQUINOX-S'?'The browser uses an illustrative ring and projects each complex state onto a reference phase for constant input. The frozen experiment uses a calibrated activity encoder.':'The browser applies a 20 ms leak to the rate state.'}</p>}
      {name==='CHRONOS'&&<p>This isolated population uses four representative leak constants and a common rotation rate. Recurrent coupling is set to zero.</p>}
      <p>Each step advances {model.dt} ms of model time. Continuous playback displays several steps per frame.</p>
    </details>
    <details onToggle={event=>{if(event.currentTarget.open)setEvidence(true);}}><summary>Research evidence</summary>{evidence&&<DatasetView id={content.evidence}/>}</details>
  </section>;
}

export default function NeuralLab({name}) {
  const evidence=labContent[name].evidence;
  const data=useResource(networks.has(name)?`data/${evidence}.json`:null);
  const model=useMemo(()=>{
    if(networks.has(name))return data.data?archivedNetwork(data.data.data):null;
    if(memories.has(name))return associativeModel(name==='EQUINOX-S');
    return name==='ADAM'?adam:chronos;
  },[name,data.data]);
  return model?<Simulation model={model} name={name}/>:<ResourceState resource={data}/>;
}
