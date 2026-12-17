import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import '@fontsource-variable/inter';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '../styles/site.css';
import Home from './Home';
import {Icon,Mark,Heading,Slider,useResource} from '../components/ui';
import {route,sections,labs,titleCase} from '../data/catalog';
import {playSound,readAudio} from '../audio';
import {Appreciation,Magnetic,Segments,Toggle,VelocityTilt} from '../motion';

const views={
  architectures:lazy(()=>import('./Architectures')),laboratory:lazy(()=>import('../laboratories/Laboratory')),
  benchmark:lazy(()=>import('./Benchmark')),research:lazy(()=>import('./Research')),
  sideways:lazy(()=>import('./Sideways')),book:lazy(()=>import('./Book')),
};
function getParts() {
  try {return location.hash.replace(/^#\/?/,'').split('/').filter(Boolean).map(decodeURIComponent);}
  catch {return ['unavailable'];}
}

function Search({dialog,active,onClose}) {
  const [query,setQuery]=useState('');
  const studies=useResource(active?'data/EXPERIMENT_INDEX.json':null);
  const architecture=useResource(active?'data/ARCHITECTURE_INDEX.json':null);
  const recordings=useResource(active?'data/TRACE_INDEX.json':null);
  const collection=[
    ...sections.map(([path,name])=>({name,type:'Section',path:route(path)})),
    ...labs.map(item=>({name:item.name,type:'Laboratory',path:route('laboratory',item.id)})),
    ...architecture.data?.items.map(item=>({name:item.id,type:'Architecture',path:route('architectures',item.id),keywords:item.native_path}))??[],
    ...studies.data?.items.map(item=>({name:item.title.includes(item.id)?item.title:`${item.id} · ${item.title}`,type:'Study',path:route('research',item.id),keywords:`${item.finding} ${item.category}`}))??[],
    ...recordings.data?.datasets.map(item=>({name:titleCase(item.id),type:'Recording',path:route('laboratory','recordings',item.id),keywords:`${item.architecture} ${item.experiment}`}))??[],
  ];
  const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const results=collection.filter(item=>terms.every(term=>`${item.name} ${item.type} ${item.keywords??''}`.toLowerCase().includes(term))).slice(0,24);
  return <dialog ref={dialog} className="search-dialog" aria-labelledby="search-title" onClose={onClose} onClick={event=>{if(event.target===event.currentTarget)dialog.current.close();}}>
    <section><div className="instrument-title"><h2 id="search-title">Search GENESIS</h2>
      <button className="icon-button" aria-label="Close search" onClick={()=>dialog.current.close()}><Icon name="close"/></button></div>
      <label className="search-entry"><Icon name="search"/><input autoFocus type="search" placeholder="Search studies, models and recordings" aria-label="Search studies, models and recordings"
        value={query} onChange={event=>setQuery(event.target.value)}/></label>
      <div className="search-results">
        {results.map(item=><a key={item.path} href={item.path} onClick={()=>dialog.current.close()}><span>{item.name}</span><small>{item.type}</small></a>)}
        {!results.length&&<p role="status">No matching pages or experiments.</p>}
      </div>
    </section>
  </dialog>;
}

function About() {
  return <div className="page wrap">
    <Heading label="GENESIS Research Preview v0.1" title="About the observatory">Research into the computational mechanisms that let a system extract information from experience and use it later.</Heading>
    <div className="about-grid">
      <section className="reading-section"><h2>From activity to action</h2><p>The project began with a spiking neuron and developed mechanisms for perception, temporal state, associative memory and bounded planning. The reference hybrid uses the AEON checkpoint, MNEMOSYNE’s persistent cue store, and NOESIS’s learned transition model and external planner.</p>
        <a className="text-link" href={route('laboratory','think')}>Open the flagship demonstration <Icon name="diagonal"/></a></section>
      <section className="reading-section"><h2>What the experiments measured</h2><p>GCB-1 tests finite task behavior with explicit action and goal interfaces. Integrated performance replicated across nine independently initialized checkpoints, and conventional controls tied the clean results. Consciousness, subjective experience, free will and AGI were outside the tested hypotheses.</p>
        <a className="text-link" href={route('benchmark')}>Explore the frozen benchmark <Icon name="diagonal"/></a></section>
      <section className="reading-section"><h2>Three ways to inspect a result</h2><p>Recorded experiments open archive data. Browser experiments run supported mathematical operations in a worker, including the relay workbench with checkpoint-derived observation frames. The original Python engine runs locally from the frozen research checkout.</p>
        <a className="text-link" href={route('laboratory','recordings')}>Browse data and provenance <Icon name="diagonal"/></a></section>
      <section className="reading-section"><h2>Data and preferences</h2><p>Theme, audio choices and appreciation are stored on this device. Public browser runs require no account or remote computation service. Laboratory session JSON is downloaded when requested.</p>
        <div className="actions"><Appreciation/><a className="button secondary" href={route('motion')}>Genesis Motion showcase</a></div></section>
    </div>
  </div>;
}

function MotionPage() {
  const [enabled,setEnabled]=useState(false);
  const [pick,setPick]=useState('A');
  const [progress,setProgress]=useState(35);
  return <div className="page wrap"><Heading label="Interaction system" title="Genesis Motion">Explore the controls used to operate the observatory.</Heading>
    <section className="instrument lab-instrument motion-showcase"><h2>Controls and feedback</h2>
      <div><h3>Toggle Squash</h3><Toggle checked={enabled} onChange={setEnabled}>Demonstration toggle</Toggle></div>
      <div><h3>Tap Pill Glide</h3><Segments label="Demonstration segments" options={ [['A','First'],['B','Second'],['C','Third']] } value={pick} onChange={setPick}/></div>
      <div><h3>Magnetic Button</h3><Magnetic className="primary" href={route('laboratory','think')}>Open the workbench</Magnetic></div>
      <div><h3>Elastic slider</h3><Slider label="Scrubber demonstration" min={0} max={100} value={progress} onChange={setProgress}/></div>
      <div><h3>Liquid Heart</h3><Appreciation/></div>
      <div><h3>Velocity Tilt</h3><VelocityTilt><Mark/> GENESIS</VelocityTilt></div>
      <div><h3>Timeline and loading feedback</h3><a href={route('laboratory','recordings','lif-single-spike')}>Open a recording</a></div>
    </section></div>;
}

function Shell() {
  const [parts,setParts]=useState(getParts);
  const [theme,setTheme]=useState(()=>localStorage.getItem('genesis-theme')??'system');
  const [audio,setAudio]=useState(readAudio);
  const [menu,setMenu]=useState('');
  const [searchActive,setSearchActive]=useState(false);
  const dialog=useRef(null), main=useRef(null);
  const [section='']=parts;
  const title=sections.find(([key])=>key===section)?.[1]??'Observatory';
  function openSearch() {
    setMenu('');
    if(!dialog.current.open) {setSearchActive(true);dialog.current.showModal();}
  }
  useEffect(()=>{
    const hash=()=>{
      const next=getParts();
      const update=()=>{setParts(next);setMenu('');};
      if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches
        && ['architectures','research'].includes(next[0])) {
        document.startViewTransition(()=>flushSync(update));
      } else update();
    };
    const key=event=>{
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openSearch();}
      if(event.key==='Escape')setMenu('');
    };
    window.addEventListener('hashchange',hash);window.addEventListener('keydown',key);
    return ()=>{window.removeEventListener('hashchange',hash);window.removeEventListener('keydown',key);};
  },[]);
  useEffect(()=>{
    window.scrollTo({top:0,behavior:'instant'});
    document.title=section?`${title} · GENESIS`:'GENESIS · The Cognitive Observatory';
  },[parts,section,title]);
  useEffect(()=>{
    const preference=matchMedia('(prefers-color-scheme: dark)');
    const apply=()=>{
      const active=theme==='system'?(preference.matches?'dark':'light'):theme;
      document.documentElement.dataset.theme=active;
      document.querySelector('meta[name="theme-color"]').content=active==='dark'?'#171f29':'#f6f4ef';
    };
    apply();localStorage.setItem('genesis-theme',theme);preference.addEventListener('change',apply);
    return ()=>preference.removeEventListener('change',apply);
  },[theme]);
  useEffect(()=>{localStorage.setItem('genesis-audio',JSON.stringify(audio));},[audio]);
  const setSound=(key,value)=>{
    const next={...audio,[key]:value};setAudio(next);
    if(key==='enabled'&&value||key==='volume')playSound(next,'confirm');
  };
  const toggle=target=>setMenu(menu===target?'':target);
  const View=views[section];
  return <>
    <a className="skip" href="#main" onClick={event=>{event.preventDefault();main.current.focus();}}>Skip to content</a>
    <header className="site-header"><div className="wrap navbar">
      <a className="wordmark" href={route()} aria-label="GENESIS overview"><Mark/><span>GENESIS</span></a>
      <nav className={`main-nav ${menu==='nav'?'nav-open':''}`} aria-label="Primary">
        {sections.map(([key,name])=><a key={key} href={route(key)} aria-current={section===key?'page':undefined} onClick={()=>{setMenu('');playSound(audio,'select');}}>{name}</a>)}
      </nav>
      <div className="utilities">
        <button className="icon-button search-trigger" aria-label="Search" title="Search (Ctrl or ⌘ K)" onClick={openSearch}><Icon name="search"/></button>
        <div className="utility">
          <button className="icon-button" onClick={()=>toggle('theme')} aria-label="Theme settings" title="Theme" aria-expanded={menu==='theme'}><Icon name="sun"/></button>
          {menu==='theme'&&<div className="origin-menu"><h2>Appearance</h2>
            { [['system','System preference'],['light','Porcelain · light'],['dark','Obsidian · dark']].map(([key,name])=>
              <button key={key} aria-pressed={theme===key} onClick={()=>{setTheme(key);setMenu('');playSound(audio,'theme');}}>{theme===key?'✓ ':''}{name}</button>)}</div>}
        </div>
        <div className="utility">
          <button className="icon-button audio-trigger" onClick={()=>toggle('audio')} aria-label="Audio settings" title="Audio" aria-expanded={menu==='audio'}><Icon name="audio"/></button>
          {menu==='audio'&&<div className="origin-menu audio-menu"><h2>Genesis Audio</h2><Toggle checked={audio.enabled} onChange={value=>setSound('enabled',value)}>Enable audio</Toggle>
            <Toggle checked={audio.muted} onChange={value=>setSound('muted',value)}>Mute all</Toggle>
            <Toggle checked={audio.interface} onChange={value=>setSound('interface',value)}>Interface feedback</Toggle>
            <Toggle checked={audio.scientific} onChange={value=>setSound('scientific',value)}>Scientific sonification</Toggle>
            <Slider label="Master volume" value={audio.volume} min={0} max={1} step={.05} onChange={value=>setSound('volume',value)}>{Math.round(audio.volume*100)}%</Slider>
          </div>}
        </div>
        <button className="icon-button menu-trigger" onClick={()=>toggle('nav')} aria-label="Navigation menu" aria-expanded={menu==='nav'}><Icon name={menu==='nav'?'close':'menu'}/></button>
      </div>
    </div></header>
    <Search dialog={dialog} active={searchActive} onClose={()=>setSearchActive(false)}/>
    <main id="main" ref={main} tabIndex="-1" key={parts.join('/')} className="route-frame">
      <Suspense fallback={<div className="wrap page skeleton" role="status">Loading {title}<i/><i/></div>}>
        {section===''?<Home/>:section==='about'?<About/>:section==='motion'?<MotionPage/>:View?<View parts={parts}/>:<div className="wrap page"><Heading title="This page is unavailable"/><a href={route()}>Return to Overview</a></div>}
      </Suspense>
    </main>
    <footer className="site-footer"><div className="wrap footer-inner"><div><a className="wordmark" href={route()}><Mark/>GENESIS</a><p>Computational cognition research · Preview v0.1</p></div>
      <div className="footer-links"><a href={route('about')}>About</a><a href={route('research')}>Research</a><a href={route('motion')}>Genesis Motion</a></div></div></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<Shell/>);
