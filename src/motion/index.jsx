import {useEffect, useRef, useState} from 'react';
import {Icon, Slider} from '../components/ui';

export function Segments({label, options, value, onChange}) {
  const index = Math.max(0, options.findIndex(item => item[0] === value));
  return <div className="segments" role="group" aria-label={label} style={{'--selection':index,'--segments':options.length}}>
    <i aria-hidden="true"/>
    {options.map(([id,text]) => <button type="button" key={id} aria-pressed={id===value} onClick={() => onChange(id)}>{text}</button>)}
  </div>;
}

export function Toggle({checked,onChange,children}) {
  return <label className="toggle"><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)}/>
    <span aria-hidden="true"><i/></span>{children}</label>;
}

export function Magnetic({href, children, className=''}) {
  return <a className={`button magnetic ${className}`} href={href} onPointerMove={event => {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = event.currentTarget;
    const {left,top,width,height} = target.getBoundingClientRect();
    target.style.setProperty('--mx',`${(event.clientX-left-width/2)*.09}px`);
    target.style.setProperty('--my',`${(event.clientY-top-height/2)*.15}px`);
  }} onPointerLeave={event => {event.currentTarget.style.removeProperty('--mx');event.currentTarget.style.removeProperty('--my');}}>{children}</a>;
}

export function RunButton({run, busy, label='Run', children}) {
  return <button className="primary run-button" onClick={run} disabled={busy} aria-busy={busy}>
    {busy ? <><progress aria-label="Calculation in progress"/>Computing</> : <><Icon name="play" size={16}/>{children ?? label}</>}
  </button>;
}

export function Timeline({length, index, setIndex, reset, sound}) {
  const [playing,setPlaying] = useState(false);
  const [speed,setSpeed] = useState(1);
  const end = Math.max(0,length-1);
  const indexRef = useRef(index);
  indexRef.current = index;
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => {
    if (!playing || !length) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      const next = Math.min(indexRef.current+1,end);
      setIndex(next);
      soundRef.current?.(next);
      if (next === end) setPlaying(false);
    }, 300/speed);
    return () => clearInterval(timer);
  },[playing,speed,length,end,setIndex]);
  return <div className="timeline">
    <div className="actions">
      <button className="small secondary" disabled={length<2} onClick={() => {
        if (!playing && index === end) setIndex(0);
        setPlaying(value => !value);
      }}><Icon name={playing?'pause':'play'}/>{playing?'Pause':'Play'}</button>
      <button className="small secondary" disabled={index>=end} onClick={() => {
        setPlaying(false);setIndex(index+1);sound?.(index+1);
      }}>Step</button>
      <button className="small secondary" onClick={() => {setPlaying(false);setIndex(0);reset?.();}}>Reset</button>
      <label className="speed">Speed <select value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
        {[.5,1,2,4].map(rate=><option key={rate} value={rate}>{rate}×</option>)}
      </select></label>
    </div>
    <Slider label="Timeline" min={0} max={Math.max(1,end)} value={index} onChange={value=>{
      setPlaying(false);setIndex(Math.min(value,end));sound?.(Math.min(value,end));
    }}>{length ? `${index+1} / ${length}` : '0 / 0'}</Slider>
  </div>;
}

export function Appreciation() {
  const [saved,setSaved] = useState(() => localStorage.getItem('genesis-appreciated') === 'true');
  return <button className={`heart secondary ${saved?'saved':''}`} aria-pressed={saved} onClick={() => {
    localStorage.setItem('genesis-appreciated',String(!saved));setSaved(!saved);
  }}><span aria-hidden="true">{saved?'♥':'♡'}</span> {saved?'Appreciated':'Appreciate this work'}</button>;
}


export function VelocityTilt({children}) {
  const previous=useRef(null);
  return <div className="velocity-tilt" onPointerMove={event=>{
    if(event.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const current={x:event.clientX,y:event.clientY,time:event.timeStamp};
    if(previous.current){
      const elapsed=Math.max(10,current.time-previous.current.time);
      const delta=(a,b)=>Math.max(-5,Math.min(5,(a-b)*4/elapsed));
      event.currentTarget.style.setProperty('--tilt-x',`${-delta(current.y,previous.current.y)}deg`);
      event.currentTarget.style.setProperty('--tilt-y',`${delta(current.x,previous.current.x)}deg`);
    }
    previous.current=current;
  }} onPointerLeave={event=>{
    previous.current=null;event.currentTarget.style.removeProperty('--tilt-x');event.currentTarget.style.removeProperty('--tilt-y');
  }}>{children}</div>;
}
