import {useState} from 'react';
import {Download, Heading, Icon, Slider} from '../components/ui';
import {useEngine} from '../engines/useEngine';
import {route,titleCase} from '../data/catalog';
import Dynamics from '../laboratories/Dynamics';
import Recorded from '../laboratories/Recorded';
import Autonomous from '../simulations/Autonomous';

const datasets=['adam-neural-snapshot','adam-training','nexus-connectivity','fracta-connectivity','equinox-quiet',
  'equinox-s63-memory','rate-s63-memory','rate-reconstruction','chronos-state','chronos-probes','trinity-s-probes',
  'aeon-s-serial','aeon-s2-probes','sideways-life','sideways-development','spark-boundary'];

function Eden() {
  const [seed,setSeed]=useState(42);
  const [episode,setEpisode]=useState(null);
  const [commands,setCommands]=useState([]);
  const engine=useEngine();
  async function run(actions) {
    const result=await engine.run('eden',{seed,actions},'eden');
    if(result){setCommands(actions);setEpisode(result);}
  }
  const observed=episode?.steps.at(-1);
  return <section className="instrument lab-instrument"><span className="mode">Original Python engine · EDEN</span><h2>Navigate an EDEN world</h2>
    <p>Run the original 7 × 7 environment locally. Your actions drive this episode. The viewport shows the environment layout and its actual nine-component sensory observation.</p>
    <details><summary>Start the local engine</summary><code className="block-code">OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 ../Genesis/.venv/bin/python -m local_engine.server ../Genesis</code></details>
    <Slider label="Environment seed" min={1} max={100} value={seed} onChange={value=>{engine.cancel();setSeed(value);setEpisode(null);setCommands([]);}}/>
    <div className="actions"><button className="primary" onClick={()=>run([])} disabled={engine.busy}>Initialize episode</button><Download data={episode}/></div>
    {engine.error&&<p role="alert">{engine.error}</p>}
    {episode&&<div className="eden-layout">
      <div className="eden-grid" aria-label="EDEN world from the simulator">{Array.from({length:49},(_,i)=>{
        const row=Math.floor(i/7),col=i%7;
        const matches=pos=>pos[0]===row&&pos[1]===col;
        const state=matches(observed.position)?['Agent','A']:matches(episode.food)?['Food','F']:matches(episode.hazard)?['Hazard','!']:episode.walls.some(matches)?['Wall','×']:['Clear','·'];
        return <span className={`eden-${state[0].toLowerCase()}`} key={i} aria-label={`Row ${row}, column ${col}: ${state[0]}`}>{state[1]}</span>;
      })}</div>
      <div><p>Step {episode.steps.length-1} / 30 · {episode.done?(episode.success?'Food reached':'Episode ended'):'Running'}</p>
        <p>Sensor vector <code>[{observed.observation.join(', ')}]</code></p>
        <p>Last reward {observed.reward??'—'}</p>
        <div className="actions">{['North','East','South','West'].map((label,i)=><button className="small secondary" key={label}
          disabled={episode.done||engine.busy} onClick={()=>run([...commands,i])}>{label}</button>)}</div>
        <p className="muted">A agent · F food · ! hazard · × wall.</p>
      </div>
    </div>}
  </section>;
}

export default function Sideways({parts}) {
  const [,id]=parts;
  const path=id=>{window.location.hash=route('sideways',id);};
  return <div className="wrap page sideways-page">
    <Heading label={id?'Sideways':undefined} title={id?(['lif','rotation','eden'].includes(id)?{lif:'Neural excitability',rotation:'Rotating state',eden:'EDEN navigation'}[id]:titleCase(id)):'Sideways'}>
      {id==='eden'?null:'The neural dynamics, topology and developmental worlds that grew alongside the cognition research.'}
    </Heading>
    <nav className="lab-tabs" aria-label="Sideways experiments">
      {[['lif','Spiking neuron'],['rotation','Rotating state'],['nexus-connectivity','Connectivity'],['equinox-quiet','Complex dynamics'],
        ['chronos-state','Temporal state'],['sideways-development','Development'],['eden','EDEN navigation']].map(([key,label])=>
        <a key={key} aria-current={id===key?'page':undefined} href={route('sideways',key)}>{label}</a>)}
    </nav>
    {!id&&<div className="research-list">{[['lif','A single spiking neuron','Compute voltage and a refractory hold.'],
      ['rotation','Temporal rotation','Inspect a damped recurrence in the complex plane.'],['nexus-connectivity','NEXUS and FRACTA','Compare the actual seed-72 connectivity.'],
      ['equinox-quiet','EQUINOX and RATE-S','Inspect trajectories, associative weights and reconstruction.'],['sideways-development','Developmental records','Read observed lifespan and physiology summaries.'],
      ['eden','EDEN Navigation','Run the original seeded environment using the local Python engine.']].map(([key,title,desc])=>
      <a key={key} className="research-row" href={route('sideways',key)}><h2>{title}</h2><p>{desc}</p><Icon name="diagonal"/></a>)}</div>}
    {id==='lif'&&<Dynamics key="lif"/>}{id==='rotation'&&<Dynamics key="oscillator" type="oscillator"/>}{id==='eden'&&<><Autonomous/><details><summary>Manual EDEN control</summary><Eden/></details></>}
    {id&&!['lif','rotation','eden'].includes(id)&&<Recorded id={id} ids={datasets} link={path}/>}
  </div>;
}
