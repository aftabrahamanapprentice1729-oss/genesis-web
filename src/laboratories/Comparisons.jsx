import {useState} from 'react';
import {Bars} from '../components/figures';
import {Download,ResourceState,Select,Slider,Table,useResource} from '../components/ui';
import {percent,route} from '../data/catalog';
import {useEngine} from '../engines/useEngine';
import {RunButton} from '../motion';

const names={extra_real:'Extra real experience',filtered:'Confidence-filtered generation',generated:'Generated experience',
  none:'No offline update',real_replay:'Real replay',shuffled:'Shuffled replay',internal:'Internal support trigger',
  external:'Matched external schedule',periodic:'Fixed periodic',random:'Random schedule',conventional_support:'Local count support',
  frozen:'Frozen model',pooled:'Pooled data',context_bank:'Context bank',recent:'Recent-only fit'};
const order=['none','real_replay','shuffled','generated','filtered','extra_real'];

export function ReplayComparison() {
  const cohort=useResource('data/gcb-1.json');
  const traces=useResource('data/synthesis-dream.json');
  const [family,setFamily]=useState('ridge');
  const [metric,setMetric]=useState('planning');
  const [source,setSource]=useState('synthetic');
  const [seed,setSeed]=useState(96301);
  const [index,setIndex]=useState(0);
  if(!cohort.data||!traces.data)return <ResourceState resource={!cohort.data?cohort:traces}/>;
  const scores=order.map(arm=>cohort.data.scores.find(row=>row.category==='DRM'&&row.method===family&&row.condition===metric&&row.variant===arm));
  const item=traces.data.data.find(row=>row.seed===seed&&row.method===family);
  const recorded=source==='synthetic'?item.synthetic_candidates:item.training;
  const current=recorded[Math.min(index,recorded.length-1)];
  const transitions=source==='synthetic'?current[1]:[current];
  return <section className="instrument lab-instrument">
    <span className="mode">Recorded experiment · GCB-1</span><h2>Replay versus generated experience</h2>
    <p>All updating arms added 24 transitions. The generated arms sampled from a fitted model and received no new outcomes from the world.</p>
    <div className="field-grid">
      <Select label="Transition model" value={family} onChange={setFamily}><option value="ridge">Ridge</option><option value="graph">Relational graph</option></Select>
      <Select label="Evaluation task" value={metric} onChange={setMetric}><option value="planning">Planning success</option><option value="depth4">Four-step endpoint prediction</option></Select>
    </div>
    <Bars label="Matched subsequent evaluation" values={scores.map(row=>row.accuracy)} names={order.map(arm=>names[arm])} format={percent} color="var(--imagine)"/>
    <Table caption="Matched offline arms from the primary cohort" columns={['Arm','Correct','Cases','Updates','Generated candidates']}
      rows={scores.map(row=>({Arm:names[row.variant],Correct:row.successes,Cases:row.n,Updates:row.updates,'Generated candidates':row.generated_candidates}))}/>
    <div className="field-grid">
      <Select label="Recorded examples" value={source} onChange={value=>{setSource(value);setIndex(0);}}><option value="synthetic">Generated candidate</option><option value="training">Actual training experience</option></Select>
      <Select label="Task seed" value={seed} onChange={value=>{setSeed(Number(value));setIndex(0);}}><option>96301</option><option>96302</option></Select>
    </div>
    <Slider label="Recorded example" value={index} min={0} max={recorded.length-1} onChange={setIndex}>{index+1} / {recorded.length}</Slider>
    {source==='synthetic'&&<p>Confidence filter score {current[0].toFixed(4)}. This heuristic ranks candidates.</p>}
    <Table caption={source==='synthetic'?'Generated transitions':'Actual training transition'} rows={transitions.map(([Mode,Source,Action,Target])=>({Mode,Source,Action,Target}))}
      columns={['Mode','Source','Action','Target']}/>
    <p><a href={route('benchmark','DRM')}>Full Dream scorecard</a> · <a href={route('research','COGNITION-0006')}>SYNTHESIS provenance</a></p>
  </section>;
}

