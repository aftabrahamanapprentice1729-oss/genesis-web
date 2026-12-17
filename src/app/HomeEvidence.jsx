import {useEffect,useRef,useState} from 'react';
import {Bars} from '../components/figures';
import {ResourceState,useResource} from '../components/ui';
import {percent,route} from '../data/catalog';

export default function HomeEvidence() {
  const target=useRef(null);
  const [visible,setVisible]=useState(false);
  const data=useResource(visible?'data/BENCHMARK_SUMMARY.json':null);
  useEffect(()=>{
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect();}
    },{rootMargin:'160px'});
    if(target.current)observer.observe(target.current);
    return ()=>observer.disconnect();
  },[]);
  const candidates=['AEON','TRINITY-S','AEON-S2-K1'];
  const metrics=['thinking_native','thinking_persistent'];
  const value=(candidate,metric)=>data.data?.architecture_summaries.find(item=>item.candidate===candidate&&item.metric===metric)?.mean;
  return <aside ref={target} className="instrument home-evidence">
    <span className="mode">Recorded GCB-1 comparison</span>
    <h3>Novel goals under a delayed cue</h3>
    {visible&&!data.data?<ResourceState resource={data}/>:data.data&&<Bars label="Mean native and persistent goal performance"
      names={candidates.flatMap(name=>metrics.map(metric=>`${name} · ${metric.endsWith('native')?'native':'persistent'}`))}
      values={candidates.flatMap(name=>metrics.map(metric=>value(name,metric)))} color="var(--memory)" format={percent}/>}
    <p>Each mean covers three independently initialized individuals. The relational control reached the same clean ceiling as the persistent hybrids.</p>
    <a className="text-link" href={route('benchmark','THK')}>Open benchmark and provenance</a>
  </aside>;
}
