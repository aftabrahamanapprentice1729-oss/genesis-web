import StandaloneCore from '../architectures/StandaloneCore';
import {standaloneCores} from '../architectures/coreTelemetry';
import {useState} from 'react';
import {Download,Heading,Icon,ResourceState,useResource} from '../components/ui';
import Equation from '../components/Equation';
import {architectureNotes,mechanisms} from '../data/architectures';
import {route} from '../data/catalog';
import CoreExhibit from '../architectures/CoreExhibit';
import Pathway from '../architectures/Pathway';
import ProfileEvidence from '../architectures/ProfileEvidence';
import {cores} from '../architectures/topology';
import '../styles/cores.css';
import Equinox from '../simulations/Equinox';
import NeuralLab from '../simulations/NeuralLab';
import {labContent} from '../simulations/neuralContent';

const mechanismLabs={spike:'ADAM',threshold:'ADAM',recurrent:'NEXUS',rate:'RATE-S',context:'RATE-S',oscillator:'EQUINOX',time:'CHRONOS'};

function Diagram({paths,architecture}) {
  const [selected,setSelected]=useState(paths[0][0]);
  const [label,equation,meaning]=mechanisms[selected];
  const ownMechanism=labContent[architecture]?.mechanism===selected;
  const relatedLab=architecture==='NEXUS'&&selected==='recurrent'?'FRACTA':mechanismLabs[selected];
  return <section className="instrument lab-instrument">
    <span className="mode">Conceptual structure diagram</span><h2>Explore the components</h2>
    <div className="signal-diagram" aria-label="Architecture signal paths">
      {paths.map((branch,i)=><ol className="signal-path" key={branch.join(':')} aria-label={`Signal path ${i+1}`}>
        {branch.map(id=><li key={id}><button aria-pressed={id===selected} onClick={()=>setSelected(id)}>{mechanisms[id][0]}</button></li>)}
      </ol>)}
    </div>
    <h3>{label}</h3><p>{meaning}</p>
    <div className="actions">
      {ownMechanism&&<button className="secondary" onClick={()=>document.getElementById('live-neural-lab')?.focus()}>Return to the {architecture} simulation</button>}
      {relatedLab&&relatedLab!==architecture&&<a className="text-link" href={route('architectures',relatedLab)}>Try the {relatedLab} simulation <Icon name="diagonal" size={14}/></a>}
    </div>
    <details><summary>Mathematics</summary><Equation>{equation}</Equation></details>
  </section>;
}

function Collection({items}){
  const progression=[
    ['Spikes and structure',['ADAM','NEXUS','FRACTA']],
    ['Continuous and temporal dynamics',['RATE-S','EQUINOX','EQUINOX-S','CHRONOS']],
    ['Contextual integration',['AEON-S','AEON-S2-K1','AEON-S2-K5']],
  ];
  return <>
    <div className="core-showcase">
      {Object.entries(cores).map(([id,core])=><a key={id} href={route('architectures',id)} className="core-feature">
        <div className="core-stage" aria-hidden="true"><Pathway architecture={id} core={core}/></div>
        <div className="core-feature-copy"><span className="mode">{core.tag}</span><h2 style={{viewTransitionName:`architecture-${id}`}}>{id}</h2>
          <p>{core.description}</p><span className="text-link">Explore the core <Icon name="diagonal" size={16}/></span></div>
      </a>)}
    </div>
    {progression.map(([label,ids])=><section className="core-collection" key={label}>
      <h2>{label}</h2><div className="research-list">{ids.map(id=>{
        const item=items.find(row=>row.id===id);
        return <a key={id} href={route('architectures',id)} className="research-row"><h2 style={{viewTransitionName:`architecture-${id}`}}>{id}</h2><p>{item.native_path}</p><Icon name="diagonal"/></a>;
      })}</div>
    </section>)}
    <Download path="data/ARCHITECTURE_INDEX.json">Architecture index</Download>
  </>;
}

export default function Architectures({parts}) {
  const data=useResource('data/ARCHITECTURE_INDEX.json');
  const release=useResource('data/RELEASE_MANIFEST.json');
  if(!data.data)return <div className="wrap page"><ResourceState resource={data}/></div>;
  const current=data.data.items.find(item=>item.id===parts[1]);
  const note=architectureNotes[current?.id];
  const core=cores[current?.id];
  const candidates=['AEON','TRINITY-S','AEON-S2-K1'];
  const checkpoints=release.data?.checkpoints?.filter(row=>row.candidate===current?.id||row.architecture===current?.id||row.path?.toUpperCase().includes(current?.id))??[];
  return <div className="wrap page core-page">
    {current&&<a className="text-link core-back" href={route('architectures')}>All architectures</a>}
    <Heading label={core?.tag??'GENESIS architecture library'} transition={current?`architecture-${current.id}`:undefined}
      title={current?.id??'Living neural cores'}>{core?.description??current?.native_path??'Send a signal through an architecture and follow how it becomes a prediction or action.'}</Heading>
    {current?<>
      {standaloneCores.has(current.id)&&<StandaloneCore key={current.id} name={current.id}/>}
      {current.id==='EQUINOX'?<Equinox/>:core?<CoreExhibit key={current.id} architecture={current.id} item={current} note={note}/>:
        <>{labContent[current.id]?<NeuralLab key={current.id} name={current.id}/>:<ProfileEvidence key={current.id} item={current} note={note}/>}<Diagram key={current.id} paths={note.paths} architecture={current.id}/></>}
      <section className="instrument lab-instrument"><h2>Sources and experiments</h2>
        <p>{note.motivation}</p><p>Origin {current.origin}. {note.dimensions} {note.limits}</p>
        <p>Implementation <code>{current.source}</code></p>
        <div className="actions"><a className="button primary" href={candidates.includes(current.id)?route('laboratory','think','live',current.id):route('sideways',note.lab)}>{labContent[current.id]?'Open Sideways exhibit':'Open laboratory'} <Icon name="diagonal"/></a>
          <a className="button secondary" href={route('laboratory','recordings',current.dataset)}>Inspect recording</a></div>
        {checkpoints.length>0&&<details><summary>Release checkpoint identities</summary>
          {checkpoints.map(row=><p key={row.sha256}><code className="checksum">{row.checkpoint_file} · seed {row.brain_seed} · {row.sha256}</code></p>)}</details>}
      </section>
    </>:<Collection items={data.data.items}/>}
  </div>;
}
