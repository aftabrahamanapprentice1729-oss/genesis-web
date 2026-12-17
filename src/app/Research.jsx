import {useMemo,useState} from 'react';
import {Download, Heading, Icon, ResourceState, Select, useResource} from '../components/ui';
import {DatasetView} from '../laboratories/Recorded';
import {route,titleCase} from '../data/catalog';

export function orderedExperiments(items) {
  const phases=['GEN','SPARK','ADAM','EDEN','COMPLEXUS','MEMORIA','PREDICTION','CHIMERA','SYNAPSE','LOGOS','MOBIUS','COGNITION'];
  const order = id=>{const rank=phases.findIndex(phase=>id.startsWith(phase+'-'));return rank < 0 ? phases.length : rank;};
  return [...items].sort((a,b)=>order(a.id)-order(b.id)||a.id.localeCompare(b.id,undefined,{numeric:true}));
}

export default function Research({parts}) {
  const index=useResource('data/EXPERIMENT_INDEX.json');
  const traces=useResource('data/TRACE_INDEX.json');
  const notes=useResource(parts[1]?'data/studies.json':null);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('');
  const [category,setCategory]=useState('');
  const [architecture,setArchitecture]=useState('');
  const [series,setSeries]=useState('');
  const [page,setPage]=useState(0);
  const items=useMemo(()=>orderedExperiments(index.data?.items??[]),[index.data]);
  if(!index.data)return <div className="wrap page"><ResourceState resource={index}/></div>;
  const match=items.find(item=>item.id===parts[1]);
  const update=setter=>value=>{setter(value);setPage(0);};
  const filters=[
    ['Status',status,update(setStatus),[...new Set(items.map(item=>item.status))]],
    ['Research category',category,update(setCategory),[...new Set(items.map(item=>item.category))]],
    ['Architecture',architecture,update(setArchitecture),[...new Set(items.map(item=>item.architecture))]],
    ['Series',series,update(setSeries),[...new Set(items.map(item=>item.id.replace(/-\d.*$/,'')))]],
  ];
  const visible=items.filter(item=>(!status||item.status===status)&&(!category||item.category===category)&&
    (!architecture||item.architecture===architecture)&&(!series||item.id.startsWith(series+'-'))&&
    `${item.id} ${item.title} ${item.finding} ${item.research_question} ${item.category} ${item.architecture}`.toLowerCase().includes(query.toLowerCase()));
  const connected=traces.data?.datasets.filter(item=>item.experiment===match?.id||item.experiment.split(/[ /,]+/).includes(match?.id))??[];
  const active=connected.find(item=>item.id===parts[2])??connected[0];
  const report=notes.data?.reports[match?.id];
  return <div className="wrap page">
    <Heading label={match ? `Research archive · ${match.id}` : "Research archive"} transition={match?`study-${match.id}`:undefined} title={match?.title??'Experiments and evidence'}>{match?.research_question??'Read the record of each investigation, from early neural dynamics to independent cognition benchmarks.'}</Heading>
    {match?<>
      <a className="text-link" href={route('research')}>All studies</a>
      <section className="instrument lab-instrument"><span className="classification">{titleCase(match.status)}</span><h2>Recorded finding</h2>
        <p className="lead">{match.finding||'This archive entry has no recorded finding.'}</p>
        <dl className="provenance-list">{[
          ['Experiment',match.id],['Architecture',match.architecture],['Report',match.report],['Mathematics',match.mathematics],
          ['Implementation',match.implementation?.join('\n')],['Archive evidence',match.evidence?.join('\n')],
        ].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value || 'Unavailable in this index'}</dd></div>)}</dl>
        {match.id==='COGNITION-0006'&&<><h3>Reproduce the frozen regression</h3><p>Use the documented archive variables in <code>REPRODUCIBILITY.md</code>, then run the suite in the research checkout.</p>
          <code className="block-code">python -m unittest discover -s tests -p 'test_cognition_*.py' -v</code><a className="text-link" href={route('benchmark')}>Explore the full GCB-1 evidence</a></>}
      </section>
      {report&&<section className="instrument lab-instrument study-notes"><h2>From the original report</h2>
        {report.sections.map((section,i)=><details key={i}><summary>{section.heading}</summary>
          {section.paragraphs.map((paragraph,j)=><p key={j}>{paragraph}</p>)}
          <p className="muted">Source <code>{report.path}:{section.source_lines[0]}</code></p>
        </details>)}
        <details><summary>Report SHA-256</summary><code className="checksum">{report.sha256}</code></details>
      </section>}
      {active&&<><Select label="Study recording" value={active.id} onChange={id=>{window.location.hash=route('research',match.id,id);}}>
        {connected.map(item=><option key={item.id} value={item.id}>{titleCase(item.id)}</option>)}</Select>
        <DatasetView key={active.id} id={active.id} info={active}/></>}
      <section className="result-section"><h2>Related research</h2><div className="actions">
        {items.filter(item=>item.id!==match.id&&item.category===match.category).slice(0,5).map(item=><a key={item.id} className="button secondary small" href={route('research',item.id)}>{item.id}</a>)}</div></section>
    </>:<>
      {parts[1]&&<p role="status">Study {parts[1]} is unavailable. Browse the indexed studies below.</p>}
      <div className="filters">
        <label className="field"><span>Search experiments</span><input type="search" value={query} onChange={event=>update(setQuery)(event.target.value)} placeholder="Memory, NOESIS, neural dynamics…"/></label>
        {filters.map(([label,value,set,options])=><Select key={label} label={label} value={value} onChange={set}><option value="">All</option>
          {options.filter(Boolean).sort().map(option=><option key={option}>{option}</option>)}</Select>)}
      </div>
      <div className="actions archive-count"><span role="status">{visible.length} studies</span><Download path="data/EXPERIMENT_INDEX.json">Download index</Download></div>
      <div className="research-list">
        {visible.slice(page*18,page*18+18).map(item=><a key={item.id} className="research-row archive-row" href={route('research',item.id)}>
          <div><code>{item.id}</code><h2 style={{viewTransitionName:`study-${item.id}`}}>{item.title.replace(new RegExp(`^${item.id} [—–-] `),'')}</h2></div>
          <p>{item.finding}</p><span className="classification">{titleCase(item.status)}</span><Icon name="diagonal"/>
        </a>)}
      </div>
      {visible.length>18&&<div className="actions"><button className="secondary small" disabled={!page} onClick={()=>setPage(page-1)}>Previous studies</button>
        <span>Page {page+1} of {Math.ceil(visible.length/18)}</span><button className="secondary small" disabled={(page+1)*18>=visible.length} onClick={()=>setPage(page+1)}>Next studies</button></div>}
    </>}
  </div>;
}
