import {lazy,Suspense,useState} from 'react';
import {asset,percent,route} from '../data/catalog';
import {Heading,ResourceState,Select,useResource} from '../components/ui';
import {Exhibit} from '../components/Exhibit';
import {useEngine} from '../engines/useEngine';

const BranchSpace=lazy(()=>import('../graphics/BranchSpace'));
const station = i => `Station ${String(i+1).padStart(2,'0')}`;
const moves = actions => actions.map(a=>a?'B':'A').join(' → ');
const stations = Array.from({length:12},(_,i)=>i);
const options = stations.map(i=><option key={i} value={i}>{station(i)}</option>);

function RouteLine({label,steps,start}) {
  return <div className="challenge-route"><h4>{label}</h4>
    <ol aria-label={label}>{[start,...steps].map((i,index)=><li key={index}>{station(i)}</li>)}</ol>
  </div>;
}

export default function Challenge() {
  const data=useResource('models/relay.json');
  const engine=useEngine();
  const [trained,setTrained]=useState(false);
  const [goal,setGoal]=useState(11);
  const [start,setStart]=useState(7);
  const [cue,setCue]=useState(0);
  const [forecast,setForecast]=useState(null);
  const [actual,setActual]=useState(null);
  const [path,setPath]=useState(null);
  const rows=data.data?.worlds[0].rows;
  const examples=rows?.filter(row=>row[0]===cue&&row[1]!==start).slice(0,3)??[];
  const winner=forecast?.ridge.branches.find(branch=>branch.actions.join('')===forecast.ridge.best.join(''));
  const inspected=forecast?.ridge.branches.find(branch=>branch.actions.join('')===path)??winner;
  const alternatives=forecast?.ridge.branches.filter(branch=>branch!==winner).sort((a,b)=>b.score-a.score).slice(0,2);
  function change(set,value){
    engine.cancel();set(value);setForecast(null);setActual(null);
  }
  async function learn(){
    if(await engine.run('fitTransitions',[rows,'ridge']))setTrained(true);
  }
  async function plan(){
    setForecast(null);setActual(null);setPath(null);
    const frames=[`cue:${cue}`,'filler:0','filler:1','filler:0','filler:1',`object:${start}`];
    const next=await engine.run('compare',[data.data.models.AEON,rows,frames,4,goal,'persistent']);
    if(next)setForecast(next);
  }
  async function execute(){
    setPath(null);
    const url=new URL(asset('models/relay-evaluator.json'),location.href).href;
    const next=await engine.run('evaluate',[url,0,cue,start,winner.actions]);
    if(next)setActual(next);
  }
  return <div className="wrap page challenge-page">
    <Heading label="Cognitive Laboratory" title="The Thinking Challenge">Can a system find its way to a destination it learns about only after practice?</Heading>
    <div className="challenge-layout">
      <Exhibit title="Find a destination" description="Give the system examples of how the stations connect. Then set a destination and see what it does."
        understanding={actual&&<><p>{actual.at(-1)===goal?`The selected route reached ${station(goal)}.`:`The route ended at ${station(actual.at(-1))}, instead of your goal at ${station(goal)}.`}
          {' '}{actual.every((i,index)=>i===winner.symbols[index])?'Every predicted station matched the trip.':'Some predicted stations differed from the trip.'}</p>
          <p>This task tests how retained context and learned relationships can guide a choice for a newly specified goal. Consciousness and general intelligence are outside the experiment. Conventional relational models matched the strongest clean benchmark results.</p></>}
        mathematics={trained&&<><p>The planner applies learned transition probabilities for each action and retains the route cue in its state estimate. It evaluates every sequence up to four moves and selects the one that puts the most probability on the destination. Ties favor shorter routes.</p>
          <a href={route('book','planning')}>Read the belief propagation equations</a></>}
        evidence={trained&&<><p>World seed {data.data.worlds[0].seed}. Training uses all {rows.length} observations. Station labels map directly to object IDs 0–11 in order.</p>
          {forecast&&<p>Learned relational control selected <strong>{moves(forecast.graph.best)}</strong>. AEON-backed hybrid selected <strong>{moves(winner.actions)}</strong>. Both plans were computed for this goal.</p>}
          <p><a href={route('laboratory','think')}>Inspect state and model settings</a> · <a href={route('benchmark','THK')}>See the frozen benchmark</a></p></>}>
        {!data.data?<ResourceState resource={data}/>:<>
          {!trained?<div className="challenge-stage"><h3>Learn from examples</h3>
            <ol className="examples">{examples.map(([,from,action,to],i)=><li key={i}><strong>{station(from)}</strong><span aria-label={`Action ${action?'B':'A'}`}>{action?'B':'A'}</span><strong>{station(to)}</strong></li>)}</ol>
            <button className="primary" disabled={engine.busy} onClick={learn}>{engine.busy?'Learning…':'Learn the routes'}</button>
          </div>:<div className="challenge-stage"><p role="status">{rows.length} observed transitions fitted.</p>
            <Select label="Your destination" value={goal} onChange={v=>change(setGoal,Number(v))}>{options}</Select>
            <details><summary>Change the starting conditions</summary>
              <Select label="Start station" value={start} onChange={v=>change(setStart,Number(v))}>{options}</Select>
              <Select label="Earlier route signal" value={cue} onChange={v=>change(setCue,Number(v))}>
                <option value="0">Signal A · mode 0</option><option value="1">Signal B · mode 1</option>
              </Select>
            </details>
            <button className="primary" disabled={engine.busy} onClick={plan}>{engine.busy&&!winner?'Computing…':'Compare possible routes'}</button>
          </div>}
          {winner&&<div className="challenge-stage" aria-live="polite">
            <h3>The chosen route</h3>
            <p>{forecast.ridge.branches.length} possible sequences evaluated. Selected actions <strong>{moves(winner.actions)}</strong>.</p>
            <Suspense fallback={<div className="exhibit-canvas branch-canvas"/>}>
              <BranchSpace branches={forecast.ridge.branches} branch={inspected} source={start}
                actual={inspected===winner?actual:null} onSelect={setPath} format={station}/>
            </Suspense>
            <RouteLine label="Prediction" steps={winner.symbols} start={start}/>
            <details><summary>See two alternatives</summary><ul>{alternatives.map(branch=><li key={branch.actions.join('')}>{moves(branch.actions)} · ends at {station(branch.symbols.at(-1))} · {percent(branch.score)} modeled destination probability</li>)}</ul></details>
            {!actual&&<button className="primary" disabled={engine.busy} onClick={execute}>Run the chosen route</button>}
            {actual&&<RouteLine label="Actual outcome" steps={actual} start={start}/>}
          </div>}
          {engine.error&&<p className="notice" role="alert">{engine.error}</p>}
        </>}
      </Exhibit>
      <aside className="challenge-sidebar">
        <h2>The relay</h2><p>Actions A and B connect twelve stations. An earlier signal tells the system which set of routes is in use.</p>
        <a className="text-link" href={route('laboratory','think')}>Explore the Science</a>
        <details><summary>Computation source</summary><p>The browser uses checkpoint-derived AEON representations.</p></details>
      </aside>
    </div>
  </div>;
}
