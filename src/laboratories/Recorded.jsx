import {useMemo,useState} from 'react';
import {Plot} from '../components/figures';
import {Download, ResourceState, Select, Slider, Table, useResource} from '../components/ui';
import {Timeline} from '../motion';
import {titleCase} from '../data/catalog';

export function Provenance({info}) {
  return <details className="provenance"><summary>Provenance and measurement limits</summary>
    <dl className="provenance-list">
      {[
        ['Experiment',info.experiment],['Architecture',info.architecture],['Data type',info.kind],
        ['Original source',info.source?.path],['Source SHA-256',info.source?.sha256],
        ['Configuration',info.configuration_source?.path],['Checkpoint',info.checkpoint_identity],
        ['Resolution',info.time_resolution],['Units',info.units&&Object.entries(info.units).map(([name,unit])=>`${name} (${unit})`).join(', ')],
        ['Sampling',info.sampling],['Recorded limits',info.limitations],
      ].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value??'Unavailable in this export'}</dd></div>)}
    </dl>
  </details>;
}

function Graph({data}) {
  const [node,setNode]=useState(0);
  const {positions,weights}=data;
  const bounds = array=>[Math.min(...array),Math.max(...array)];
  const [a,b]=bounds(positions.real),[c,d]=bounds(positions.imag);
  const xy = i=>[35+(positions.real[i]-a)/(b-a||1)*460,25+(positions.imag[i]-c)/(d-c||1)*260];
  const edges=[];
  weights.forEach((row,i)=>row.forEach((value,j)=>{if(value&&(i===node||j===node))edges.push({From:i,To:j,Weight:value});}));
  return <>
    <Select label="Inspect recorded node" value={node} onChange={value=>setNode(Number(value))}>{positions.real.map((_,i)=><option key={i} value={i}>Node {i}</option>)}</Select>
    <svg viewBox="0 0 530 310" className="recorded-graph" role="img" aria-label={`Incident recorded connections for node ${node}`}>
      {edges.map(({From,To,Weight})=><line key={`${From}:${To}`} x1={xy(From)[0]} y1={xy(From)[1]} x2={xy(To)[0]} y2={xy(To)[1]}
        stroke={Weight>0?'var(--memory)':'var(--error)'} strokeWidth={1+Math.abs(Weight)*4}/>)}
      {positions.real.map((_,i)=><circle key={i} cx={xy(i)[0]} cy={xy(i)[1]} r={i===node?6:2.5}
        fill={i===node?'var(--warm)':'var(--accent)'} onClick={()=>setNode(i)}><title>Node {i}</title></circle>)}
    </svg>
    <Table caption={`Nonzero incident weights for node ${node}`} rows={edges} columns={['From','To','Weight']}/>
  </>;
}

function OscillatorRecord({data}) {
  const [arm,setArm]=useState(0);
  const [coordinate,setCoordinate]=useState(0);
  const real=data.trace.real[arm],imag=data.trace.imag[arm];
  return <><div className="field-grid">
    <Slider label="Recorded condition index" min={0} max={data.trace.real.length-1} value={arm} onChange={setArm}/>
    <Slider label="Oscillator coordinate" min={0} max={real[0].length-1} value={coordinate} onChange={setCoordinate}/>
    </div>
    <Plot label="Complex oscillator state from the quiet-interval probe" xLabel="Re(z)" yLabel="Im(z)"
      series={[{name:'Complex state',points:real.map((sample,i)=>[sample[coordinate],imag[i][coordinate]])}]}/>
    <Plot label="Amplitude derived as √(Re² + Im²) at the recorded time points" xLabel="Time (ms)" yLabel="Normalized amplitude"
      series={[{name:'Amplitude',points:real.map((sample,i)=>[data.times_ms[i],Math.hypot(sample[coordinate],imag[i][coordinate])])}]}/>
  </>;
}

function Entries({object}) {
  const [path,setPath]=useState([]);
  const [page,setPage]=useState(0);
  const value = path.reduce((item,key)=>item?.[key],object);
  const entries=value && typeof value==='object'?Object.entries(value):[];
  const children=entries.slice(page*40,page*40+40);
  return <section className="entry-browser">
    <div className="actions">
      <button className="small secondary" disabled={!path.length} onClick={()=>{setPath(path.slice(0,-1));setPage(0);}}>Up one level</button>
      <code className="checksum">{['data',...path].join(' / ')}</code>
    </div>
    {children.length>0?<div className="entry-list">{children.map(([key,item])=>item&&typeof item==='object'
      ? <button className="entry-row" key={key} onClick={()=>{setPath([...path,key]);setPage(0);}}><span>{key}</span><small>{Array.isArray(item)?`${item.length} items`:`${Object.keys(item).length} fields`}</small></button>
      : <div className="entry-row" key={key}><span>{key}</span><code>{item==null?'Unavailable':String(item)}</code></div>)}</div>
      : <p>{entries.length?'No entries on this page.':value == null?'Unavailable':String(value)}</p>}
    {entries.length>40&&<div className="actions">
      <button className="small secondary" disabled={page===0} onClick={()=>setPage(page-1)}>Previous entries</button>
      <span>{page*40+1}–{Math.min(entries.length,page*40+40)} of {entries.length}</span>
      <button className="small secondary" disabled={(page+1)*40>=entries.length} onClick={()=>setPage(page+1)}>Next entries</button>
    </div>}
  </section>;
}

