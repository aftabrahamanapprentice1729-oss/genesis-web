import {lazy,Suspense,useState} from 'react';
import {asset, route, percent} from '../data/catalog';
import {Coordinates, Bars} from '../components/figures';
import {Download, Icon, ResourceState, Select, Slider, Table, useResource} from '../components/ui';
import {RunButton, Segments, Timeline} from '../motion';
import {useEngine} from '../engines/useEngine';
import {playSound, readAudio} from '../audio';

const BranchSpace=lazy(()=>import('../graphics/BranchSpace'));
const alphabet = n => Array.from({length:n},(_,i)=>i);
const armOptions = [['persistent','Frame-aware persistence'],['slow_decay','Slow decay'],['always_write','Always write']];
const labCommand = 'OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 ../Genesis/.venv/bin/python -m local_engine.server ../Genesis';
const pathName = actions => actions.map(x => x ? 'B' : 'A').join(' · ');

export function MemoryState({memory, title='Native frame and persistent value'}) {
  const [index,setIndex] = useState(0);
  const slot = memory.frames[Math.min(index,memory.frames.length-1)];
  return <section className="result-section">
    <h3>{title}</h3>
    <Timeline length={memory.frames.length} index={Math.min(index,memory.frames.length-1)} setIndex={setIndex}/>
    <p className="mono">{slot.id} · tokens [{slot.tokens.join(', ')}] · gate score {slot.gateScore.toFixed(4)} · update gate {slot.gate.toFixed(4)}</p>
    <Coordinates values={slot.native} title="Fresh-frame native representation"/>
    <Coordinates values={slot.value} title="Stored memory after the event"/>
    {!slot.value && <p>No value has been written at this step.</p>}
    <p>{memory.writes} writes · final mode scores {memory.cue.map(value=>value.toFixed(4)).join(' / ')}</p>
  </section>;
}

function Trajectory({branch, source, actual}) {
  const points = branch.symbols.map((value,i)=>[95+i*107,value]);
  const real = actual?.map((value,i)=>[95+i*107,value]);
  const y = value=>140-value*9.5;
  const p = (series, start) => [[45,start],...series].map(([x,value])=>`${x},${y(value)}`).join(' ');
  return <figure className="trajectory">
    <svg viewBox={`0 0 ${Math.max(340,105+branch.symbols.length*107)} 172`} role="img"
      aria-label={`Predicted objects ${branch.symbols.join(', ')}${actual?`. Executed objects ${actual.join(', ')}`:''}`}>
      {[0,3,6,9,11].map(value=><g key={value}><line className="gridline" x1="38" x2="99%" y1={y(value)} y2={y(value)}/><text x="20" y={y(value)+4}>{value}</text></g>)}
      <polyline points={p(points,source)} fill="none" stroke="var(--imagine)" strokeWidth="2.5"/>
      {real&&<polyline points={p(real,source)} fill="none" stroke="var(--memory)" strokeWidth="2.5" strokeDasharray="6 4"/>}
      {points.map(([x,value],i)=><g key={i}><circle cx={x} cy={y(value)} r="5" fill="var(--imagine)"/><text x={x} y="160" textAnchor="middle">{branch.actions[i]?'B':'A'}</text></g>)}
      {real?.map(([x,value],i)=><circle key={i} cx={x} cy={y(value)} r="3" fill="var(--surface)" stroke="var(--memory)" strokeWidth="2"/>)}
    </svg>
    <figcaption>Predicted object IDs {actual&&'· dashed line shows executed outcomes'}</figcaption>
  </figure>;
}

function Plans({family, result, selected, onSelect}) {
  const best = result.best.join('');
  const bestBranch = result.branches.find(branch=>branch.actions.join('')===best);
  return <div className="plan-column">
    <h3>{family}</h3>
    <strong className="reading">{pathName(result.best)}</strong>
    <p>Terminal goal mass {percent(bestBranch.score)} · {result.branches.length} evaluated prefixes</p>
    <Select label={`${family} branch`} value={selected} onChange={onSelect}>
      {result.branches.map(branch=><option key={branch.actions.join('')} value={branch.actions.join('')}>{pathName(branch.actions)} · {percent(branch.score)}</option>)}
    </Select>
  </div>;
}