export function InitiativeComparison() {
  const cohort=useResource('data/gcb-1.json');
  const [budget,setBudget]=useState(24);
  const [condition,setCondition]=useState('changed');
  if(!cohort.data)return <ResourceState resource={cohort}/>;
  const scores=cohort.data.scores;
  const initiative=scores.filter(row=>row.category==='INI');
  const adaptation=scores.filter(row=>row.category==='LRN'&&row.method==='graph'&&row.budget===budget&&row.condition===condition);
  return <section className="instrument lab-instrument">
    <span className="mode">Recorded experiment · GCB-1</span><h2>Opportunity, support and changed rules</h2>
    <Table caption="Correct four-step endpoints by scheduling policy" columns={['Policy','Correct','Cases','Calls','Simulated evaluations']}
      rows={initiative.map(row=>({Policy:names[row.variant],Correct:row.successes,Cases:row.n,Calls:row.calls,'Simulated evaluations':row.simulated_evaluations}))}/>
    <h3>Context-bank retention and acquisition</h3>
    <div className="field-grid">
      <Select label="Changed transition budget" value={budget} onChange={value=>setBudget(Number(value))}>{[0,12,24,48].map(i=><option key={i}>{i}</option>)}</Select>
      <Select label="Evaluation regime" value={condition} onChange={setCondition}><option value="changed">Changed rules</option><option value="old">Original rules</option></Select>
    </div>
    <Bars label="Adaptation results for learned graph" values={adaptation.map(row=>row.accuracy)} names={adaptation.map(row=>names[row.variant])}
      format={percent} color="var(--memory)"/>
    <p>A supplied regime label chooses the active bank. Additional observations train the changed bank.</p>
  </section>;
}


export function LocalProtocol({defaultProtocol}) {
  const [protocol,setProtocol]=useState(defaultProtocol);
  const [seed,setSeed]=useState(96301);
  const [result,setResult]=useState(null);
  const [condition,setCondition]=useState('all');
  const engine=useEngine();
  const run=async()=>{
    const next=await engine.run('rerun',{protocol,seed},'rerun');
    if(next){setResult(next);setCondition('all');}
  };
  return <details className="instrument lab-instrument">
    <summary>Run the original Python protocol locally</summary>
    <span className="mode">Original Python engine · single-seed diagnostic</span>
    <p>Start the local engine from the website checkout. The original protocol generates the experience, applies the matched updates and scores its held-out cases for this seed.</p>
    <code className="block-code">OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 ../Genesis/.venv/bin/python -m local_engine.server ../Genesis</code>
    <div className="field-grid">
      <Select label="Local protocol" value={protocol} onChange={value=>{engine.cancel();setProtocol(value);setResult(null);}}>
        <option value="dream">Offline learning</option><option value="initiative">Initiative schedules</option><option value="adaptation">Changed-rule adaptation</option>
      </Select>
      <label className="field"><span>Local task seed</span><input type="number" value={seed} min="1" max="99999" onChange={event=>{
        engine.cancel();setResult(null);setSeed(event.target.valueAsNumber||1);
      }}/></label>
    </div>
    <div className="actions"><RunButton run={run} busy={engine.busy} label="Run original protocol"/>
      {engine.busy&&<button className="secondary" onClick={()=>engine.cancel('Calculation canceled.')}>Cancel</button>}
      <Download data={result}/></div>
    {engine.error&&<p role="alert">{engine.error}</p>}
    {result&&<><p role="status">Completed {result.protocol} with seed {result.seed} in {engine.elapsed?.toFixed(1)} ms.</p>
      <Select label="Inspect local condition" value={condition} onChange={setCondition}>
        <option value="all">All conditions</option>
        {[...new Set(result.scores.map(row=>row.condition))].map(value=><option key={value}>{value}</option>)}
      </Select>
      <Table caption="Locally computed protocol outcomes" columns={['Method','Policy','Condition','Budget','Correct','Cases']}
        rows={result.scores.filter(row=>condition==='all'||row.condition===condition).map(row=>({Method:row.method,
          Policy:names[row.variant]??row.variant,Condition:row.condition,Budget:row.budget,Correct:row.correct,Cases:row.cases}))}/>
    </>}
  </details>;
}