function Cases({rows,id}) {
  const [index,setIndex]=useState(0);
  const row=rows[index];
  const numbers=Object.keys(rows[0]??{}).filter(key=>typeof rows[0][key]==='number'&&rows.some(item=>typeof item[key]==='number'));
  const [field,setField]=useState(numbers[0]??'');
  const plot=useMemo(()=>rows.flatMap((item,i)=>typeof item[field]==='number'?[[id==='lif-single-spike'?item.time_ms:i,item[field]]]:[]),[rows,field,id]);
  return <>
    {id==='lif-single-spike'&&<Plot series={[{name:'Recorded voltage',points:rows.slice(0,1500).map(item=>[item.time_ms,item.voltage_mV])}]}
      label="First 150 ms of the recorded LIF experiment" xLabel="Time (ms)" yLabel="Membrane potential (mV)"
      cursor={index<1500?row?.time_ms:undefined}/>}
    {numbers.length>0&&id!=='lif-single-spike'&&<><Select label="Numeric field" value={field} onChange={setField}>
      {numbers.map(number=><option key={number} value={number}>{number}</option>)}</Select>
      {plot.length>1&&<Plot series={[{name:field,points:plot}]} label={`Recorded field ${field}, in export order`} xLabel="Record index" yLabel={field} cursor={index}/>}</>}
    <Timeline length={rows.length} index={index} setIndex={setIndex}/>
    {row&&<Entries key={index} object={row}/>}
  </>;
}

function WorkbenchRecord({data}) {
  const row=data[0];
  const selected=row.plans.find(plan=>plan.selected) ?? row.plans[0];
  const fields=Object.keys(selected);
  return <>
    <p>Case <code>{row.case}</code> · goal object {row.goal} · executed objects {row.actual.join(' → ')} · {row.success?'goal reached':'goal missed'}.</p>
    <Table caption="Recorded candidate paths" rows={row.plans.map(plan=>Object.fromEntries(fields.map(key=>[key,plan[key]])))} columns={fields.filter(name=>name!=='distributions').slice(0,7)}/>
  </>;
}

function Results({payload,id}) {
  const data=payload.data??payload.scores;
  if (id==='synthesis-workbench') return <><WorkbenchRecord data={data}/><details><summary>Explore complete workbench data</summary><Entries object={data}/></details></>;
  if (data?.weights&&data?.positions) return <><Graph data={data}/><details><summary>Raw arrays</summary><Entries object={data}/></details></>;
  if (id==='equinox-quiet') return <><OscillatorRecord data={data}/><details><summary>Raw arrays</summary><Entries object={data}/></details></>;
  if (Array.isArray(data)) return <Cases rows={data} id={id}/>;
  return <Entries object={data}/>;
}

export function DatasetView({id, info}) {
  const file=useResource(id?`data/${id}.json`:null);
  if (!file.data) return <ResourceState resource={file}/>;
  const payload=file.data;
  return <article className="instrument lab-instrument dataset">
    <div className="instrument-title"><div><span className="mode">Recorded experiment</span><h2>{titleCase(id)}</h2></div>
      <Download path={`data/${id}.json`}>Download recording</Download></div>
    <p>{payload.limitations??info?.limitations}</p>
    <Results payload={payload} id={id}/>
    <Provenance info={{...info,...payload}}/>
  </article>;
}

export default function Recorded({ids,id,link}) {
  const index=useResource('data/TRACE_INDEX.json');
  if (!index.data) return <ResourceState resource={index}/>;
  const list=index.data.datasets.filter(item=>!ids?.length||ids.includes(item.id));
  const selected=list.find(item=>item.id===id)??list[0];
  return <>
    <Select label="Recorded dataset" value={selected.id} onChange={link}>
      {list.map(item=><option key={item.id} value={item.id}>{titleCase(item.id)} · {item.experiment}</option>)}
    </Select>
    <DatasetView key={selected.id} id={selected.id} info={selected}/>
  </>;
}