export default function Relay({imagine=false,initialArchitecture}) {
  const data = useResource('models/relay.json');
  const [architecture,setArchitecture] = useState(['AEON','TRINITY-S','AEON-S2-K1'].includes(initialArchitecture) ? initialArchitecture : 'AEON');
  const [world,setWorld] = useState(0);
  const [budget,setBudget] = useState(72);
  const [memoryMode,setMemoryMode] = useState('persistent');
  const [cue,setCue] = useState(0);
  const [source,setSource] = useState(7);
  const [delay,setDelay] = useState(4);
  const [observed,setObserved] = useState(false);
  const [goal,setGoal] = useState(11);
  const [horizon,setHorizon] = useState(4);
  const [learned,setLearned] = useState(null);
  const [planned,setPlanned] = useState(null);
  const [actual,setActual] = useState(null);
  const [corrective,setCorrective] = useState(null);
  const [picked,setPicked] = useState({ridge:'',graph:''});
  const [family,setFamily] = useState('ridge');
  const [view,setView] = useState('guided');
  const [mode,setMode] = useState('browser');
  const engine = useEngine();
  if (!data.data) return <ResourceState resource={data}/>;
  const model = data.data.models[architecture];
  const environment = data.data.worlds[world];
  const frames = [cue < 0 ? 'erasure:0' : `cue:${cue}`,...alphabet(delay).map(i=>`filler:${i%2}`),`object:${source}`];
  const clearPlan = () => {engine.cancel();setPlanned(null);setActual(null);setCorrective(null);};
  const clearObservation = () => {clearPlan();setObserved(false);};
  const clearLearning = () => {clearObservation();setLearned(null);};
  const learn = async () => {
    clearLearning();
    playSound(readAudio(),'start');
    const rows = environment.rows.slice(0,budget);
    const fit = await engine.run('fitTransitions',[rows,'ridge']);
    if (fit) setLearned({rows,fit});
  };
  const run = async () => {
    setActual(null);setCorrective(null);
    const value = mode==='local'
      ? await engine.run('compare',{architecture,world,budget,frames,horizon,goal,arm:memoryMode},'compare')
      : await engine.run('compare',[model,learned.rows,frames,horizon,goal,memoryMode]);
    if (value) {
      setPlanned({result:value, goal, frames, architecture, seed:environment.seed, budget, horizon, mode, arm:memoryMode});
      setPicked({ridge:value.ridge.best.join(''),graph:value.graph.best.join('')});setFamily('ridge');
      playSound(readAudio(),'confirm');
    }
  };
  const result = planned?.result;
  const branch = result?.[family].branches.find(item=>item.actions.join('')===picked[family]);
  const evaluator = () => new URL(asset('models/relay-evaluator.json'),window.location.href).href;
  const actualMode = cue === -1 ? 0 : cue;
  async function execute() {
    setActual(null);
    const outcome = mode === 'local'
      ? await engine.run('commit',{world,mode:actualMode,source,actions:branch.actions},'commit')
      : await engine.run('evaluate',[evaluator(),world,actualMode,source,branch.actions]);
    if (outcome) {setActual(outcome);playSound(readAudio(),'confirm');}
  }
  async function executeFeedback() {
    setCorrective(null);
    const outcome = await engine.run('feedback',[evaluator(),world,model,result[family].matrices,
      result.memory,actualMode,source,horizon,goal,family]);
    if (outcome) setCorrective({...outcome,family});
  }
  function selectBranch(next, id=picked[next]) {
    engine.cancel();
    setFamily(next);setPicked({...picked,[next]:id});setActual(null);setCorrective(null);
  }
  return <div className="instrument lab-instrument">
    <div className="instrument-title"><div><span className="mode">{mode==='local'?'Original Python engine':'Browser computation'}</span>
      <h2>{imagine?'Branching futures':'The relay workbench'}</h2></div>
      <Segments label="Detail level" options={ [['guided','Guided'],['expert','Expert']] } value={view} onChange={setView}/></div>
    <div className="lab-meta"><span className="status-dot"/>Exploratory configuration · NOESIS + MNEMOSYNE · two actions · twelve objects</div>
    <div className="stage-grid">
      <section className="stage"><h3>1. Learn from real transitions</h3>
        {view==='guided'&&<p>The model fits only the displayed training observations. The goal becomes available after the observation stage.</p>}
        <details className="exhibit-settings">
          <summary>Model and training settings</summary>
          <Select label="Architecture" value={architecture} onChange={value=>{clearLearning();setArchitecture(value);}}>
            {Object.keys(data.data.models).map(name=><option key={name}>{name}</option>)}</Select>
          <Select label="Execution mode" value={mode} onChange={value=>{clearLearning();setMode(value);}}>
            <option value="browser">Browser · checkpoint-derived frames</option><option value="local">Local Python · native frames</option></Select>
          {mode==='local'&&<details><summary>Start the local Python service</summary><code className="block-code">{labCommand}</code></details>}
          <Select label="World seed" value={world} onChange={value=>{clearLearning();setWorld(Number(value));}}>
            {data.data.worlds.map((item,i)=><option key={item.seed} value={i}>{item.seed}</option>)}</Select>
          <Slider label="Training transitions" min={1} max={72} value={budget} onChange={value=>{clearLearning();setBudget(value);}}/>
        </details>
        <button className="secondary" onClick={learn} disabled={engine.busy}>Learn transitions</button>
        {learned&&<p className="stage-status" role="status">{learned.rows.length} observed transitions fitted.</p>}
      </section>
      <section className="stage"><h3>2. Supply a delayed cue</h3>
        {view==='guided'&&<p>The cue sets a hidden mode. Intervening observations arrive before the current object.</p>}
        <Select label="Mode cue" value={cue} onChange={value=>{clearObservation();setCue(Number(value));}}>
          <option value="0">Mode 0</option><option value="1">Mode 1</option><option value="-1">Erased · evaluator uses mode 0</option></Select>
        <Slider label="Intervening observations" min={0} max={16} value={delay} onChange={value=>{clearObservation();setDelay(value);}}/>
        <Select label="Current object" value={source} onChange={value=>{clearObservation();setSource(Number(value));}}>
          {alphabet(12).map(i=><option key={i} value={i}>Object {i}</option>)}</Select>
        <Select label="Memory policy" value={memoryMode} onChange={value=>{clearObservation();setMemoryMode(value);}}>
          {armOptions.map(([id,name])=><option key={id} value={id}>{name}</option>)}</Select>
        <button className="secondary" disabled={!learned||engine.busy} onClick={()=>{setObserved(true);playSound(readAudio(),'write');}}>Present observations</button>
        {observed&&<p className="stage-status" role="status">{frames.length} frames supplied.</p>}
      </section>
      <section className="stage"><h3>3. Specify a new goal</h3>
        {view==='guided'&&<p>The external planner ranks action prefixes by learned terminal goal mass, then prefers shorter paths on ties.</p>}
        {observed ? <><Select label="Goal object" value={goal} onChange={value=>{clearPlan();setGoal(Number(value));}}>
          {alphabet(12).map(i=><option key={i} value={i}>Object {i}</option>)}</Select>
          <Slider label="Maximum horizon" min={1} max={8} value={horizon} onChange={value=>{clearPlan();setHorizon(value);}}>{horizon} actions</Slider>
          <RunButton run={run} busy={engine.busy} label={imagine?'Generate futures':'Generate plans'}/></> : <p className="muted">Learn and present observations to unlock goal selection.</p>}
      </section>
    </div>
    <div className="actions lab-actions">
      <button className="small secondary" onClick={()=>{clearLearning();setCue(0);setSource(7);setDelay(4);setGoal(11);setHorizon(4);setBudget(72);setMemoryMode('persistent');}}>Reset session</button>
      {engine.busy&&<button className="small secondary" onClick={()=>engine.cancel('Calculation canceled.')}>Cancel</button>}
      <Download data={planned&&{...planned,executed:actual,corrective,branch,source:model.source}}/>
    </div>
    {engine.error&&<div className="notice" role="alert">{engine.error} <a href={route('laboratory','recordings','synthesis-workbench')}>Open recorded workbench</a></div>}
    {view==='expert'&&<details><summary>Checkpoint, model fit and scientific scope</summary>
      <p>{model.source.path} · brain seed {model.source.brainSeed} · {model.width} native coordinates · {model.gateStyle} gate at {model.threshold}.</p>
      <code className="checksum">{model.source.sha256}</code>
      <p>Browser mode uses single framed observations encoded offline by the named frozen checkpoint. It computes memory updates, cue and object readouts, transition fits and open-loop beliefs. The relational comparison uses explicit context and a learned count model.</p>
      {learned&&<Table caption="Observed training transitions" columns={['Mode','Source','Action','Target']}
        rows={learned.rows.map(([Mode,Source,Action,Target])=>({Mode,Source,Action,Target}))}/>}
    </details>}
    {result&&<section className="result-section">
      <h2>What the learned models predict</h2>
      <div className="plan-grid">
        <Plans family={`${architecture} · persistent hybrid`} result={result.ridge} selected={picked.ridge} onSelect={id=>selectBranch('ridge',id)}/>
        <Plans family="Learned relational control" result={result.graph} selected={picked.graph} onSelect={id=>selectBranch('graph',id)}/>
      </div>
      <Segments label="Inspect branch from" options={ [['ridge','Hybrid branch'],['graph','Relational branch']] } value={family} onChange={selectBranch}/>
      <Suspense fallback={<div className="exhibit-canvas branch-canvas"/>}>
        <BranchSpace branches={result[family].branches} branch={branch} source={source} actual={actual}
          onSelect={id=>selectBranch(family,id)} showSelect={false}/>
      </Suspense>
      <details><summary>2D trajectory</summary><Trajectory branch={branch} source={source} actual={actual}/></details>
      <details><summary>Per-step predictions and terminal object distribution</summary>
        <Table caption="Predicted step outcomes" rows={branch.symbols.map((object,i)=>({Step:i+1,Action:branch.actions[i]?'B':'A',Predicted:object,Actual:actual?.[i],Agreement:actual?String(actual[i]===object):null}))}
          columns={['Step','Action','Predicted','Actual','Agreement']}/>
        <Bars label="Terminal object distribution" values={branch.distributions.at(-1)} names={alphabet(12).map(i=>`Object ${i}`)} format={percent} color="var(--imagine)"/>
      </details>
      <div className="actions"><button className="primary" disabled={engine.busy} onClick={execute}>Execute selected branch <Icon name="diagonal"/></button>
        {actual&&<strong role="status">{actual.at(-1)===goal?'Goal reached':'Goal missed'} · Actual object {actual.at(-1)} · {actual.filter((value,i)=>value!==branch.symbols[i]).length} prediction mismatches</strong>}</div>
      <p className="muted">{engine.elapsed!=null&&`Last computation ${engine.elapsed.toFixed(2)} ms · `}Open-loop search. Evaluator outcomes are acquired after committing an action sequence.</p>
      {mode==='browser'&&<details><summary>Observation-assisted corrective planning</summary>
        <p>Run a separate route from the same starting state. Each committed action produces new evidence. The workbench conditions its belief before sending the next action.</p>
        <button className="secondary" disabled={engine.busy} onClick={executeFeedback}>Execute with feedback</button>
        {corrective&&<p role="status">{corrective.actual.at(-1)===goal?'Goal reached':'Goal missed'} · actions {pathName(corrective.actions)} · predicted {corrective.predicted.join(', ')} · observed {corrective.actual.join(', ')} · {corrective.observations} feedback reads · {corrective.considered} evaluated prefixes</p>}
      </details>}
    </section>}
    {result&&view==='expert'&&<MemoryState memory={result.memory}/>}
  </div>;
}

