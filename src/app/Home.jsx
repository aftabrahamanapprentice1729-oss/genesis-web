import {lazy,Suspense} from 'react';
import {HeroFigure} from '../components/figures';
import {Icon} from '../components/ui';
import {Magnetic} from '../motion';
import {route} from '../data/catalog';
import HomeEvidence from './HomeEvidence';
const Dynamics = lazy(() => import('../laboratories/Dynamics'));

const chapters = [
  ['III','Experience leaves a trace.','A neural response changes with its history. GENESIS compared native temporal state with separate mechanisms for storing and retrieving an observation.','Remember','laboratory','remember','memory'],
  ['IV','Tomorrow, imagined.','NOESIS advances a learned belief along alternative actions. Commit a plan to compare the prediction with what the environment actually returns.','Imagine','laboratory','imagine','imagination'],
  ['V','Learning to remember.','Native recall weakened across a delay in NOESIS. MNEMOSYNE held a 64-coordinate AEON cue with a gate trained on explicit frame roles. The role marker supplies relevance during this test.','Inspect the memory tests','laboratory','remember','memory'],
  ['VI','Thinking through possibilities.','A new goal arrives after learning. Follow how a cue, a learned transition model and bounded search contribute to selecting a plan.','Try the relay workbench','laboratory','think','experience'],
  ['VII','Where cognition breaks.','Generated replay failed to improve reliably over matched replay. Conventional controls tied the clean ceiling. The initiative trigger tied its matched external schedule, and adaptation depended on new evidence and a supplied regime cue.','Read the limitations','about',null,'imagination'],
];

export default function Home() {
  return <>
    <section className="hero wrap">
      <div className="hero-copy">
        <div className="eyebrow"><span/>Research Preview v0.1</div>
        <p className="hero-kicker">The Cognitive Observatory</p>
        <h1>What does it<br/> take to <em>think?</em></h1>
        <p className="hero-summary">A scientific observatory for computational cognition. Follow one neural event through memory, imagination and the search for a possible future.</p>
        <div className="actions hero-actions"><Magnetic href={route('laboratory','think')} className="primary">Enter the laboratory <Icon name="diagonal"/></Magnetic>
          <a className="button secondary" href={route('research')}>Explore the research</a></div>
      </div>
      <HeroFigure/>
    </section>
    <section className="evidence-strip" aria-label="Research preview scope"><div className="wrap evidence-inner">
      <span><Icon name="layers"/> <strong>12</strong> architectures</span>
      <span><Icon name="pulse"/> <strong>36</strong> recorded datasets</span>
      <span><Icon name="grid"/> <strong>8</strong> GCB-1 categories</span>
      <a href={route('about')}>Evidence and limitations <Icon name="diagonal" size={16}/></a>
    </div></section>
    <section className="wrap editorial spark" id="spark">
      <div className="section-copy"><div className="eyebrow"><span/>Chapter II · Neural dynamics</div><h2>It started with<br/> a spark.</h2>
        <p>Input current raises a neuron’s membrane potential. Leak pulls the voltage back toward rest. At threshold, the model emits a spike and resets. In recurrent networks, spikes can excite or inhibit other neurons.</p>
        <a className="text-link" href={route('sideways','lif')}>Explore threshold and refractory dynamics <Icon name="diagonal" size={16}/></a></div>
      <Suspense fallback={<div className="skeleton" role="status">Loading the neuron instrument</div>}><Dynamics compact/></Suspense>
    </section>
    <div className="wrap chapter-list">{chapters.map(([number,title,description,link,section,id,tone])=><section className={`chapter tone-${tone}`} key={title}>
      <span className="chapter-numeral">{number}</span><h2>{title}</h2>
      <div><p>{description}</p><a className="text-link" href={route(section,id)}>{link} <Icon name="diagonal" size={16}/></a>
        {number==='V'&&<HomeEvidence/>}</div>
    </section>)}</div>
    <section className="explore-band"><div className="wrap"><div className="eyebrow"><span/>Chapter VIII</div><h2>Explore GENESIS.</h2>
      <div className="explore-links">{[['laboratory','Cognitive Laboratory'],['architectures','Architecture library'],['benchmark','GCB-1 benchmark'],['research','Research archive'],['sideways','Sideways'],['book','Genesis Book']].map(([id,name])=><a href={route(id)} key={id}>{name}<Icon name="diagonal"/></a>)}</div>
    </div></section>
  </>;
}
