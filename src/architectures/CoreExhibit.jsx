import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {percent,route} from '../data/catalog';
import {Icon,ResourceState,Select,useResource} from '../components/ui';
import {Coordinates} from '../components/figures';
import Equation from '../components/Equation';
import {playSound,readAudio} from '../audio';
import {useEngine} from '../engines/useEngine';
import Pathway from './Pathway';
import {cores} from './topology';
import {coreDescriptors,coreModelPath,inputs,observeSpark} from './coreTelemetry';
import {equationFor,inspection} from './inspection';
import reference from './reference-art.json';

const CoreSpatial=lazy(()=>import('../graphics/CoreSpatial'));
const STEP_MS=780;
const RECORD_MS=480;
const sampleFields={chronos:'chronos',equinox:'equinox',rate:'rate',fusion:'native'};
const explain=stage=>stage<0?'Send an input to begin.':`Processing stage ${stage+1}`;

function signedValues(sample,id){
  if(!sample)return null;
  if(id==='memory'||id==='gate')return sample.association?.value?.forwarded??null;
  if(id==='adam'&&sample.spikes?.status==='available'){
    const values=new Array(sample.spikes.value.units).fill(0);
    for(const {unit} of sample.spikes.value.events)values[unit]=1;
    return values;
  }
  if(id==='chronos'||id==='equinox')return sample.oscillators?.[id]?.value?.amplitude??null;
  return sample.neural[sampleFields[id]]??null;
}

function Sample({sample,id}){
  const state=sample?.neural?.[sampleFields[id]];
  const osc=sample?.oscillators?.[id]?.value;
  const memory=(id==='memory'||id==='gate')?sample?.association?.value:null;
  const spikes=id==='adam'?sample?.spikes?.value:null;
  if(!state&&!osc&&!memory&&!spikes)return <p>No internal sample for this stage was exported in this recording.</p>;
  return <>
    {state&&<Coordinates values={state} title={id==='fusion'?'Recorded native fused representation':'Recorded native activation'}/>}
    {osc&&<><Coordinates values={osc.amplitude} title="Amplitude by unit"/><Coordinates values={osc.phase_radians} title="Phase by unit (radians)"/></>}
    {memory&&<><p>Recall was {memory.accepted?'accepted':'bypassed'}.</p><Coordinates values={memory.forwarded} title="Forwarded bipolar code"/></>}
    {spikes&&<figure className="core-raster"><svg viewBox="0 0 240 130" role="img" aria-label="Recorded ADAM spike events by tick and unit">
      {spikes.events.map(({tick,unit})=><circle key={`${tick}-${unit}`} cx={10+tick*10} cy={10+unit*4} r="2.6"/>)}
    </svg><figcaption>{spikes.events.length} spikes · {spikes.units} units · {spikes.ticks} ticks at {spikes.dt_ms} ms</figcaption></figure>}
  </>;
}

