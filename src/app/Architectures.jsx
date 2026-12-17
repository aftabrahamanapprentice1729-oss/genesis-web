import {useState} from 'react';
import {Download,Heading,Icon,ResourceState,useResource} from '../components/ui';
import Equation from '../components/Equation';
import {architectureNotes,mechanisms} from '../data/architectures';
import {route} from '../data/catalog';

function Diagram({paths}) {
  const [selected,setSelected]=useState(paths[0][0]);
  const [label,equation,meaning]=mechanisms[selected];
  return <section className="instrument lab-instrument">
    <span className="mode">Conceptual structure diagram</span><h2>Follow the signal</h2>
    <p>Choose a component to inspect the governing update and what its variables represent.</p>
    <div className="signal-diagram" aria-label="Architecture signal paths">
      {paths.map((branch,i)=><ol className="signal-path" key={branch.join(':')} aria-label={`Signal path ${i+1}`}>
        {branch.map(id=><li key={id}><button aria-pressed={id===selected} onClick={()=>setSelected(id)}>{mechanisms[id][0]}</button></li>)}
      </ol>)}
    </div>
    <h3>{label}</h3><Equation>{equation}</Equation><p>{meaning}</p>
  </section>;
}

export default function Architectures({parts}) {
  const data=useResource('data/ARCHITECTURE_INDEX.json');
  const release=useResource('data/RELEASE_MANIFEST.json');
  if(!data.data)return <div className="wrap page"><ResourceState resource={data}/></div>;
  const current=data.data.items.find(item=>item.id===parts[1]);
  const note=architectureNotes[current?.id];
  const candidates=['AEON','TRINITY-S','AEON-S2-K1'];
  return <div className="wrap page">
    <Heading label="Architecture library" transition={current?`architecture-${current.id}`:undefined} title={current?.id??'Architectures of cognition'}>{current?.native_path??'Explore the native paths from recurrent spikes to contextual integration.'}</Heading>
    {current?<>
      <a className="text-link" href={route('architectures')}>All architectures</a>
      <div className="metadata-grid"><div><h3>Origin</h3><p>{current.origin}</p></div><div><h3>Native dimensions</h3><p>{note.dimensions}</p></div>
        <div><h3>Research motivation</h3><p>{note.motivation}</p></div><div><h3>Evidence boundary</h3><p>{note.limits}</p></div></div>
      <Diagram key={current.id} paths={note.paths}/>
      <section className="instrument lab-instrument"><h2>Sources and experiments</h2><p>Implementation <code>{current.source}</code></p>
        <div className="actions"><a className="button primary" href={candidates.includes(current.id)?route('laboratory','think','live',current.id):route('sideways',note.lab)}>Open laboratory <Icon name="diagonal"/></a>
          <a className="button secondary" href={route('laboratory','recordings',current.dataset)}>Inspect recording</a></div>
        {!!release.data?.checkpoints?.filter(row=>row.candidate===current.id||row.architecture===current.id||row.path?.toUpperCase().includes(current.id)).length&&
          <details><summary>Release checkpoint identities</summary>
            {release.data.checkpoints.filter(row=>row.candidate===current.id||row.architecture===current.id||row.path?.toUpperCase().includes(current.id))
              .map(row=><p key={row.sha256}><code className="checksum">{row.checkpoint_file} · seed {row.brain_seed} · {row.sha256}</code></p>)}
          </details>}
      </section>
    </>:<div className="research-list">{data.data.items.map(item=><a key={item.id} href={route('architectures',item.id)} className="research-row">
      <h2 style={{viewTransitionName:`architecture-${item.id}`}}>{item.id}</h2><p>{item.native_path}</p><Icon name="diagonal"/></a>)}
      <Download path="data/ARCHITECTURE_INDEX.json">Architecture index</Download>
    </div>}
  </div>;
}
