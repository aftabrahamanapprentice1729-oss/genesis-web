import {useState} from 'react';
import {Coordinates} from '../components/figures';
import {ResourceState,useResource} from '../components/ui';
import {DatasetView} from '../laboratories/Recorded';
import Dynamics from '../laboratories/Dynamics';

function Snapshot({adam}){
  const id=adam?'adam-neural-snapshot':'chronos-state';
  const file=useResource(`data/${id}.json`);
  if(!file.data)return <ResourceState resource={file}/>;
  const data=file.data.data;
  return <section className="instrument">
    <span className="mode">Recorded developmental snapshot</span>
    {adam?<><Coordinates values={data['ADAM.core.V']} title="Membrane potential per unit (mV)"/>
      <Coordinates values={data['ADAM.core.S']} title="Spike flags at the recorded instant"/></>:
      <><Coordinates values={data['TRINITY.CHRONOS.x'].map(row=>row[0])} title="CHRONOS state · first coordinate"/>
        <Coordinates values={data['TRINITY.CHRONOS.x'].map(row=>row[1])} title="CHRONOS state · second coordinate"/></>}
    <p>Source <code>{file.data.source.path}</code></p>
  </section>;
}

export default function ProfileEvidence({item,note}){
  const [opened,setOpened]=useState(false);
  return <details className="core-recording" onToggle={event=>{if(event.currentTarget.open)setOpened(true);}}>
    <summary>Open an architecture-specific exhibit</summary>
    {opened&&(item.id==='ADAM'?<><Snapshot adam/><Dynamics type="lif" compact/></>:item.id==='CHRONOS'?<Snapshot/>:
      <DatasetView id={item.id==='EQUINOX'?'equinox-quiet':note.lab??item.dataset}/>)}
  </details>;
}