export default function CoreExhibit({architecture,item,note}){
  const core=cores[architecture];
  const graph=useRef(null);
  const viewport=useRef(null);
  const [stage,setStage]=useState(-1);
  const [selected,setSelected]=useState('input');
  const [mode,setMode]=useState('guide');
  const [diagram,setDiagram]=useState(false);
  const [exploded,setExploded]=useState(false);
  const [focusSelected,setFocusSelected]=useState(false);
  const [spark,setSpark]=useState(Object.keys(inputs)[0]);
  const [result,setResult]=useState(null);
  const topology=useResource(mode==='guide'&&!diagram?coreModelPath(architecture):null);
  const specs=useMemo(()=>topology.data?coreDescriptors(topology.data):null,[topology.data]);
  const showSpatial=mode==='guide'&&!diagram;
  const [guided,setGuided]=useState(true);
  const [playing,setPlaying]=useState(false);
  const [speed,setSpeed]=useState(1);
  const [sampleIndex,setSampleIndex]=useState(0);
  const [symbol,setSymbol]=useState('object:0');
  const [frame,setFrame]=useState(null);
  const progress=useRef(0);
  const guideDone=useRef(false);
  const id=architecture==='AEON'?'synthesis-workbench':'mnem-clean';
  const recording=useResource(mode==='measured'?`data/${id}.json`:null);
  const models=useResource(mode==='browser'?'models/relay.json':null);
  const engine=useEngine();
  const trace=recording.data?.data;
  const run=architecture==='AEON'?trace?.[0]:trace?.runs.find(row=>row.architecture===architecture&&row.arm==='full');
  const samples=(run?.native_observations??run?.continuous_native_events)?.flatMap(event=>event.native_digit_endpoints)??[];
  const sample=samples[sampleIndex];
  const node=core.nodes.find(node=>node.id===selected);
  const [what,why,input,inside,output,mechanism]=inspection[selected];
  const equation=equationFor(selected,architecture,mechanism);

  useEffect(()=>{
    if(!playing||mode==='browser')return;
    const svg=graph.current;
    const byId=new Map(core.nodes.map(node=>[node.id,node]));
    const paths=[...(svg?.querySelectorAll('[data-pulse]')??[])].map(pulse=>{
      const edge=core.links[Number(pulse.dataset.pulse)];
      const path=pulse.parentNode.querySelector('.pipe-inner');
      return {pulse,path,length:path.getTotalLength(),to:byId.get(edge.to).stage,from:byId.get(edge.from).stage};
    });
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let onscreen=false,raf=0,last=0;
    const queue=()=>{if(onscreen&&!document.hidden&&!raf)raf=requestAnimationFrame(tick);};
    function tick(now){
      raf=0;
      const elapsed=last?Math.min(now-last,44):0;
      last=now;
      progress.current+=elapsed*speed;
      const time=progress.current/(mode==='guide'?STEP_MS:RECORD_MS);
      if(mode==='guide'){
        setStage(Math.min(9,Math.floor(time)));
        for(const {pulse,path,length,to,from} of paths){
          const fraction=(time-from)/(to-from);
          const show=!reduced.matches&&fraction>=0&&fraction<1;
          pulse.setAttribute('visibility',show?'visible':'hidden');
          if(show){const point=path.getPointAtLength(fraction*length);pulse.setAttribute('cx',point.x);pulse.setAttribute('cy',point.y);}
        }
      }else setSampleIndex(Math.min(samples.length-1,Math.floor(time)));
      if(time>=(mode==='guide'?9:samples.length-1)){
        guideDone.current=true;setPlaying(false);playSound(readAudio(),'confirm');return;
      }
      queue();
    }
    const observer=new IntersectionObserver(([entry])=>{
      onscreen=entry.isIntersecting;last=0;
      if(!onscreen){cancelAnimationFrame(raf);raf=0;}else queue();
    });
    observer.observe(viewport.current);
    const visibility=()=>{last=0;queue();};
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      observer.disconnect();cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange',visibility);
      if(guideDone.current||!svg?.isConnected)paths.forEach(({pulse})=>pulse.setAttribute('visibility','hidden'));
    };
  },[playing,mode,speed,samples.length,core,showSpatial]);

  function hidePulses(){graph.current?.querySelectorAll('[data-pulse]').forEach(pulse=>pulse.setAttribute('visibility','hidden'));}
  function reset(){
    setPlaying(false);progress.current=0;guideDone.current=false;setStage(-1);setSampleIndex(0);setFrame(null);setResult(null);engine.cancel();hidePulses();
  }
  function start(){
    reset();
    if(showSpatial&&topology.data)setResult(observeSpark(structuredClone(topology.data),spark));
    setStage(0);setPlaying(true);playSound(readAudio(),'start');
  }
  function play(){
    if(playing){setPlaying(false);return;}
    if(guideDone.current){progress.current=0;guideDone.current=false;setSampleIndex(0);setStage(0);}
    else if(mode==='guide'&&stage<0)setStage(0);
    setPlaying(true);
  }
  function step(){
    hidePulses();setPlaying(false);
    const next=mode==='guide'?Math.min(stage+1,9):Math.min(sampleIndex+1,samples.length-1);
    progress.current=next*(mode==='guide'?STEP_MS:RECORD_MS);
    guideDone.current=next===(mode==='guide'?9:samples.length-1);
    if(mode==='guide')setStage(next);else setSampleIndex(next);
  }
  async function compute(){
    setFrame(await engine.run('replayMemory',[models.data.models[architecture],[symbol],'persistent']));
  }
  function focusComponent(id) {
    setSelected(id);
    const svg=graph.current;
    const component=core.nodes.find(node=>node.id===id);
    const viewport=svg?.parentElement;
    if(viewport&&viewport.scrollWidth>viewport.clientWidth){
      const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
      viewport.scrollTo({left:component.x/1200*svg.clientWidth-viewport.clientWidth/2,behavior});
    }
  }
  const group=architecture==='AEON'?'TRINITY-S':'AEON';
  const cue=Object.entries(core.guides).filter(([key])=>Number(key)<=stage).at(-1)?.[1];
  return <section className="core-exhibit">
    <div className="core-toolbar">
      <div className="core-modes" aria-label="Architecture display mode">
        {[['guide','Signal flow'],['measured','Measured activity'],['browser','Browser input']].map(([key,label])=>
          <button key={key} aria-pressed={mode===key} className="secondary small"
            onClick={()=>{reset();setMode(key);}}>{label}</button>)}
      </div>
      <span className="mode">{mode==='guide'?(showSpatial?'Explanatory pathways · checkpoint-derived core activity':'Explanatory signal flow'):mode==='measured'?'Recorded native observations':'Checkpoint-derived browser representation'}</span>
    </div>
    {!showSpatial&&<p className="core-scroll-hint">Scroll sideways to follow the full pathway.</p>}
    <div className="core-stage">
      {mode==='guide'&&<div className="exhibit-canvas-controls spatial-switches">
        <button className="secondary small" aria-pressed={showSpatial} onClick={()=>setDiagram(false)}>Spatial view</button>
        <button className="secondary small" aria-pressed={!showSpatial} onClick={()=>setDiagram(true)}>2D diagram</button>
        {showSpatial&&<>
          <button className="secondary small" aria-pressed={focusSelected} onClick={()=>setFocusSelected(v=>!v)}>Focus selected</button>
          <button className="secondary small" aria-pressed={exploded} onClick={()=>setExploded(v=>!v)}>Separate layers</button>
        </>}
      </div>}
      <div className="core-viewport" ref={viewport} tabIndex={showSpatial?undefined:0} aria-label={showSpatial?undefined:'Scrollable architecture diagram'}>
        {showSpatial?(specs?<Suspense fallback={<div className="architecture-canvas exhibit-canvas"/>}>
          <CoreSpatial core={core} specs={specs} traces={result?.traces} selected={selected} choose={id=>{setSelected(id);setFocusSelected(true);}}
            stage={stage} progress={progress} playing={playing} exploded={exploded} focusSelected={focusSelected}/>
        </Suspense>:<div className="architecture-canvas"><ResourceState resource={topology}/></div>):<Pathway ref={graph} architecture={architecture} core={core} stage={mode==='guide'?stage:-1}
          selected={selected} choose={setSelected} measured={mode==='measured'?id=>signedValues(sample,id):undefined}/>}
      </div>
      <div className="core-key"><span><i className="tone-time"/> Temporal</span><span><i className="tone-osc"/> Complex state</span>
        <span><i className="tone-memory"/> Association</span><span><i className="tone-fusion"/> Fusion</span><span><i className="tone-output"/> Readout</span></div>
    </div>
    <div className="core-controls">
      {mode!=='browser'&&<div className="actions">
        {showSpatial&&<Select label="Integrated spark input" value={spark} onChange={setSpark}>
          {Object.keys(inputs).map(value=><option key={value}>{value}</option>)}</Select>}
        {mode==='guide'&&<button className="primary" disabled={showSpatial&&!specs} onClick={start}>
          <Icon name="pulse"/> {showSpatial?'Send Spark':'Send a signal'}</button>}
        <button className="secondary" onClick={play} disabled={mode==='measured'&&!samples.length}>{playing?'Pause':'Play'}</button>
        <button className="secondary" onClick={step} disabled={mode==='measured'&&!samples.length}>Step</button>
        <button className="secondary" onClick={reset}>Reset</button>
        <Select label="Playback speed" value={speed} onChange={value=>setSpeed(Number(value))}>{[.5,1,2].map(x=><option key={x} value={x}>{x}×</option>)}</Select>
      </div>}
      {showSpatial&&<p className="exhibit-canvas-note">Spline timing illustrates the original SVG pathways. The spheres show computed EDEN-checkpoint states. {architecture==='TRINITY-S'&&'This uses the archived survival readout. The original symbol-prediction schematic remains available.'}</p>}
      {showSpatial&&result&&<p data-testid="integrated-spark-result" className="exhibit-canvas-note">
        Computed EDEN action scores (N / E / S / W) · {result.output.map(value=>value.toFixed(4)).join(' / ')}
      </p>}
      {mode==='guide'&&<div className="core-guide"><p role="status">{guided?(cue??'Follow one observation through the original pathways.'):explain(stage)}</p>
        <button className="secondary small" onClick={()=>setGuided(value=>!value)}>{guided?'Explore freely':'Show guided explanation'}</button>
        {guided&&<a href={route('architectures',group)}>Follow the same idea in {group} <Icon name="diagonal" size={14}/></a>}
      </div>}
      {mode==='measured'&&(recording.data?<p role="status">Recorded observation endpoint {sampleIndex+1} of {samples.length} · symbol {sample?.symbol}. Component styling reflects available values for this endpoint. Playback uses observation order.</p>:<ResourceState resource={recording}/>)}
      {mode==='browser'&&(models.data?<><div className="actions">
        <Select label="Supported input frame" value={symbol} onChange={value=>{engine.cancel();setSymbol(value);setFrame(null);}}>
          {['object:0','object:1','cue:0','cue:1'].map(value=><option key={value}>{value}</option>)}
        </Select><button className="primary" disabled={engine.busy} onClick={compute}>Process input frame</button>
      </div>
      <p>This runs the existing browser adapter on a checkpoint-derived frame. Its output is a fresh native vector with the research-preview memory readout.</p>
      {engine.error&&<p role="alert">{engine.error}</p>}
      {frame&&<div aria-live="polite">
        <p><strong>{frame.frames[0].id}</strong> · {frame.frames[0].id.startsWith('object:')?
          `Object readout ${frame.object.indexOf(Math.max(...frame.object))} · leading score ${percent(Math.max(...frame.object))}`:
          `Cue readout ${frame.cue.map(percent).join(' / ')} · ${frame.writes} memory write${frame.writes===1?'':'s'}`}</p>
        <Coordinates values={frame.frames[0].native} title="Checkpoint-derived native representation"/>
      </div>}</>:<ResourceState resource={models}/>)}
    </div>
    <div className="core-inspector">
      <div><Select label="Inspect component" value={selected} onChange={focusComponent}>
        {core.nodes.map(node=><option key={node.id} value={node.id}>{node.label}</option>)}
      </Select>
      {['equinox','chronos','rate','memory','adam'].includes(selected)&&<p><a className="button secondary small" href={route('architectures',({equinox:'EQUINOX',chronos:'CHRONOS',rate:'RATE-S',memory:'RATE-S',adam:'ADAM'})[selected])}>Experiment with this mechanism</a></p>}
      <p className="mode">{node.subtitle}</p><h2>{node.label}</h2><p>{what}</p></div>
      <div key={selected} className="core-explanation">
        {mode==='measured'&&sample&&<Sample sample={sample} id={selected}/>}
        <dl><div><dt>Why it is here</dt><dd>{why}</dd></div><div><dt>Input</dt><dd>{input}</dd></div><div><dt>Inside</dt><dd>{inside}</dd></div><div><dt>Output</dt><dd>{output}</dd></div></dl>
        <details><summary>Mathematics and dimensions</summary>{equation?<><Equation>{equation[0]}</Equation><p>{equation[1]}</p></>:<p>This input or assembly stage is specified by the representation above.</p>}</details>
        <details><summary>Implementation and evidence</summary>
          <p><code>{item.source}</code></p><p>{note.motivation}</p><p>{note.limits}</p>
          <p><a href={route('laboratory','recordings',id)}>Open native recording and provenance</a> · <a href={route('benchmark','THK')}>Compare benchmark controls</a></p>
          <p className="checksum">Original SVG SHA-256 <code>{reference[architecture].sha256}</code></p>
        </details>
      </div>
    </div>
  </section>;
}
// done
