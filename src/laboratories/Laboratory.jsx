import {Heading,Icon} from '../components/ui';
import {labs,route} from '../data/catalog';
import Relay,{MemoryLab} from './Relay';
import Recorded from './Recorded';
import Observe from './Observe';
import {InitiativeComparison,LocalProtocol,ReplayComparison} from './Comparisons';

export default function Laboratory({parts}) {
  const [,id,recording]=parts;
  const lab=labs.find(item=>item.id===id);
  const recorded = Boolean(recording&&recording!=='live')||['dream','initiative','recordings'].includes(id);
  const change = name=>{window.location.hash=route('laboratory',id,name);};
  return <div className="wrap page laboratory-page">
    <Heading label={lab?'Cognitive Laboratory':undefined} title={lab?.name??'The Cognitive Laboratory'}>
      {lab?.description??'Run bounded experiments and inspect the evidence behind computational cognition.'}
    </Heading>
    {(!id||id==='think')&&<p className="challenge-entrance"><a className="text-link" href={route('challenge')}>Start with the guided Thinking Challenge <Icon name="diagonal" size={16}/></a></p>}
    <nav className="lab-tabs" aria-label="Laboratories">
      {labs.map(item=><a key={item.id} aria-current={id===item.id?'page':undefined} href={route('laboratory',item.id)}>{item.name}</a>)}
    </nav>
    {!lab&&<div className="research-list">{labs.map(item=><a key={item.id} className={`research-row tone-${item.tone}`} href={route('laboratory',item.id)}>
      <h2>{item.name}</h2><p>{item.description}</p><Icon name="diagonal"/></a>)}</div>}
    {lab&&<>
      {!['dream','initiative','recordings'].includes(id)&&<div className="actions mode-links">
        <a aria-current={!recorded?'page':undefined} href={route('laboratory',id)}>Interactive laboratory</a>
        <a aria-current={recorded?'page':undefined} href={route('laboratory',id,lab.data[0])}>Recorded experiment</a>
      </div>}
      {!recorded&&id==='think'&&<Relay key="think" initialArchitecture={parts[3]}/>}
      {!recorded&&id==='imagine'&&<Relay key="imagine" imagine/>}
      {!recorded&&id==='remember'&&<MemoryLab/>}
      {!recorded&&id==='observe'&&<Observe/>}
      {id==='dream'&&<ReplayComparison/>}
      {id==='initiative'&&<InitiativeComparison/>}
      {['dream','initiative'].includes(id)&&<LocalProtocol defaultProtocol={id}/>}
      {recorded&&<Recorded ids={lab.data} id={recording} link={change}/>}
      {id==='initiative'&&<div className="notice"><strong>Matched schedule tie</strong> · The internal trigger and the externally timed selector both reached 19/72. Context-banked adaptation relied on a supplied regime identifier and sufficient changed-rule observations. <a href={route('benchmark','LRN')}>Inspect adaptation scores</a></div>}
      {id==='dream'&&<div className="notice"><strong>Failed improvement criterion</strong> · Generated experience provides no new true outcomes. Inspect matched real replay, shuffled successors and extra experience in the <a href={route('benchmark','DRM')}>GCB-1 replay scorecard</a>.</div>}
    </>}
  </div>;
}
