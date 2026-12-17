import {lazy,Suspense,useEffect,useState} from 'react';
import {ResourceState,Select,Slider,Table,useResource} from '../components/ui';
import {asset} from '../data/catalog';
import {useEngine} from '../engines/useEngine';
import './simulation.css';

const EdenWorld=lazy(()=>import('../graphics/EdenWorld'));

const directions=['North','East','South','West'];
const frozen=['AEON','AEON-S','AEON-S2-K1','AEON-S2-K5','ADAM'];
const experimental=['NEXUS','FRACTA','EQUINOX','EQUINOX-S','RATE-S','CHRONOS'];
const modes={
 browser:'Live browser simulation · checkpoint-derived',
 native:'Native Python execution · optional local engine',
 recorded:'Recorded playback · original Python sessions',
};

function World({frame,walls,speed}){
 return <div className="eden-world">
  <div className="eden-world-grid" role="img" aria-label={`EDEN world, agent at row ${frame.position[0]+1}, column ${frame.position[1]+1}`}>
   {Array.from({length:49},(_,i)=>{
    const row=Math.floor(i/7), col=i%7;
    const has=([r,c])=>r===row&&c===col;
    const kind=walls.some(has)?'wall':frame.food.some(has)?'food':'ground';
    return <div key={i} className={`world-cell world-${kind}`}>{kind==='food'?'✦':''}</div>;
   })}
   <div className="world-agent" style={{'--row':frame.position[0],'--col':frame.position[1],
    '--travel':`${Math.min(205,700/speed)}ms`}} aria-hidden="true"><span>◉</span></div>
  </div>
 </div>;
}

