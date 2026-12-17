import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {Icon} from '../components/ui';
import {Magnetic} from '../motion';
import {route} from '../data/catalog';
const Spatial=lazy(()=>import('./Spatial'));

const entrances=[
  ['architectures','Architectures','Meet the systems behind the experiments.','layers'],
  ['laboratory','Laboratory','Try the mechanisms yourself.','pulse'],
  ['sideways','Sideways','Explore neural dynamics and simulated worlds.','grid'],
  ['library','Research Library','Read the studies, mathematics and benchmark.','book'],
];

function Origin() {
  const [stage,setStage]=useState(0);
  const [ready,setReady]=useState(false);
  const scene=useRef(null);
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){setReady(true);observer.disconnect();}});
    observer.observe(scene.current);
    return ()=>observer.disconnect();
  },[]);
  return <figure className="origin-figure">
    <div className="origin-field" ref={scene}>
      <div className="origin-reticle" aria-hidden="true"/>
      {ready&&<Suspense fallback={null}><Spatial stage={stage}/></Suspense>}
      <div className="origin-caption"><span>Conceptual artwork</span><span aria-live="polite">{['One active point','Connections','Interconnected activity'][stage]}</span></div>
      <button className="origin-button" onClick={()=>setStage(value=>(value+1)%3)}>{['Follow the spark','Reveal the network','Return to the spark'][stage]} <Icon name="arrow" size={16}/></button>
    </div>
  </figure>;
}

export default function Home() {
  return <div className="journey">
    <section className="journey-hero wrap">
      <div className="journey-intro"><p className="journey-context"><span/> GENESIS RESEARCH PREVIEW</p>
        <h1>What does it<br/> take to <em>think?</em></h1>
        <p className="journey-lead">Could something as simple as a signal begin to behave differently through experience? GENESIS follows that question from one active point to a system that can weigh what might happen next.</p>
        <div className="actions"><Magnetic className="primary" href={route('challenge')}>Try the Thinking Challenge <Icon name="diagonal" size={16}/></Magnetic></div>
      </div>
      <Origin/>
    </section>
    <section className="journey-story wrap" aria-label="From experience to decision">
      <div className="story-head"><p className="journey-context"><span/> FROM SIGNAL TO DECISION</p><h2>What changes<br/> with experience?</h2></div>
      <div className="story-steps">
        <article><span className="story-marker experience-marker" aria-hidden="true">∿</span><div><h3>Experience leaves a trace.</h3><p>The same signal can lead to a different response depending on what came before.</p><a href={route('sideways','lif')}>Try a single neuron</a></div></article>
        <article><span className="story-marker memory-marker" aria-hidden="true">◉</span><div><h3>Memory carries it forward.</h3><p>If an early clue still matters later, the system needs a way to keep it through distractions.</p><a href={route('laboratory','remember')}>Test a delayed cue</a></div></article>
        <article><span className="story-marker imagination-marker" aria-hidden="true">⑂</span><div><h3>Imagination opens a choice.</h3><p>A learned model lets the system examine several possible routes before taking one.</p><a href={route('laboratory','imagine')}>Explore possible futures</a></div></article>
      </div>
    </section>
    <section className="journey-thinking"><div className="wrap thinking-inner"><div><p className="journey-context"><span/> THINKING CHALLENGE</p><h2>Give it somewhere<br/> new to go.</h2></div><div><p>Let the system learn a small relay world. Then set a destination and compare its prediction with the route it actually takes.</p><a className="button primary" href={route('challenge')}>Start the challenge <Icon name="diagonal" size={16}/></a></div></div></section>
    <section className="wrap journey-discovery"><h2>What did we discover?</h2><div><p>The integrated system reached unfamiliar goals in a small, defined world. The strongest conventional controls matched its clean results. Generated replay failed to improve results reliably.</p><a className="text-link" href={route('benchmark')}>See the evidence and limits <Icon name="diagonal" size={16}/></a></div></section>
    <section className="wrap journey-explore"><h2>Keep exploring.</h2><div>{entrances.map(([id,label,desc,icon])=><a href={route(id)} key={id}><Icon name={icon}/><strong>{label}</strong><span>{desc}</span><Icon name="diagonal" size={16}/></a>)}</div></section>
  </div>;
}
