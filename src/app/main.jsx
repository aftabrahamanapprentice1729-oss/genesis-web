import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import '@fontsource-variable/geist/wght.css';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '../styles/site.css';
import '../styles/journey.css';
import Home from './Home';
import {Icon,Mark,Heading,Slider,useResource} from '../components/ui';
import {route,sections,labs,titleCase} from '../data/catalog';
import {playSound,readAudio,syncAtmosphere} from '../audio';
import {finishInk,inkFrom} from '../motion/ink';
import owner from '../data/owner-profile';
import {Appreciation,Magnetic,Segments,Toggle,VelocityTilt} from '../motion';

const navigation=[['','Journey'],['architectures','Architectures'],['laboratory','Laboratory'],['sideways','Sideways'],['library','Research Library'],['about','About']];
const views={
  challenge:lazy(()=>import('../laboratories/Challenge')),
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
    ...[...sections,['library','Research Library'],['challenge','Thinking Challenge']].map(([path,name])=>({name,type:'Section',path:route(path)})),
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

function Library() {
  const shelves=[
    ['research','Research archive','Read the original studies, including partial and negative findings.'],
    ['benchmark','GCB-1 benchmark','Compare tested systems and conventional controls on the same tasks.'],
    ['book','Genesis Book','Follow the mathematics from a single neuron to learned planning.'],
    ['laboratory/recordings','Recorded experiments','Inspect the underlying observations and their provenance.'],
  ];
  return <div className="wrap page"><Heading title="Research Library">Follow a result back to the experiment, the mathematics, or the observations behind it.</Heading>
    <div className="research-list">{shelves.map(([path,name,description])=><a className="research-row" key={path} href={route(...path.split('/'))}><h2>{name}</h2><p>{description}</p><Icon name="diagonal"/></a>)}</div>
  </div>;
}

function About() {
  return <div className="page wrap">
    <Heading title="About the observatory">GENESIS began with a question about what simple neural activity could become through experience.</Heading>
    <div className="about-grid">
      <section className="reading-section about-creator"><h2>Creator and author</h2>
        <p><strong>By {owner.creator}</strong></p>
        {owner.affiliation&&<p>{owner.affiliation}. Affiliation is listed for biographical context.</p>}
        {owner.links.length>0&&<ul>{owner.links.map(({label,url})=><li key={url}><a href={url}>{label}</a></li>)}</ul>}
      </section>
      <section className="reading-section"><h2>The initial spark</h2><p>The project began with the spark hypothesis and drew inspiration from Isaac Asimov’s <i>Robot Dreams</i> and questions about artificial minds raised by Vision and Ultron. The hypothesis asked whether simple activity could develop into useful behavior through experience.</p></section>
      <section className="reading-section"><h2>The research journey</h2><p>GENESIS explored recurrent dynamics, fractal structures, complex-valued oscillators, temporal representations, associative memory, imagination and functional reasoning.</p>
        <a className="text-link" href={route('research')}>Browse the studies</a></section>
      <section className="reading-section"><h2>Method and evidence</h2><p>The experiments use defined tasks, recorded evidence and conventional controls. The integrated system reached new objectives on a bounded task. The strongest controls matched the clean results. Subjective experience and general intelligence were outside the experiment.</p>
        <a className="text-link" href={route('library')}>Open the Research Library</a></section>
      <section className="reading-section"><h2>Credits and licensing</h2><p>Original GENESIS visuals and synthesized audio accompany the research. The interface uses Manrope, Geist, JetBrains Mono, React, KaTeX and Three.js.</p><p>{owner.license||'Licensing decisions for the project software, research data and model checkpoints are pending.'}</p>
        <p><a href="./licenses/project-mit.txt">MIT license</a> · <a href="./licenses/project-cc-by-4.0.txt">CC BY 4.0 attribution notice</a></p>
        <details><summary>Third-party license notices</summary>
          <ul>{[['manrope','Manrope'],['geist','Geist'],['jetbrains-mono','JetBrains Mono'],['react','React'],['react-dom','React DOM'],['katex','KaTeX'],['three','Three.js']].map(([id,name])=><li key={id}><a href={`./licenses/${id}.txt`}>{name}</a></li>)}</ul>
        </details></section>
      <section className="reading-section"><h2>Preferences and project links</h2><p>Appearance and audio preferences stay on this device. Session exports are created when requested.</p>
        <div className="actions"><Appreciation/><a className="button secondary" href={route('motion')}>Genesis Motion</a></div></section>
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
  const title=[...navigation,...sections,['challenge','Thinking Challenge']].find(([key])=>key===section)?.[1]??'Observatory';
  const primarySection=['research','benchmark','book'].includes(section)?'library':section==='challenge'?'laboratory':section;
  function openSearch() {
    setMenu('');
    if(!dialog.current.open) {setSearchActive(true);dialog.current.showModal();}
  }
  useEffect(()=>{
    const hash=()=>{
      finishInk();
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
    document.title=section?`${title} · ${owner.release}`:owner.release;
  },[parts,section,title]);
  const applyTheme=(preference)=>{
    const active=preference==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):preference;
    document.documentElement.dataset.theme=active;
    document.querySelector('meta[name="theme-color"]').content=active==='dark'?'#171922':'#f5f0e7';
  };
  useEffect(()=>{
    const preference=matchMedia('(prefers-color-scheme: dark)');
    const sync=()=>{finishInk();applyTheme(localStorage.getItem('genesis-theme')??'system');};
    preference.addEventListener('change',sync);
    return ()=>preference.removeEventListener('change',sync);
  },[]);
  const chooseTheme=(key,element)=>{
    finishInk();
    localStorage.setItem('genesis-theme',key);
    setTheme(key);
    const dark=key==='dark'||(key==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);
    if((document.documentElement.dataset.theme==='dark')!==dark)inkFrom(element,dark,()=>applyTheme(key));
    else applyTheme(key);
    setMenu('');
    playSound(audio,'theme');
  };
  useEffect(()=>{
    const resume=()=>syncAtmosphere(readAudio(),true);
    window.addEventListener('pointerdown',resume,{once:true});
    window.addEventListener('keydown',resume,{once:true});
    return ()=>{window.removeEventListener('pointerdown',resume);window.removeEventListener('keydown',resume);};
  },[]);
  const setSound=(key,value)=>{
    const next={...audio,[key]:value};setAudio(next);
    localStorage.setItem('genesis-audio',JSON.stringify(next));
    syncAtmosphere(next,true);
    if(key==='interfaceVolume')playSound(next,'confirm');
  };
  const toggle=target=>setMenu(menu===target?'':target);
  const View=views[section];
  return <>
    <a className="skip" href="#main" onClick={event=>{event.preventDefault();main.current.focus();}}>Skip to content</a>
    <header className="site-header"><div className="wrap navbar">
      <a className="wordmark" href={route()} aria-label="GENESIS overview"><Mark/><span>GENESIS</span></a>
      <nav className={`main-nav ${menu==='nav'?'nav-open':''}`} aria-label="Primary">
        {navigation.map(([key,name])=><a key={key} href={route(key)} aria-current={primarySection===key?'page':undefined} onClick={()=>{setMenu('');playSound(audio,'select');}}>{name}</a>)}
      </nav>
      <div className="utilities">
        <button className="icon-button search-trigger" aria-label="Search" title="Search (Ctrl or ⌘ K)" onClick={openSearch}><Icon name="search"/></button>
        <div className="utility">
          <button className="icon-button" onClick={()=>toggle('theme')} aria-label="Theme settings" title="Theme" aria-expanded={menu==='theme'}><Icon name="sun"/></button>
          {menu==='theme'&&<div className="origin-menu"><h2>Appearance</h2>
            { [['system','System preference'],['light','Porcelain · light'],['dark','Obsidian · dark']].map(([key,name])=>
              <button key={key} aria-pressed={theme===key} onClick={event=>chooseTheme(key,event.currentTarget)}>{theme===key?'✓ ':''}{name}</button>)}</div>}
        </div>
        <div className="utility">
          <button className="icon-button audio-trigger" onClick={()=>toggle('audio')} aria-label="Audio settings" title="Audio" aria-expanded={menu==='audio'}><Icon name="audio"/></button>
          {menu==='audio'&&<div className="origin-menu audio-menu"><h2>Genesis Atmosphere</h2><Toggle checked={audio.enabled} onChange={value=>setSound('enabled',value)}>Enable audio</Toggle>
            <Toggle checked={audio.muted} onChange={value=>setSound('muted',value)}>Mute all</Toggle>
            <Toggle checked={audio.ambient} onChange={value=>setSound('ambient',value)}>Ambient soundscape</Toggle>
            <Toggle checked={audio.interface} onChange={value=>setSound('interface',value)}>Interface feedback</Toggle>
            <Toggle checked={audio.scientific} onChange={value=>setSound('scientific',value)}>Scientific sonification</Toggle>
            <Slider label="Master volume" value={audio.volume} min={0} max={1} step={.05} onChange={value=>setSound('volume',value)}>{Math.round(audio.volume*100)}%</Slider>
            <Slider label="Ambient volume" value={audio.ambientVolume} min={0} max={1} step={.05} onChange={value=>setSound('ambientVolume',value)}>{Math.round(audio.ambientVolume*100)}%</Slider>
            <Slider label="Interface sound volume" value={audio.interfaceVolume} min={0} max={1} step={.05} onChange={value=>setSound('interfaceVolume',value)}>{Math.round(audio.interfaceVolume*100)}%</Slider>
          </div>}
        </div>
        <button className="icon-button menu-trigger" onClick={()=>toggle('nav')} aria-label="Navigation menu" aria-expanded={menu==='nav'}><Icon name={menu==='nav'?'close':'menu'}/></button>
      </div>
    </div></header>
    <Search dialog={dialog} active={searchActive} onClose={()=>setSearchActive(false)}/>
    <main id="main" ref={main} tabIndex="-1" key={parts.join('/')} className="route-frame">
      <Suspense fallback={<div className="wrap page skeleton" role="status">Loading {title}<i/><i/></div>}>
        {section===''?<Home/>:section==='about'?<About/>:section==='library'?<Library/>:section==='motion'?<MotionPage/>:View?<View parts={parts}/>:<div className="wrap page"><Heading title="This page is unavailable"/><a href={route()}>Return to Overview</a></div>}
      </Suspense>
    </main>
    <footer className="site-footer"><div className="wrap footer-inner"><div><a className="wordmark" href={route()}><Mark/>GENESIS</a><p>{owner.release}</p><p>By {owner.creator} · {owner.copyright}</p></div>
      <div className="footer-links"><a href={route('about')}>About</a><a href={route('library')}>Research Library</a><a href={route('motion')}>Genesis Motion</a></div></div></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<Shell/>);
