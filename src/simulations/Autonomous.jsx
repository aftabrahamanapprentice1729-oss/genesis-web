import {useEffect,useState} from 'react';
import {Slider} from '../components/ui';
import {useEngine} from '../engines/useEngine';
import './simulation.css';

const directions=['North','East','South','West'];
export default function Autonomous(){
 const engine=useEngine();
 const [episode,setEpisode]=useState(null),[index,setIndex]=useState(0),[playing,setPlaying]=useState(false);
 const [speed,setSpeed]=useState(2),[food,setFood]=useState(12);
 useEffect(()=>{
  if(!playing||!episode)return;
  const timer=setInterval(()=>{if(!document.hidden)setIndex(i=>{if(i>=episode.steps.length){setPlaying(false);return i;}return i+1;});},1000/speed);
  return ()=>clearInterval(timer);
 },[playing,episode,speed]);
 async function start(){
  setEpisode(null);setIndex(0);setPlaying(false);
  const result=await engine.run('autonomous',{steps:80,food_energy:food},'autonomous',8766);
  if(result){setEpisode(result);setPlaying(true);}
 }
 const frame=index===0?episode?.initial:episode?.steps[index-1];
 return <section className="osc-lab eden-live"><div className="osc-intro"><span className="mode">Original Python engine · AEON checkpoint</span><h2>Can an agent keep going?</h2><p>Watch the trained agent use its own observations and action policy inside its developmental world.</p></div>
 <div className="osc-layout"><div className="eden-world">
  {frame?<div className="eden-world-grid" role="img" aria-label={`EDEN world, agent at row ${frame.position[0]+1}, column ${frame.position[1]+1}`}>
   {Array.from({length:49},(_,i)=>{
    const row=Math.floor(i/7),col=i%7,match=p=>p[0]===row&&p[1]===col;
    const kind=episode.initial.walls.some(match)?'wall':frame.food.some(match)?'food':'ground';
    return <div key={i} className={`world-cell world-${kind}`}>{kind==='food'?'✦':''}</div>;
   })}
   <div className="world-agent" style={{'--row':frame.position[0],'--col':frame.position[1],'--travel':`${Math.min(205,700/speed)}ms`}} aria-hidden="true"><span>◉</span></div>
  </div>:<div className="eden-empty"><span aria-hidden="true">✦</span><p>Start a session to watch the agent explore.</p></div>}
 </div><div className="osc-controls"><h3>Observe a lifetime</h3>
 <p>The original softmax policy chooses every action. This session continues the pinned juvenile checkpoint with learning disabled.</p>
 <div className="actions"><button className="primary" disabled={engine.busy} onClick={start}>{engine.busy?'Running…':'Start'}</button><button className="secondary" disabled={!episode} onClick={()=>setPlaying(!playing)}>{playing?'Pause':'Resume'}</button><button className="secondary" onClick={()=>{engine.cancel();setPlaying(false);setEpisode(null);setIndex(0);}}>Reset</button></div>
 {engine.error&&<p role="alert">{engine.error}</p>}
 {frame&&<div className="eden-stats" role="status"><p>Energy <strong>{frame.energy.toFixed(1)}</strong> / 100</p><p>Age {frame.age} · {frame.alive?'Alive':'Energy exhausted'}</p><p>{index? `Chose ${directions[frame.action]} · ${frame.ate?'ate food': 'continued exploring'}`:'Ready'}</p><p>Food sensed {frame.observation.slice(0,4).map((v,i)=>v?directions[i]:null).filter(Boolean).join(', ')||'none'}</p></div>}
 <details className="exhibit-settings"><summary>World and playback settings</summary>
  <Slider label="Food energy" min={6} max={24} value={food} onChange={setFood}>{food} energy</Slider>
  <p>Energy gained when the agent eats. Changes apply on the next start.</p>
  <Slider label="Playback speed" min={1} max={8} value={speed} onChange={setSpeed}>{speed} steps/s</Slider>
 </details>
 </div></div><details><summary>Start the local engine</summary><p>Run this command in a separate terminal, then press Start.</p><code className="block-code">OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 ../Genesis/.venv/bin/python -m local_engine.server ../Genesis --port 8766</code></details>
 <details><summary>What is being computed?</summary><p>The service creates an isolated copy of the trusted AEON checkpoint and advances the original model for up to 80 steps. The playback shows the actual action, observation, food and energy after each step. The checkpoint is unchanged.</p></details></section>;
}