export default function Autonomous(){
 const engine=useEngine();
 const worlds=useResource('models/eden-worlds.json');
 const [mode,setMode]=useState('browser');
 const [architecture,setArchitecture]=useState('AEON');
 const [seed,setSeed]=useState('47000');
 const [recording,setRecording]=useState('AEON');
 const [episode,setEpisode]=useState(null);
 const [index,setIndex]=useState(0);
 const [playing,setPlaying]=useState(false);
 const [speed,setSpeed]=useState(4);
 const [food,setFood]=useState(18);
 const [results,setResults]=useState({});
 const isRecorded=mode==='recorded';
 const original=frozen.includes(architecture);
 const provenance=original?'Original frozen EDEN policy':
  architecture==='TRINITY-S'?'Archived EDEN-0007 policy':'Post-v0.1 experimental readout';
 const recordings=useResource(isRecorded?'models/eden-recordings.json':null);
 const resource=isRecorded?recordings:worlds;
 const world=isRecorded?recordings.data?.[recording]?.initial:worlds.data?.[seed];
 const initial=episode?.initial??world;
 const complete=episode!==null&&index===episode.steps.length;
 const advancing=playing&&episode!==null&&!complete;
 const frame=index?episode.steps[index-1]:initial;
 const worldFallback=frame?<World frame={frame} walls={initial.walls} speed={speed}/>:null;
 const counts=[0,0,0,0];
 for(let i=0;i<index;i++) counts[episode.steps[i].action]++;

 useEffect(()=>{
  if(!advancing)return;
  const timer=setInterval(()=>{
   if(!document.hidden)setIndex(i=>Math.min(i+1,episode.steps.length));
  },1000/speed);
  return ()=>clearInterval(timer);
 },[advancing,episode,speed]);

 const key=`${mode}/${seed}/${food}`;
 useEffect(()=>{
  if(!complete||isRecorded)return;
  const last=episode.steps.at(-1)??episode.initial;
  setResults(all=>({...all,[key]:{...all[key],[episode.architecture]:{
   Architecture:episode.architecture, 'Survival steps':episode.steps.length,
   Energy:last.energy.toFixed(1), 'Food collected':last.foodEaten-episode.initial.foodEaten,
   Actions:episode.steps.length, 'Termination reason':episode.termination,
  }}}));
 },[complete,episode,isRecorded,key]);

 function reset(){
  engine.cancel();
  setPlaying(false);
  setIndex(0);
  setEpisode(null);
 }
 function change(set,value){
  reset();
  set(value);
 }
 async function start(){
  reset();
  let result;
  if(isRecorded) result=recordings.data?.[recording];
  else if(mode==='native'){
   result=await engine.run('autonomous',{architecture,seed:Number(seed),food_energy:food},'autonomous',8766);
  }else{
   const url=new URL(asset(`models/eden-${architecture.toLowerCase()}.json`),location.href).href;
   result=await engine.run('eden',[url,world,Number(seed),food]);
  }
  if(result){setEpisode(result);setPlaying(true);}
 }

 return <section className="osc-lab eden-live">
  <div className="osc-intro"><span className="mode">{modes[mode]}</span><h2>Can an agent keep going?</h2>
   <p>The agent sees nearby food and obstacles and uses its policy to choose each move. Adult learning is disabled.</p>
  </div>
  <div className="eden-selectors">
   {isRecorded?<Select label="Recorded session" value={recording} onChange={value=>change(setRecording,value)}>
    {frozen.map(name=><option key={name} value={name}>{name} · world 47000</option>)}
    <option value="continuation">AEON · original checkpoint continuation</option>
   </Select>:<Select label="EDEN architecture" value={architecture} onChange={value=>change(setArchitecture,value)}>
    <optgroup label="Original frozen EDEN policies">{frozen.map(name=><option key={name}>{name}</option>)}</optgroup>
    <optgroup label="Archived EDEN-0007 policy" disabled={mode==='native'}><option>TRINITY-S</option></optgroup>
    <optgroup label="Post-v0.1 experimental readouts" disabled={mode==='native'}>
     {experimental.map(name=><option key={name}>{name}</option>)}
    </optgroup>
   </Select>}
   <Select label="Execution mode" value={mode} onChange={value=>change(setMode,value)}>
    {Object.entries(modes).map(([id,label])=><option key={id} value={id} disabled={id==='native'&&!original}>{label}</option>)}
   </Select>
   {!isRecorded&&<Select label="World seed" value={seed} onChange={value=>change(setSeed,value)}>
    {Object.keys(worlds.data??{}).map(value=><option key={value}>{value}</option>)}
   </Select>}
  </div>
  <div className="osc-layout">
   {frame?<Suspense fallback={worldFallback}>
    <EdenWorld frame={frame} walls={initial.walls} speed={speed} fallback={worldFallback}/>
   </Suspense>:<ResourceState resource={resource}/>}
   <div className="osc-controls"><h3>Observe a lifetime</h3>
    {isRecorded&&<p>These decisions were computed by Python and saved for playback.</p>}
    {!isRecorded&&<p>{provenance}</p>}
    <div className="actions">
     <button className="primary" disabled={!world||engine.busy} onClick={start}>{engine.busy?'Computing…':'Start'}</button>
     <button className="secondary" disabled={!episode||complete} onClick={()=>setPlaying(!playing)}>{advancing?'Pause':'Resume'}</button>
     <button className="secondary" onClick={reset}>Reset</button>
    </div>
    {engine.error&&<p role="alert">{engine.error}</p>}
    {frame&&<div className="eden-stats">
     <p>Energy <strong>{frame.energy.toFixed(1)}</strong> / 100</p>
     <p>Survival duration <strong>{frame.age-initial.age}</strong> steps</p>
     <p>Food collected <strong>{frame.foodEaten-initial.foodEaten}</strong></p>
     <p>Actions taken <strong>{index}</strong></p>
     <p>{index?`Chose ${directions[frame.action]}${frame.ate?' and ate food':''}`:'Ready'}</p>
     <p>Food sensed {frame.observation.slice(0,4).map((v,i)=>v?directions[i]:null).filter(Boolean).join(', ')||'none'}</p>
     <p role="status">{complete?episode.termination:index?'Episode in progress':'Ready to start'}</p>
     {episode&&!complete&&<button className="secondary small" onClick={()=>{setPlaying(false);setIndex(episode.steps.length);}}>Show final result</button>}
     {index>0&&<details><summary>Actions by direction</summary>
      <ul>{directions.map((direction,i)=><li key={direction}>{direction} {counts[i]}</li>)}</ul>
     </details>}
    </div>}
    <details className="exhibit-settings"><summary>World and playback settings</summary>
     {!isRecorded&&<><Slider label="Food energy" min={6} max={24} value={food} onChange={value=>change(setFood,value)}>{food} energy</Slider>
      <p>Energy gained when the agent eats.</p></>}
     <Slider label="Playback speed" min={1} max={24} value={speed} onChange={setSpeed}>{speed} steps/s</Slider>
    </details>
   </div>
  </div>
  {mode==='native'&&<details open><summary>Start the local engine</summary>
   <p>Run this from the website checkout with the research checkout beside it. The default local frontend origin is http://127.0.0.1:5173.</p>
   <code className="block-code">OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 ../Genesis/.venv/bin/python -m local_engine.server ../Genesis --port 8766</code>
  </details>}
  {!isRecorded&&results[key]&&<section className="result-section">
   <h3>Same world comparison</h3><p>World {seed}, {food} energy per food item. Each row is one finished run. Training and initial neural state differ by checkpoint.</p>
   <Table caption="EDEN survival comparison" rows={Object.values(results[key])}
    columns={['Architecture','Survival steps','Energy','Food collected','Actions','Termination reason']}/>
  </section>}
  <details><summary>Policy provenance and comparison limits</summary>
   <p>Browser Start computes a new lifetime in a Web Worker, then shows the computed steps at the chosen speed. The browser ports the frozen numerical policies and EDEN food, collision, sensing and energy rules. Six world seeds carry NumPy-compatible random streams.</p>
   <p>Matched runs begin with 60 energy, six food items and a 300-step age limit. Juvenile support is disabled. AEON variants carry recurrent and associative state from age-600 checkpoints trained with brain seed 46 in world 47000. ADAM uses archived EDEN-0005C juvenile weights from brain seed 42 and world 45000, with fresh electrical state. AEON routes sensory features in parallel. AEON-S uses a serial memory pathway. AEON-S2 uses gated serial processing with one or five presentations. These individual runs cannot establish model superiority.</p>
   <p>TRINITY-S here uses the archived EDEN-0007 common controller and serial TRINITY core. NEXUS, FRACTA, EQUINOX, EQUINOX-S, RATE-S, and CHRONOS carry new movement readouts fitted to the same teacher demonstrations. Each experimental readout acts on its own core's activity. Only the original frozen agents are exposed through the optional local Python service.</p>
   <p><a href={asset('models/eden-extension-evidence.json')} download>Download the post-v0.1 held-out results</a></p>
   {episode&&<p>{episode.checkpoint.kind??'Checkpoint'} <code className="checksum">{episode.checkpoint.path} · SHA-256 {episode.checkpoint.sha256}</code></p>}
  </details>
 </section>;
}
