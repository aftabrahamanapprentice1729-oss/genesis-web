import {useEffect,useRef,useState} from 'react';
import {Slider} from '../components/ui';
import {DatasetView} from '../laboratories/Recorded';
import {initialOscillators,oscillatorStep} from './oscillator';
import './simulation.css';

export default function Equinox(){
 const canvas=useRef(null),state=useRef(initialOscillators()),uncoupled=useRef(initialOscillators()),settings=useRef({});
 const [running,setRunning]=useState(true),[frequency,setFrequency]=useState(8),[growth,setGrowth]=useState(-.004),[coupling,setCoupling]=useState(.012);
 const [stimulus,setStimulus]=useState(0),[tick,setTick]=useState(0),[amplitude,setAmplitude]=useState(.22);
 const [evidence,setEvidence]=useState(false),[compare,setCompare]=useState(false);
 const compareRef=useRef(compare);compareRef.current=compare;
 settings.current={frequency,growth,coupling,stimulus};
 const draw=()=>{
  const el=canvas.current;if(!el)return;
  const ctx=el.getContext('2d'),w=el.width,h=el.height,cx=w/2,cy=h/2,scale=Math.min(w,h)*.36;
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle='#a6c2c62c';ctx.lineWidth=1;
  for(let r=1;r<=4;r++){ctx.beginPath();ctx.arc(cx,cy,scale*r/4,0,Math.PI*2);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(0,cy);ctx.lineTo(w,cy);ctx.moveTo(cx,0);ctx.lineTo(cx,h);ctx.stroke();
  if(compareRef.current)uncoupled.current.forEach(z=>{ctx.beginPath();ctx.arc(cx+z.x*scale,cy-z.y*scale,5,0,Math.PI*2);ctx.strokeStyle='#eac7a8';ctx.stroke();});
  state.current.forEach((z,i)=>{
   const x=cx+z.x*scale,y=cy-z.y*scale;
   ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x,y);ctx.strokeStyle=i===0?'#e1b492a0':'#93c9c667';ctx.stroke();
   ctx.beginPath();ctx.arc(x,y,i===0?7:4,0,Math.PI*2);ctx.fillStyle=i===0?'#f3c8a2':'#9ed8d2';ctx.fill();
  });
 };
 const step=()=>{
  state.current=oscillatorStep(state.current,settings.current);
  uncoupled.current=oscillatorStep(uncoupled.current,{...settings.current,coupling:0});
  setTick(t=>t+1);setAmplitude(Math.hypot(state.current[0].x,state.current[0].y));draw();
 };
 useEffect(()=>{draw();},[]);
 useEffect(()=>{
  if(!running)return;
  let timer=setInterval(()=>{if(!document.hidden)step();},40);
  return ()=>clearInterval(timer);
 },[running]);
 function reset(){state.current=initialOscillators();uncoupled.current=initialOscillators();setTick(0);setAmplitude(Math.hypot(state.current[0].x,state.current[0].y));draw();}
 return <section className="osc-lab">
  <div className="osc-intro"><span className="mode">Interactive numerical model · educational population</span><h2>Can a signal keep its rhythm?</h2>
   <p>Each point is a complex state. Its angle shows phase and its distance from the center shows amplitude. Adjust the environment and watch the states respond.</p></div>
  <div className="osc-layout"><div className="osc-scene">
   <canvas ref={canvas} width="900" height="700" aria-label="Live complex states in a numerical oscillator simulation"/>
   <div className="osc-scene-label"><span>Complex plane</span><span>Real axis →</span></div>
   <div className="osc-reading"><strong>{amplitude.toFixed(3)}</strong><small>amplitude · step {tick}</small></div>
  </div><div className="osc-controls">
   <h3>Shape the dynamics</h3>
   <Slider label="Rotation frequency" min={1} max={24} step={1} value={frequency} onChange={setFrequency}>{frequency} Hz</Slider>
   <p>How quickly each state turns.</p>
   <Slider label="External stimulus" min={0} max={1} step={.05} value={stimulus} onChange={setStimulus}>{stimulus.toFixed(2)}</Slider>
   <p>The stimulus drives the highlighted state.</p>
   <label className="toggle"><input type="checkbox" checked={compare} onChange={event=>{setCompare(event.target.checked);compareRef.current=event.target.checked;draw();}}/><span aria-hidden="true"><i/></span> Show uncoupled comparison</label><p>Outlined points follow the same initial states without coupling.</p>
   <div className="actions"><button className="primary" onClick={()=>setRunning(!running)}>{running?'Pause':'Resume'}</button><button className="secondary" onClick={()=>{setRunning(false);step();}}>Step</button><button className="secondary" onClick={reset}>Reset</button></div>
   <details className="exhibit-settings"><summary>Growth and coupling</summary>
     <Slider label="Growth or damping" min={-.025} max={.008} step={.001} value={growth} onChange={setGrowth}>{growth.toFixed(3)} / ms</Slider>
     <p>{growth<0?'Negative growth draws the state inward.':'Positive growth lets the state build until nonlinear damping balances it.'}</p>
     <Slider label="Coupling" min={0} max={.025} step={.001} value={coupling} onChange={setCoupling}>{coupling.toFixed(3)}</Slider>
     <p>{coupling===0?'Each state evolves independently.':'Each state receives input from its two neighbors.'}</p>
   </details>
  </div></div>
  <details><summary>Explore the mathematics</summary><p>Each millisecond, z is updated with (μ − 0.04|z|²)z + cKz + u, then rotated by exp(iωΔt). This twelve-unit educational population uses ring coupling and a user-selected common frequency. The frozen EQUINOX network has 64 units and its own connectivity and frequencies.</p></details>
  <details onToggle={e=>{if(e.currentTarget.open)setEvidence(true);}}><summary>Research evidence</summary>{evidence&&<DatasetView id="equinox-quiet"/>}</details>
 </section>;
}