export function MemoryLab() {
  const data = useResource('models/relay.json');
  const engine = useEngine();
  const [model,setModel] = useState('AEON');
  const [arm,setArm] = useState('persistent');
  const [delay,setDelay] = useState(8);
  const [cue,setCue] = useState(1);
  const [interference,setInterference] = useState(4);
  const [result,setResult] = useState(null);
  const [bindings,setBindings] = useState([]);
  const [key,setKey] = useState(0);
  const [value,setValue] = useState(0);
  const [recalled,setRecalled] = useState(null);
  const frames = [cue===-1?'erasure:0':`cue:${cue}`,...alphabet(delay).map(i=>`filler:${(interference+i)%16}`),'object:0'];
  const change = setter=>next=>{engine.cancel();setResult(null);setter(next);};
  async function run() {
    const memory = await engine.run('replayMemory',[data.data.models[model],frames,arm]);
    if(memory) {setResult({model,arm,frames,memory});playSound(readAudio(),'write');}
  }
  return <>
    <section className="instrument lab-instrument"><div className="instrument-title"><div><span className="mode">Browser computation</span><h2>Hold a cue through interference</h2></div></div>
      <p>The supervised gate uses the first digit of the supplied frame. Fresh encoded frames and retained values are measured along different paths.</p>
      {!data.data?<ResourceState resource={data}/>:<><div className="field-grid">
        <Select label="Architecture" value={model} onChange={change(setModel)}>{Object.keys(data.data.models).map(name=><option key={name}>{name}</option>)}</Select>
        <Select label="Storage policy" value={arm} onChange={change(setArm)}>{armOptions.map(([id,name])=><option key={id} value={id}>{name}</option>)}</Select>
        <Select label="Cue" value={cue} onChange={value=>change(setCue)(Number(value))}><option value="1">Mode 1</option><option value="0">Mode 0</option><option value="-1">Erasure</option></Select>
        <Slider label="Delay in frames" min={0} max={16} value={delay} onChange={change(setDelay)}/>
        <Slider label="Interference payload" min={0} max={15} value={interference} onChange={change(setInterference)}/></div>
        <div className="actions"><RunButton run={run} busy={engine.busy} label="Replay memory"/>
          {engine.busy&&<button onClick={()=>engine.cancel('Calculation canceled.')}>Cancel</button>}
          <Download data={result}/></div>
        {engine.error&&<p role="alert">{engine.error}</p>}
        {result&&<MemoryState key={`${model}-${arm}-${delay}-${cue}-${interference}`} memory={result.memory}/>}
      </>}
    </section>
    <section className="instrument lab-instrument"><span className="mode">Browser computation · bounded associative store</span>
      <h2>Bind and retrieve context</h2><p>Four slots hold one-hot keys and mode values. An existing key is replaced. A full store evicts its oldest key, and retrieval selects the highest positive cosine match.</p>
      <div className="field-grid">
        <Slider label="Address" min={0} max={11} value={key} onChange={next=>{setKey(next);setRecalled(null);}}/>
        <Select label="Stored mode" value={value} onChange={next=>setValue(Number(next))}><option value="0">0</option><option value="1">1</option></Select>
      </div>
      <div className="actions">
        <button className="secondary" disabled={bindings.length>=24} onClick={()=>{setBindings([...bindings,[key,value]]);setRecalled(null);playSound(readAudio(),'write');}}>Write association</button>
        <button className="secondary" onClick={async()=>{setRecalled(await engine.run('associate',[bindings,key]));playSound(readAudio(),'retrieve');}}>Retrieve address</button>
        <button className="secondary" onClick={()=>{engine.cancel();setBindings([]);setRecalled(null);}}>Reset store</button>
      </div>
      <p>{bindings.length} of 24 write events</p>
      {recalled&&<><strong role="status">Retrieval {recalled.value===null?'abstained':`returned mode ${recalled.value}`}</strong>
        <Table caption="Slots in retrieval order" columns={['Address','Mode','Cosine']} rows={recalled.slots.map(([Address,Mode],i)=>({Address,Mode,Cosine:recalled.similarities[i]}))}/></>}
    </section>
  </>;
}
